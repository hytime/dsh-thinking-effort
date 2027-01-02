import { ALPHA3_PLUS_COMPAT_FIELDS, GATEWAY_COMPAT_FIELDS } from './gateway/fields.js'
import type { GatewayCompatFieldKey } from './gateway/fields.js'
import { settingsModelOf } from './settings-model.js'
import type { SettingsModel } from './settings-model.js'

export type TakeoverTransport = 'unsupported' | 'optional'
export type SettingsApiTransport = 'connection.api.settings' | 'remote.settings'
export type GatewayCompatEditableField = keyof typeof GATEWAY_COMPAT_FIELDS

export interface DshVersionCapabilities {
  settingsTransport: 'legacy' | 'modern'
  settingsApi: SettingsApiTransport
  /**
   * Which settings architecture the release exposes. `namespace` covers the
   * rc.7 through 0.1.6 lines; `entry-config` starts at the 0.1.7 line, where a
   * plugin owns its section as a Loader entry instead of registering a
   * namespace, so `register`/`installSection`/`get` no longer exist.
   */
  settingsModel: SettingsModel
  baseModelFields: readonly ('reasoningEfforts' | 'input' | 'contextWindow')[]
  gatewayCompatFields: readonly GatewayCompatEditableField[]
  externalLanguages: boolean
  takeoverTransport: TakeoverTransport
}

interface ComparableVersion {
  readonly major: number
  readonly minor: number
  readonly patch: number
  readonly prerelease: readonly (number | string)[]
}

interface VersionRange {
  readonly minimum: string
  readonly maximumExclusive: string
  readonly capabilities: DshVersionCapabilities
}

const semverPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:(?:0|[1-9]\d*|[0-9A-Za-z-]*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|[0-9A-Za-z-]*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

const completeBaseModelFields = ['reasoningEfforts', 'input', 'contextWindow'] as const

/**
 * Half-open capability windows. Each `maximumExclusive` bound marks the first
 * DSH version whose capabilities are not yet known, so a release newer than the
 * newest window maps to nothing. An unmapped version is not an error: callers
 * fall back to the runtime capability the host actually exposes, and
 * `resolveCompatibility` reports the detected profile without a mismatch
 * diagnostic. Extend the newest bound when a release is verified to stay inside
 * the window it would otherwise fall out of.
 *
 * The newest window is bounded per minor line, matching how `0.1.6-0` was
 * chosen for the `0.1.5` line: `0.1.6-alpha.1` was verified directly (modern
 * Settings transport, `user`-layer reads, the same editable compat fields as
 * the window it joins, external language packs, optional takeover) and the
 * bound moved to `0.1.7-0` so the whole `0.1.6` line resolves instead of
 * falling out of the map.
 *
 * The `0.1.2-alpha.1` line splits at `0.1.3-alpha.2`: that prerelease is what
 * grew the editable field set (`thinkingTokenBudgetField` on completions,
 * `supportsMaxOutputTokens` on Responses, plus the numeric `vllmPriority`),
 * measured against the real packages. The split is a prerelease comparison, so
 * `0.1.3-0` and `0.1.3-alpha.1` still resolve to the narrower set.
 *
 * The `0.1.7` window records the settings rewrite: `0.1.7-alpha.1` was verified
 * directly and keeps the modern transport, the `user` layer, the same editable
 * compat fields, external language packs and optional takeover, but replaces
 * namespace registration with per-entry `Config` forms. `0.2.0-rc.2` was
 * verified to stay inside that same window: the settings controller,
 * `configForms`, `plugin-compatibility`, the locale pack and the model
 * directory are byte-identical to `0.2.0-rc.1`, the pi-ai `compatProfile` is
 * unchanged, and the one gate that release adds (`mistral-conversations`)
 * offers no field, so the plugin's editable set is untouched. `0.2.1-alpha.1`
 * was verified the same way against `0.2.0-rc.2`: every API this plugin reads
 * is byte-identical (settings controller, `configForms`,
 * `plugin-compatibility`, locale pack, model directory, the
 * `conversation.input.model` seat contract — still `{ locked }` — and the
 * `modelDirectories`/`remote.session` faces), pi-ai stays at 0.87.1 with the
 * same offered field sets, and the release's breaking changes miss this
 * plugin: it imports no `./invariant` entry, registers no input-stats
 * extension, and is configured as a package-root specifier rather than a
 * subpath specifier. `0.2.1-rc.5` keeps the consumed API faces of `0.2.1-rc.4`;
 * its Chat reasoning-body Slot change is unused by this plugin. `0.2.2-alpha.2`
 * keeps the settings and gateway capabilities in this window, but changes the
 * AgentLoop selection contract. The Host applies subagent effort through
 * `agent.model.select()` at `agent/created` when available, with the legacy
 * `agent/request` fallback for older hosts. The bound is `0.2.3-0`, the first
 * release of the next minor line.
 */
const versionRanges: readonly VersionRange[] = [
  {
    // The 0.1.7 line introduced the entry-config settings model, and it is the
    // oldest host this plugin supports: the plugin's own section is a Loader
    // entry `Config`, `register`/`installSection`/`get` no longer exist, and the
    // namespace model is gone from the codebase rather than merely unused.
    //
    // Everything from `0.1.7-alpha.1` through `0.2.2` was verified against the
    // API surfaces this plugin reads, so the line is one window rather than one
    // per release:
    //
    // - `0.1.7-alpha.1` established the model directly.
    // - `0.2.0-rc.2` keeps the settings controller, `configForms`,
    //   `plugin-compatibility`, the locale pack and the model directory
    //   byte-identical to `0.2.0-rc.1`; the pi-ai `compatProfile` is unchanged
    //   and the one gate that release adds (`mistral-conversations`) offers no
    //   field, so the editable set is untouched.
    // - `0.2.1-alpha.1` is byte-identical on every API this plugin reads
    //   (settings controller, `configForms`, `plugin-compatibility`, locale
    //   pack, model directory, the `conversation.input.model` seat contract —
    //   still `{ locked }` — and the `modelDirectories`/`remote.session` faces).
    //   pi-ai stays at 0.87.1 with the same offered field sets, and the
    //   release's breaking changes miss this plugin: it imports no
    //   `./invariant` entry, registers no input-stats extension, and is
    //   configured as a package-root specifier rather than a subpath.
    // - `0.2.1-rc.5` keeps the consumed API faces of `0.2.1-rc.4`; its Chat
    //   reasoning-body Slot change is unused here.
    // - `0.2.2-alpha.2` keeps the settings and gateway capabilities but changes
    //   the AgentLoop selection contract. The Host applies subagent effort and
    //   route through `agent.model.select()` at `agent/created` when available,
    //   with the legacy `agent/request` effort fallback for older hosts.
    //
    // The bound is `0.2.3-0`, the first release of the next minor line.
    minimum: '0.1.7-alpha.1',
    maximumExclusive: '0.2.3-0',
    capabilities: {
      settingsTransport: 'modern',
      settingsApi: 'remote.settings',
      settingsModel: 'entry-config',
      baseModelFields: completeBaseModelFields,
      gatewayCompatFields: ALPHA3_PLUS_COMPAT_FIELDS,
      externalLanguages: true,
      takeoverTransport: 'optional',
    },
  },
  {
    // The 0.2.3 line. Verified through `0.2.3-alpha.2`; the bound is the first
    // release of the next minor line (`0.2.4-0`), so the whole `0.2.3` line and
    // its prereleases resolve here.
    //
    // `0.2.3-alpha.1` is a MINOR bump that vendors cordis `4.2.0-alpha.1`
    // (from `4.1.0`), so the vendor boundary — not a DSH surface — is what had
    // to be re-verified:
    //
    // - `ctx.root` became the symbol-keyed `ctx[Context.root]`. This plugin
    //   reads no root context: it takes `settings`, `fiber`, `get`, `inject`,
    //   `timeout`, `on` and `effect` off the context it is applied with, all of
    //   which are unchanged.
    // - `Fiber` dropped its own `Context.intercept` seeding (moved into the
    //   isolation machinery). This plugin declares plain string-array `inject`
    //   and never touches `Context.intercept`/`Context.isolate`.
    // - `EventsService` labels its `AggregateError` and `ValidationError` gained
    //   static helpers. Both are internal error-path improvements.
    //
    // On the DSH side the API surfaces this plugin reads are unchanged or
    // additively extended, so the mapped capabilities stay the same:
    //
    // - `plugin-compatibility` (the `engines.dsh` gate) is byte-identical to
    //   `0.2.2-rc.5`, so the install check accepts this line unchanged.
    // - `settings` changes one internal line (`ctx.root` → `ctx[Context.root]`
    //   in the legacy-document import); the controller, `configForms` and the
    //   descriptor shape this plugin reads are untouched.
    // - `client/ui-slots` adds an optional `module` field to a registration;
    //   `client/ui-settings` adds optional owner-prop types; `client/store`
    //   renames one catch binding. None of them changes a shape this plugin
    //   sends or receives.
    // - pi-ai's gates add newer fields outside this plugin's 18-field subset
    //   and widen `supportsStrictMode` to Mistral/Google. Every field this
    //   plugin maps is still offered where the API/protocol offers it.
    minimum: '0.2.3-0',
    maximumExclusive: '0.2.4-0',
    capabilities: {
      settingsTransport: 'modern',
      settingsApi: 'remote.settings',
      settingsModel: 'entry-config',
      baseModelFields: completeBaseModelFields,
      gatewayCompatFields: ALPHA3_PLUS_COMPAT_FIELDS,
      externalLanguages: true,
      takeoverTransport: 'optional',
    },
  },
  {
    // The 0.3.0 line. Verified through `0.3.0-alpha.1`; the bound is the first
    // release of the next minor line (`0.3.1-0`), so the whole `0.3.0` line and
    // its prereleases resolve here.
    //
    // This is a MINOR bump, but the surfaces this plugin reads did not move:
    //
    // - `plugin-compatibility` (the `engines.dsh` install gate) is byte-identical
    //   to `0.2.3-alpha.4`, so the install check accepts this line unchanged.
    // - vendored cordis bumps `4.2.0-alpha.3` → `4.2.0-alpha.4` with **no source
    //   change**; only the manifest version differs.
    // - `settings` changes one JSDoc comment (the config editor's home-patch
    //   behaviour). No code path this plugin calls is touched.
    // - `llm-pi-ai`'s profile and gates keep every one of the 18 fields this
    //   plugin maps. They also offer additional newer fields that this plugin
    //   intentionally does not expose.
    // - `client/store`, `client/ui-slots`, `client/ui-settings`,
    //   `boot/app-boot` and `api/settings-controller` are byte-identical.
    //
    // One pi-ai catalog change is worth naming because it moves a compat
    // DEFAULT: `supportsMidConvoSystemMessages` and `supportsMidConvoToolChanges`
    // flip from `withhold` to `offer` on declared routes. Neither field is in
    // this plugin's editable set, so the 18 fields it renders are unaffected —
    // but the flip means the official catalog now offers two more controls, and
    // a later window that wants to expose them must add them explicitly.
    //
    // Verified against `0.3.0-rc.1` on a live Host, not only against the alpha.
    // The Client Service catalogue there is down to `layout`, `locale`,
    // `sessions`, `slots`, `theme`, `timer`, `uiWorkspace` and `workspaces`, so
    // the optional `ctx.configForms` this plugin probes is absent there.
    // Later 0.4.x builds provide `configForms` again; the plugin's runtime probe
    // handles both states, falling back to `remote.settings` when it is absent.
    minimum: '0.3.0-0',
    maximumExclusive: '0.3.1-0',
    capabilities: {
      settingsTransport: 'modern',
      settingsApi: 'remote.settings',
      settingsModel: 'entry-config',
      baseModelFields: completeBaseModelFields,
      gatewayCompatFields: ALPHA3_PLUS_COMPAT_FIELDS,
      externalLanguages: true,
      takeoverTransport: 'optional',
    },
  },
  {
    // The 0.4.0 line. Verified through `0.4.0-rc.1`; the bound is the first
    // release of the next minor line (`0.4.1-0`), so the whole `0.4.0` line and
    // its prereleases resolve here.
    //
    // This is a MINOR bump whose vendor step moves cordis `4.2.1` →
    // `4.2.2-alpha.3`. That cordis release changes the separator for
    // associated service keys from `.` to `:` (`remote.session` →
    // `remote:session`, `connection.authentication` → `connection:authentication`,
    // `uiSession.sessionStatus` → `uiSession:sessionStatus`) and keeps a
    // temporary compatibility layer (patch P19) that silently normalizes `.`
    // to `:` on every service-key surface this plugin uses — `inject`,
    // `ctx.get()`, `ctx.set()`, `ctx.provide()`, `ctx.isolate()`,
    // `ctx.intercept()` — so the plugin's dot-form reads keep resolving.
    //
    // `0.4.0-alpha.2` (cordis `4.2.2-alpha.4`) is a second, separate break on
    // that line: the built-in timer service moves from the plain `timer` key
    // into the `std` namespace as `std:timer` (upgrade guide
    // `cordis-std-timer`; `root.get('timer')` becomes `undefined`). Cordis
    // activates a fiber only when EVERY statically declared service exists, so
    // the entries that had `inject: [..., 'timer']` would have been parked on
    // 0.4.0-alpha.2 and later. Those entries now resolve the timer key at
    // runtime (`withTimerService` in `@hytime/dsh-plugin-kit`): they drop the
    // static `timer`, inject `std:timer` and `timer` dynamically, and run on
    // whichever one resolves first. The remaining keys (`settings`, `llm`) did
    // not move.
    //
    // What the compatibility layer does NOT normalize is the name carried by
    // the `internal/service` event: `ReflectService.notify` maps every name
    // through `normalizeServiceName` before emitting, so a listener comparing
    // `serviceName === 'remote.settings'` no longer matches once the service
    // is provided under `remote:settings`. This plugin has two such listeners
    // (`settings-ui` mounts the settings slot and composer registers the seat
    // on late service arrival); they are updated in the same change to accept
    // both spellings, which is what the 0.4.0 window relies on.
    //
    // Everything else this plugin reads is unchanged or additively extended:
    //
    // - `plugin-compatibility` (the `engines.dsh` install gate) is
    //   byte-identical to `0.3.0-rc.4`.
    // - `settings`, `client/store`, `client/ui-slots` are byte-identical.
    // - `api/settings-controller` adds optional `auxiliarySlots` /
    //   `auxiliaryAutomatic` fields to the model catalog; nothing existing
    //   changes shape.
    // - `client/ui-settings`'s slot contract changes comments only.
    // - `llm-pi-ai`'s compat gates keep offering each of the 18 fields this
    //   plugin maps, while also offering newer fields it deliberately leaves
    //   out of its subset (for example Google's `thinkingConfig` and
    //   `requiresToolCallId`). Protocol gating in `gateway/fields.ts` mirrors
    //   the DSH 0.4.1 gates for Google, Mistral and Anthropic.
    // - `boot/app-boot` adds `credentials` to the required services and a
    //   telemetry opt-out helper — neither is read by this plugin.
    // - `client/connection`, `client/locale`, `api/remotes` are either
    //   additive (new auxiliary-model event/namespace) or unrelated.
    minimum: '0.4.0-0',
    maximumExclusive: '0.4.1-0',
    capabilities: {
      settingsTransport: 'modern',
      settingsApi: 'remote.settings',
      settingsModel: 'entry-config',
      baseModelFields: completeBaseModelFields,
      gatewayCompatFields: ALPHA3_PLUS_COMPAT_FIELDS,
      externalLanguages: true,
      takeoverTransport: 'optional',
    },
  },
  {
    // The 0.4.1 line. Verified through `0.4.1-alpha.2`; the bound is the first
    // release of the next minor line (`0.4.2-0`), so the whole `0.4.1` line and
    // its prereleases resolve here.
    //
    // A MINOR bump whose vendor step moves cordis `4.3.0` → `4.3.1-alpha.1`.
    // That cordis release renames fibre identity and liveness (`fiber.uid` →
    // `fiber.id`, `state === ACTIVE` → `isReady`, `isDisposed`) and adds
    // `ctx.use()` for what `ctx.plugin()` did. The old names stay as
    // deprecated aliases (`plugin`, `uid`, `assertActive`), and everything
    // this plugin calls — `ctx.get`, `ctx.inject`, `ctx.effect`, `ctx.on`,
    // `ctx.timeout` — is unchanged in shape and semantics. The `std:timer`
    // key this plugin resolves at runtime also did not move again.
    //
    // The DSH surfaces this plugin reads are either unchanged or renames of
    // the same internal shape:
    //
    // - `plugin-compatibility` (the `engines.dsh` install gate) is
    //   byte-identical to `0.4.0-rc.2`, and so is `0.4.0-rc.2` to `rc.1`.
    // - `settings` changes 8 lines: `fiber.state !== ACTIVE` → `!fiber.isReady`
    //   and `fiber.uid` → `fiber.id` inside the service. This plugin never
    //   reads those fields; the controller, `configForms` and descriptor shapes
    //   are untouched.
    // - `llm-pi-ai` keeps every compat field this plugin maps; newer fields
    //   outside its 18-field subset remain available only in DSH's own editor.
    //   The 0.4.1 pi-ai 1.12 catalog removes 22 models, so the defaults fill now
    //   asks the live `llm.resolveModelInfo` before writing and skips entries
    //   whose catalog reasoning already exists or whose lookup fails.
    // - `client/ui-slots` and `client/store` are byte-identical.
    // - `api/settings-controller`, `api/remotes`, `client/connection`,
    //   `client/locale`, `client/ui-model-selection` are cordis-internal
    //   `fiber.uid`/`ctx.plugin` → `isDisposed`/`ctx.use` renames (plus an
    //   optional auxiliary-model field and a developer-tools setting).
    // - `boot/app-boot` swaps the same cordis liveness names and adds a
    //   `group-row` helper; neither is read by this plugin.
    //
    // The 0.4.1 pi-ai 1.12 model-catalog guide is relevant: stored
    // `modelOverrides` for removed ids are reported and new overrides for them
    // are rejected. The plugin's fill skips entries the live registry cannot
    // resolve, and its compaction/subagent policies follow the 0.4.1 route and
    // explicit-delegation semantics. The remaining guides do not rename a
    // surface this plugin calls.
    //
    // `0.4.1-alpha.2` vendors cordis `4.3.1-alpha.3`. That cordis step renames
    // the registry classes (`RegistryService` → `ComponentRegistry`,
    // `ReflectService` → `ServiceRegistry`), drops the `strict` argument from
    // `ctx.get()` (the read now returns a not-ready provider's value only when
    // the caller has that service injected), and makes `fiber.inject` a getter
    // that must be replaced through `fiber.setInject()`. This plugin calls
    // `ctx.get()` with one argument only, never writes `fiber.inject`, and
    // `ctx.on` still returns a callable `Disposable` — so every surface it
    // calls keeps working. `std:timer` stays the key. Of the DSH surfaces read
    // here, only `boot/app-boot` changes (root-teardown `NOT_LIVE` handling in
    // recomposition, `ctx.reflect.store` → `ctx[Context.services].store`); the
    // remaining packages are byte-identical to `alpha.1`.
    minimum: '0.4.1-0',
    maximumExclusive: '0.4.2-0',
    capabilities: {
      settingsTransport: 'modern',
      settingsApi: 'remote.settings',
      settingsModel: 'entry-config',
      baseModelFields: completeBaseModelFields,
      gatewayCompatFields: ALPHA3_PLUS_COMPAT_FIELDS,
      externalLanguages: true,
      takeoverTransport: 'optional',
    },
  },
]

function comparableVersion(value: string): ComparableVersion {
  const [withoutBuild] = value.split('+', 2)
  const separator = withoutBuild.indexOf('-')
  const core = separator === -1 ? withoutBuild : withoutBuild.slice(0, separator)
  const prerelease = separator === -1 ? undefined : withoutBuild.slice(separator + 1)
  const [major, minor, patch] = core.split('.').map(Number)
  return {
    major,
    minor,
    patch,
    prerelease: prerelease === undefined
      ? []
      : prerelease.split('.').map((part) => /^\d+$/.test(part) ? Number(part) : part),
  }
}

function compareVersions(left: ComparableVersion, right: ComparableVersion): number {
  for (const key of ['major', 'minor', 'patch'] as const) {
    if (left[key] !== right[key]) return left[key] < right[key] ? -1 : 1
  }

  if (left.prerelease.length === 0 || right.prerelease.length === 0) {
    if (left.prerelease.length === right.prerelease.length) return 0
    return left.prerelease.length === 0 ? 1 : -1
  }

  const length = Math.max(left.prerelease.length, right.prerelease.length)
  for (let index = 0; index < length; index += 1) {
    const leftPart = left.prerelease[index]
    const rightPart = right.prerelease[index]
    if (leftPart === undefined || rightPart === undefined) return leftPart === undefined ? -1 : 1
    if (leftPart === rightPart) continue
    if (typeof leftPart === 'number' && typeof rightPart === 'string') return -1
    if (typeof leftPart === 'string' && typeof rightPart === 'number') return 1
    return leftPart < rightPart ? -1 : 1
  }
  return 0
}

export function isValidSemver(value: unknown): value is string {
  return typeof value === 'string' && semverPattern.test(value)
}

export function capabilitiesForVersion(version: string): DshVersionCapabilities | undefined {
  if (!isValidSemver(version)) return undefined

  const comparable = comparableVersion(version)
  return versionRanges.find((range) => (
    compareVersions(comparable, comparableVersion(range.minimum)) >= 0
      && compareVersions(comparable, comparableVersion(range.maximumExclusive)) < 0
  ))?.capabilities
}

export function takeoverTransportForVersion(version: string): TakeoverTransport | undefined {
  return capabilitiesForVersion(version)?.takeoverTransport
}

export function takeoverSupportedForVersion(version: string): boolean {
  return takeoverTransportForVersion(version) === 'optional'
}

export function settingsModelForVersion(version: string): SettingsModel | undefined {
  return capabilitiesForVersion(version)?.settingsModel
}

/**
 * Whether the Host's pi-ai runtime already supplies `x-opencode-session`.
 *
 * DSH `0.2.0-rc.1` bundles pi-ai `0.85.1` (no native Header); `0.2.0-rc.2`
 * moves to pi-ai `0.87.1`, whose OpenCode routes derive the Header from
 * `sessionId`. The plugin control is only needed below that release.
 */
export function hasNativeOpenCodeSessionHeader(version: unknown): boolean {
  if (typeof version !== 'string' || !isValidSemver(version)) return false
  return compareVersions(comparableVersion(version), comparableVersion('0.2.0-rc.2')) >= 0
}

/**
 * The settings model the plugin must code against. The live service decides,
 * because the same version can be reached through a compatibility provider;
 * the version map only answers when the service exposes neither shape. An
 * unknown version with an unknown service yields `undefined`, and callers keep
 * their most conservative behaviour.
 */
export function settingsModelForRuntime(input: {
  readonly settings?: unknown
  readonly version?: unknown
}): SettingsModel | undefined {
  const detected = settingsModelOf(input.settings)
  if (detected !== undefined) return detected
  return typeof input.version === 'string' ? settingsModelForVersion(input.version) : undefined
}
