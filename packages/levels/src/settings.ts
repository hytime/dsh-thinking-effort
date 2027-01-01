import { AsyncResource } from 'node:async_hooks'
import { hostCapabilities } from '@hytime/dsh-plugin-kit'
import { readSettingsSection, readSettingsSectionUser, settingsChangeEvents, settingsEntryId } from '@hytime/dsh-plugin-kit'
import { OPENCODE_SESSION_NAMESPACE } from '@hytime/dsh-plugin-kit'
import { settingsModelForRuntime } from '@hytime/dsh-plugin-kit'
import { mark } from '@hytime/dsh-plugin-kit/host'
import { DEFAULT_LEVELS as SHARED_DEFAULT_LEVELS, LLM_PI_AI_NS, LOG_PREFIX } from '@hytime/dsh-plugin-kit'
import {
  HostContext,
  HostSettings,
  SettingsPathOp,
  isProviderProfile,
  isUnknownRecord,
} from '@hytime/dsh-plugin-kit'

export const SETTINGS_NAMESPACE = LLM_PI_AI_NS
// The one definition lives in the kit's `shared/constants.ts`; this binding keeps the
// existing export name and the two call sites below unchanged.
export const DEFAULT_LEVELS = SHARED_DEFAULT_LEVELS

/**
 * Most fill passes one trigger may run before it stops re-running itself.
 *
 * A healthy host needs two: the write raises `settings/document-updated` at the
 * end of `write()`, and the queued pass re-reads the filled section and finds
 * nothing to do. A host whose write is accepted but never becomes observable
 * raises that event after every pass, so the count is bounded here rather than
 * left to spin. The budget belongs to the running chain, not to the trigger
 * that started it: an event that arrives mid-fill is queued into that chain and
 * spends the same budget rather than beginning a fresh one.
 */
const MAX_FILL_PASSES = 5

/** The minimal path edits one fill performs, and how many models they cover. */
export interface ProviderDefaultsResult {
  readonly ops: readonly SettingsPathOp[]
  readonly filled: number
}

/**
 * Entries whose effective model already has reasoning metadata from the
 * installed catalog, or whose route/model lookup failed. The host's schema
 * projection does not merge pi-ai's catalog, so a missing `reasoningEfforts`
 * here can mean “inherit the catalog”, not “this model has none”. Writing
 * defaults into those entries would pin catalog behavior and can make the
 * whole provider fail validation when a catalog model was removed.
 */
interface FillSkip {
  readonly models: ReadonlyMap<string, ReadonlySet<string>>
  readonly overrides: ReadonlyMap<string, ReadonlySet<string>>
}

const NO_FILL_SKIP: FillSkip = { models: new Map(), overrides: new Map() }

/** One read of the user's own layer, by {@link readUserLayer}. */
interface UserLayerRead {
  /** The layer's `providers`, or `undefined` when it declares none. */
  readonly providers: unknown
  /**
   * False when the service returned no user layer at all. Distinct from an
   * empty layer: the section may still be registering.
   */
  readonly readable: boolean
}

/**
 * Work a fill found but could not perform. The resolved section is where a
 * model supplied by a lower layer is visible, and the user's own layer is the
 * only place its `reasoningEfforts` may be written: a path write merges into
 * that layer, so restating a resolved entry would pin every schema default the
 * entry took on. Both counters are accumulated in place by the scan.
 */
interface SkippedDefaults {
  /** Resolved models or overrides that still lack `reasoningEfforts`. */
  missing: number
  /** Of those, the ones no user-layer entry covers, so no write can reach them. */
  unmatched: number
}

function log(...args: unknown[]): void {
  console.log(LOG_PREFIX, ...args)
}

function record(value: unknown): Record<string, unknown> | undefined {
  return isUnknownRecord(value) ? value : undefined
}

/**
 * One read of the user's own layer.
 *
 * `providers` is the `providers` object of that layer — the only value any fill
 * payload may quote.
 *
 * `readable` says whether the service returned a layer at all. It is not the
 * same as `providers` being empty: under the namespace model the resolved read
 * (`get`) and this layer read (`describe`) are separate service calls, so a
 * resolved section can be available while the layer has not landed yet. An
 * absent layer makes every resolved entry look unreachable, which must not be
 * mistaken for a verdict (see {@link fillDefaults}).
 *
 * Deliberately not {@link readSettingsSection}, which returns the *resolved*
 * section (schema defaults under composition base under the user's own keys).
 * A path write merges into the user layer, so quoting a resolved entry is what
 * pins `input`, `compat`, `headers`, `thinkingBudgets`, `defaultContextWindow`
 * and friends into the user's document, where a later release can no longer
 * reach them. `tests/settings-fill-write.test.ts` asserts the written payload
 * against this layer alone, with the resolved layer carrying fields the user
 * never wrote.
 *
 * Two host behaviours keep this the raw layer rather than a resolved snapshot,
 * and a later DSH release changing either one re-introduces the inflation
 * silently — the fill would keep writing what it reads here:
 *
 * - Under the `entry-config` model the descriptor's `user` value is
 *   `projectForm(form, override)`, where `override` is the profile patch's own
 *   row (`dsh-settings` `describe`). It carries only what that row states.
 * - A path write's `current` is `projectForm(form, raw)` with
 *   `raw = entry.options.config` (`dsh-settings` `write` → `dsh-config-editor`
 *   `edit`), and `entry.options.config` stays raw because the loader's
 *   config-update path passes `noSave = true`; `update` and `mutate` both go
 *   through it. A write therefore merges into the user's layer, not into a
 *   resolved value.
 *
 * No in-process test can observe either behaviour, because both live in the
 * host. `tests/loader-composition.test.ts` asserts both against the pinned
 * `0.1.7-alpha.1` root when the opt-in loader integration suite runs
 * (`DSH_LOADER_INTEGRATION=1`): it writes one minimal path into this section
 * and requires the user layer to hold exactly that path while the resolved
 * value still carries the fields the user never wrote. A later host release is
 * covered once that root moves; until then a change there reaches this fill
 * unobserved.
 */
function readUserLayer(settings: HostSettings, namespace: string): UserLayerRead {
  const user = readSettingsSectionUser(settings, namespace)
  if (!isUnknownRecord(user)) return { providers: undefined, readable: false }
  return { providers: user.providers, readable: true }
}

/**
 * One model array with the default level set added where the resolved entry
 * lacks it.
 *
 * Only entries the user's own layer carries can be written: the array is
 * written whole, so an entry the user never declared has no user-layer fields
 * to contribute, and adding it would replace the lower layer's copy of that
 * entry (see {@link fillProviderDefaults}). Those entries, and every resolved
 * entry past the user's own list, are counted as missing but unreachable.
 */
function withDefaultLevels(
  route: string,
  userModels: readonly unknown[],
  resolvedModels: readonly unknown[],
  skipped: SkippedDefaults,
  skip: FillSkip,
): { readonly models: unknown[]; readonly changed: number } {
  const reachable = userModels.flatMap((userEntry, index) => {
    const resolved = resolvedModels[index]
    if (record(resolved)?.reasoningEfforts !== undefined) return []
    const id = record(userEntry)?.id
    if (typeof id === 'string' && skip.models.get(route)?.has(id) === true) return []
    skipped.missing += 1
    if (!isUnknownRecord(userEntry)) {
      skipped.unmatched += 1
      return []
    }
    return [{ index, userEntry }]
  })

  for (const resolved of resolvedModels.slice(userModels.length)) {
    if (record(resolved)?.reasoningEfforts !== undefined) continue
    const id = record(resolved)?.id
    if (typeof id === 'string' && skip.models.get(route)?.has(id) === true) continue
    skipped.missing += 1
    skipped.unmatched += 1
  }

  const models = [...userModels]
  for (const { index, userEntry } of reachable) {
    models[index] = { ...userEntry, reasoningEfforts: DEFAULT_LEVELS }
  }
  return { models, changed: reachable.length }
}

/** Every resolved entry that still lacks a level set, none of them writable. */
function countUnreachable(
  route: string,
  resolvedModels: readonly unknown[],
  skipped: SkippedDefaults,
  skip: FillSkip,
): { readonly models: unknown[]; readonly changed: number } {
  for (const resolved of resolvedModels) {
    if (record(resolved)?.reasoningEfforts !== undefined) continue
    const id = record(resolved)?.id
    if (typeof id === 'string' && skip.models.get(route)?.has(id) === true) continue
    skipped.missing += 1
    skipped.unmatched += 1
  }
  return { models: [], changed: 0 }
}

/**
 * The path edits that give every model a default thinking-level set.
 *
 * `providers` is the resolved section, which decides *where* a level is
 * missing; `user` is the user's own layer, which supplies *what* is written.
 * No payload may quote `providers`, or the write pins the schema defaults the
 * entry took on (`input`, `compat`, `headers`, `thinkingBudgets`,
 * `defaultContextWindow`, …) into the user's document, and a later release
 * changing one of those defaults would never reach the user.
 *
 * A model array is addressed as a whole because the older settings service
 * walks paths through plain objects only: a numeric index would replace the
 * array with an object.
 *
 * That is also why a resolved entry the user's layer does not carry is reported
 * in `skipped` rather than materialized. The reason is not that the service
 * refuses the write: 0.1.7 accepts a `set` at `models[<userArrayLength>]` (its
 * bounds check allows an index equal to the length when the op is a `set` and
 * the path ends there), and a minimal `{ id, reasoningEfforts }` entry pins no
 * resolved field. The reason is the container. An array has no per-element
 * layer: `mergeLayers` replaces it wholesale (`if (!isPlainObject(under) ||
 * !isPlainObject(over)) return over`), so materializing a base-only entry in
 * the user's layer replaces the lower layer's copy of that entry. Its `name`,
 * `contextWindow`, `input`, `compat` and the rest are then lost from the
 * resolved section unless this fill restates them — the inflation this function
 * exists to avoid.
 *
 * A model override is a dict keyed by model id, so its partial entry does merge
 * over whatever a lower layer already describes. That asymmetry is the shape of
 * the two containers, not a preference: a lower-layer override is filled and
 * left minimal.
 */
export function fillProviderDefaults(
  providers: unknown,
  user: unknown,
  skip: FillSkip = NO_FILL_SKIP,
): ProviderDefaultsResult & { readonly skipped: SkippedDefaults } {
  const skipped = { missing: 0, unmatched: 0 }
  if (!isUnknownRecord(providers)) return { ops: [], filled: 0, skipped }

  const userProviders = record(user)
  const ops: SettingsPathOp[] = []
  let filled = 0

  for (const [route, rawProfile] of Object.entries(providers)) {
    if (!isProviderProfile(rawProfile)) continue
    const userProfile = userProviders?.[route]
    const ownProfile = record(userProfile)

    const models = rawProfile.models
    const userModels = ownProfile?.models
    if (Array.isArray(models)) {
      // A route whose models exist only in a lower layer has no array to write
      // into at all, but its entries are still missing levels and still
      // unreachable, so they are counted rather than passed over.
      const merged = Array.isArray(userModels)
        ? withDefaultLevels(route, userModels, models, skipped, skip)
        : countUnreachable(route, models, skipped, skip)
      if (merged.changed > 0) {
        ops.push({ op: 'set', path: ['providers', route, 'models'], value: merged.models })
        filled += merged.changed
      }
    }

    const overrides = rawProfile.modelOverrides
    if (isUnknownRecord(overrides)) {
      for (const [id, rawEntry] of Object.entries(overrides)) {
        if (!isUnknownRecord(rawEntry) || rawEntry.reasoningEfforts !== undefined) continue
        if (skip.overrides.get(route)?.has(id) === true) continue
        skipped.missing += 1
        filled += 1
        ops.push({
          op: 'set',
          path: ['providers', route, 'modelOverrides', id, 'reasoningEfforts'],
          value: DEFAULT_LEVELS,
        })
      }
    }
  }

  return { ops, filled, skipped }
}

/**
 * What one fill attempt achieved and what it could not reach.
 *
 * `filled` counts the models this call gave a level set. `remaining` counts the
 * entries the attempt saw still missing one that a later attempt could still
 * reach: `undefined` means the attempt never read a section (retry, the section
 * may still be registering), a number means it read one and has a verdict, so
 * `0` settles the startup chain.
 */
interface FillOutcome {
  readonly filled: number
  readonly remaining?: number
}

/**
 * Report work the fill could see but could not reach, once per attempt. A
 * section whose levels are all set stays silent, and so does a user who has
 * written nothing yet: the line exists for the case an operator cannot
 * otherwise distinguish from "nothing to do" — models supplied by a lower
 * settings layer, whose entries cannot be materialized into the user's own
 * layer without pinning the defaults resolution gave them. Without it, the only
 * symptom is a reasoning-effort selector that never appears in Composer.
 */
function reportSkipped(skipped: SkippedDefaults): void {
  if (skipped.unmatched === 0) return
  log(
    'left', skipped.unmatched, 'model(s) unfilled: declared by a lower settings layer,',
    'which an array path write cannot address without pinning that layer’s resolved fields',
  )
}

/**
 * Read the pi-ai section under either settings model. The `entry-config` model
 * has no `get`, so the value comes from `describe()`; `readSettingsSection`
 * covers both and never throws.
 *
 * This read only has a `providers` to fill because `llm-pi-ai` declares its
 * `Config` as `z.object({ providers: z.dict(profile).default({}).volatile() })`:
 * `describe()` lists an entry only when a volatile field makes its form live
 * (`volatileForm`), so dropping that `.volatile()` removes the entry from the
 * service reads entirely and this fill goes dead rather than inflating.
 * `tests/loader-composition.test.ts` asserts all three halves against the pinned
 * `0.1.7-alpha.1` root when the opt-in integration suite runs
 * (`DSH_LOADER_INTEGRATION=1`): the entry is listed, a write under `providers`
 * is accepted, and the fill's own write lands.
 */
function readSection(settings: HostSettings): unknown {
  return readSettingsSection(settings, SETTINGS_NAMESPACE)
}

/**
 * The section this plugin's own switch lives in on the running host.
 *
 * A section is addressed by its Loader entry id, which `settingsEntryId`
 * reads from the fiber and which `cordis.patch.yml` declares on every supported
 * release. The pre-0.1.7 lines registered a namespace instead and are no longer
 * supported, so there is no second candidate to probe.
 */
function ownSectionId(ctx: HostContext): string {
  return settingsEntryId(ctx, OPENCODE_SESSION_NAMESPACE)
}

function autoFillEnabled(settings: HostSettings, ownSection: string): boolean {
  // Only the raw user layer distinguishes an explicit false from the schema's
  // default true. A section that is missing or unreadable keeps the legacy
  // behavior, which is also what a host publishing neither id sees.
  const user = record(readSettingsSectionUser(settings, ownSection))
  return user?.autoFillDefaults !== false
}

/**
 * Ask the running LLM registry which entries already resolve reasoning (or no
 * longer resolve at all). A missing llm service or resolveModelInfo method — as
 * on older hosts and the lightweight unit contexts — keeps the historical fill
 * behavior. Any lookup failure is treated as “do not write this entry”: a
 * removed catalog model or a temporarily invalid route must not poison the
 * batch of path operations for every other provider.
 */
async function catalogFillSkip(
  ctx: HostContext,
  providers: unknown,
  user: unknown,
): Promise<FillSkip | undefined> {
  const llm = ctx.get?.('llm')
  if (!isUnknownRecord(llm) || typeof llm.resolveModelInfo !== 'function') return undefined
  const resolve = llm.resolveModelInfo as (provider: string, model: string) => Promise<unknown>
  if (!isUnknownRecord(providers)) return undefined
  const userProviders = record(user)
  const models = new Map<string, Set<string>>()
  const overrides = new Map<string, Set<string>>()
  const pending: Array<{ kind: 'models' | 'overrides'; route: string; id: string }> = []

  for (const [route, rawProfile] of Object.entries(providers)) {
    if (!isProviderProfile(rawProfile)) continue
    const ownProfile = record(userProviders?.[route])
    const userModels = ownProfile?.models
    if (Array.isArray(rawProfile.models) && Array.isArray(userModels)) {
      for (const [index, userEntry] of userModels.entries()) {
        if (!isUnknownRecord(userEntry) || userEntry.reasoningEfforts !== undefined) continue
        if (record(rawProfile.models[index])?.reasoningEfforts !== undefined) continue
        if (typeof userEntry.id !== 'string' || userEntry.id.length === 0) continue
        pending.push({ kind: 'models', route, id: userEntry.id })
      }
    }
    if (isUnknownRecord(rawProfile.modelOverrides)) {
      for (const [id, rawEntry] of Object.entries(rawProfile.modelOverrides)) {
        if (!isUnknownRecord(rawEntry) || rawEntry.reasoningEfforts !== undefined) continue
        pending.push({ kind: 'overrides', route, id })
      }
    }
  }

  await Promise.all(pending.map(async ({ kind, route, id }) => {
    const bucket = kind === 'models' ? models : overrides
    const add = (): void => {
      let set = bucket.get(route)
      if (set === undefined) {
        set = new Set()
        bucket.set(route, set)
      }
      set.add(id)
    }
    try {
      const info = await resolve.call(llm, route, id)
      // The catalog supplies selectable levels even though the user-layer
      // entry omitted the field. Fill must not turn that inheritance into an
      // explicit override.
      if (isUnknownRecord(info) && isUnknownRecord(info.reasoning)) add()
    } catch {
      // Removed model ids and currently unresolvable routes are skipped so a
      // single stale override cannot make the host reject the whole batch.
      add()
    }
  }))

  return { models, overrides }
}

async function fillDefaults(settings: HostSettings, ctx: HostContext): Promise<FillOutcome> {
  if (settings.writable !== true) return { filled: 0 }
  // Disabled is a settled verdict, not a retryable unreadable section.
  if (!autoFillEnabled(settings, ownSectionId(ctx))) return { filled: 0, remaining: 0 }
  // A section that is not readable yet (the namespace registers late, or the
  // entry-config form has not materialized) is retryable, not settled.
  const notYet: FillOutcome = { filled: 0 }

  const section = readSection(settings)
  if (!isUnknownRecord(section)) return notYet

  const user = readUserLayer(settings, SETTINGS_NAMESPACE)
  // The resolved section and the user's own layer are separate service reads
  // under the namespace model, so the resolved read can succeed while the layer
  // is still unavailable. Every entry then looks unreachable, and this fill
  // would settle on `remaining: 0` after one attempt where the old chain
  // re-checked; the retry is not speculative, it is the read the fill needs.
  if (!user.readable) return notYet

  const skip = await catalogFillSkip(ctx, section.providers, user.providers)
  const result = fillProviderDefaults(section.providers, user.providers, skip ?? NO_FILL_SKIP)
  reportSkipped(result.skipped)
  // Every entry still missing a level that the user's own layer does not carry
  // is one a retry cannot reach either, so only the reachable remainder is
  // worth another attempt. `0` settles the startup chain.
  const reachable = result.skipped.missing - result.skipped.unmatched
  if (result.filled === 0) return { filled: 0, remaining: reachable }

  const mutate = settings.mutate
  if (typeof mutate !== 'function') {
    // A merge cannot address one element of an existing array, so a service
    // without `mutate` could only receive this fill by restating — and pinning
    // — the whole resolved provider subtree. Leave the levels alone instead.
    log('settings service cannot address paths; left', result.filled, 'model(s) unfilled')
    return { filled: 0, remaining: reachable }
  }

  await mutate.call(settings, SETTINGS_NAMESPACE, result.ops)
  mark(`filled-${result.filled}`)
  log('filled default thinking levels for', result.filled, 'model(s)')
  return { filled: result.filled, remaining: reachable }
}

export function installSettingsWatcher(ctx: HostContext): void {
  const settings = ctx.settings
  const capabilities = hostCapabilities({ settings })
  if (capabilities.settings === 'none' || settings === undefined) {
    log('settings capability unavailable')
    return
  }

  // The switch is read per fill rather than once here: a host that materializes
  // its section late would otherwise pin the id an unreadable read produced,
  // and the first fill is the one that has to survive that.
  const watchedSections = new Set([settingsEntryId(ctx, OPENCODE_SESSION_NAMESPACE), OPENCODE_SESSION_NAMESPACE])

  ctx.effect(() => {
    let alive = true
    let retries = 0
    let inFlight = false
    let queued = false
    let current: Promise<FillOutcome> = Promise.resolve({ filled: 0 })
    const timerDisposers: Array<() => void> = []
    /**
     * Run fills one at a time, and run one more when a trigger arrives while a
     * fill is in progress.
     *
     * Running the second trigger alongside the first would make both read the
     * section before either write lands, so it would write the same fill and
     * bump the document revision twice. Dropping it instead is worse: a settings
     * change that lands mid-fill is never re-evaluated, so a fill derived from a
     * section the user was still writing stands. The queued run re-reads the
     * section after the write it was racing, which is what makes a
     * freshly-written section — the state a fill most needs to see — win.
     *
     * The caller's promise settles from inside the loop rather than through a
     * `finally` chain, so a trigger's continuation — including the retry a failed
     * fill schedules — runs in the same turn the last fill settles, and one
     * awaited trigger still performs exactly one scheduling decision.
     *
     * The pass count is bounded by {@link MAX_FILL_PASSES}, because the fill's
     * own write is one of the triggers this loop consumes.
     */
    /**
     * The context the fill's write runs in.
     *
     * Under 0.1.7 the change event is raised from inside the write that caused
     * it: `dsh-settings` `write` → `describe` → emit, while
     * `dsh-config-editor.edit` still holds its `hmr.runExclusive` transaction
     * open. That transaction is tracked with `AsyncLocalStorage`, so a listener
     * that writes back is refused with "HMR transactions cannot be nested" —
     * and so is anything it defers, because a timer or promise created inside
     * the transaction inherits its context. The fill would then never write on
     * this model, which is exactly the case this resource exists for: it is
     * created while the plugin is applied, outside that transaction, so
     * entering it gives the write a context the host accepts.
     */
    const fillScope = new AsyncResource('dsh-thinking-effort:settings-fill')

    const runFill = (): Promise<FillOutcome> => {
      if (inFlight) {
        queued = true
        return current
      }
      inFlight = true
      let finish: (outcome: FillOutcome) => void = () => {}
      let fail: (error: unknown) => void = () => {}
      const run = new Promise<FillOutcome>((resolve, reject) => {
        finish = resolve
        fail = reject
      })
      current = run
      void (async () => {
        try {
          let outcome: FillOutcome = { filled: 0 }
          let passes = 0
          do {
            queued = false
            outcome = await fillDefaults(settings, ctx)
            passes += 1
          } while (alive && queued && passes < MAX_FILL_PASSES)
          if (alive && queued) {
            // The budget ran out with another pass already queued: this host's
            // write never became observable, so the pass would repeat forever.
            queued = false
            log('stopped the fill after', passes, 'passes: the settings change never settled')
          }
          finish(outcome)
        } catch (error) {
          fail(error)
        } finally {
          inFlight = false
        }
      })()
      return run
    }
    const schedule = (delay: number): void => {
      if (!alive) return
      const disposer = ctx.timeout(() => {
        if (!alive) return
        void tryOnce()
      }, delay)
      if (typeof disposer === 'function') timerDisposers.push(() => { disposer() })
    }
    const tryOnce = async (): Promise<void> => {
      if (!alive) return
      let settled = false
      let outcome: FillOutcome = { filled: 0, remaining: 0 }
      try {
        outcome = await runFill()
        settled = true
        if (outcome.filled > 0) return
      } catch (error) {
        if (!alive) return
        log('fill error:', error instanceof Error ? error.message : String(error))
      }

      if (!alive) return
      // `remaining: 0` is the fill's verdict that the section is settled: every
      // entry still missing a level is one the user's own layer cannot carry,
      // so another attempt would read the same section and reach the same
      // conclusion. A failed attempt, a readable section with reachable work,
      // and a section that is not readable yet all stay retryable.
      if (settled && outcome.remaining === 0) return
      retries += 1
      if (retries <= 5) schedule(2000)
    }

    schedule(500)

    // Every supported host reports section changes through the document-scoped
    // event; the legacy `settings/updated` one belonged to the namespace model,
    // which no supported release exposes.
    const model = settingsModelForRuntime({ settings })
    const listenerDisposers: Array<() => void> = []
    if (model !== undefined) {
      // Both ids are watched: whichever one this host publishes is the one its
      // writes report, and the other simply never fires. Watching them as a set
      // keeps the listener from depending on the same id-only guess the switch
      // read used to make.
      for (const event of settingsChangeEvents(model)) {
        const disposer = ctx.on(event, (...args: unknown[]) => {
          if (!alive || (args[0] !== SETTINGS_NAMESPACE && !watchedSections.has(String(args[0])))) return
          // See `fillScope`: the event arrives inside the host's own write
          // transaction, so the fill has to run outside the context it was
          // raised in or its write is refused.
          void fillScope.runInAsyncScope(() => runFill()).catch((error: unknown) => {
            if (alive) log('watch fill error:', error instanceof Error ? error.message : String(error))
          })
        })
        if (typeof disposer === 'function') listenerDisposers.push(() => { disposer() })
      }
    }

    return () => {
      alive = false
      for (const dispose of timerDisposers.splice(0)) dispose()
      for (const dispose of listenerDisposers.splice(0)) dispose()
    }
  }, 'dsh-thinking-effort: settings watcher')
}
