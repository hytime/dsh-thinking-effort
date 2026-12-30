/**
 * Thinking-effort composer model seat (`conversation.input.model`): registers
 * the seat over the optional shared model directory. The directory service is
 * read from the application context at apply time — when the official
 * ui-model-selection plugin is absent the seat is skipped so the Settings page
 * keeps working. The injected face is exactly the JSON-safe directory
 * store/verbs (`{ directory, load, select }`); the seat renders only through
 * those props.
 *
 * DSH version adaptation (see version-research.md): the seat's closure calls
 * `directoryFor()`, whose controller internally reaches the session remote
 * face. That face is `remote.session` from DSH `0.1.2-alpha.1+` (npm
 * `0.1.2-alpha.2`+) but `connection.api.sessions` on `0.1.0-rc.7` and
 * `0.1.0-rc.8` — a version where `remote.session` does not exist as a service.
 * Because Cordis silently parks a fiber whose `inject` lists a missing service
 * (never calling `apply`), the seat must declare `remote.session` only when the
 * runtime exposes it, decided here by a shape probe via `context.get` (the
 * inject-free read face).
 */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { LOCALE_NS, asModelDirectories, createModelDirectoryFaceResolver, hasSessionRemote, modelDirectoryCompatibility, registerComponentSlot } from '@hytime/dsh-plugin-kit'
import type { ClientContext, ClientLocale, ClientSlots, ComponentSwitchStore, Translation } from '@hytime/dsh-plugin-kit'
import { Slider } from './slider.js'
import type { ModelDirectoryState, ModelSelection, SliderSlotBridge } from './slider.js'

/**
 * Re-exported for callers that reach the session-remote probe through this
 * seat's module. The implementation lives in `src/compat/model-directory.ts`:
 * this seat and the directory compatibility planner must agree on the probe,
 * because it decides whether `remote.session` is listed in a Cordis `inject` —
 * the difference between registering the seat and silently parking its fiber.
 */
export { hasSessionRemote }

export { Slider } from './slider.js'
export type {
  ModelCatalogFailure,
  ModelCatalogModel,
  ModelDirectoryState,
  ModelProviderGroup,
  ModelReasoning,
  ModelReasoningEffort,
  ModelSelection,
  SliderDirectory,
  SliderProps,
} from './slider.js'

/** Target slot key of the composer model seat. */
export const SEAT_NAME = 'conversation.input.model'
/**
 * Shadowing priority. `conversation.input.model` is a SINGLE slot and its
 * winner is the first entry in ASCENDING priority order, so a negative value
 * here WINS over the shipped `ModelSelect` (priority 0): this seat replaces the
 * official effort control on purpose, it does not yield to it.
 */
export const SEAT_PRIORITY = -10

/** The seat's injected business face ({@link SliderProps} minus `t`). */
export interface ComposerSeatInjected {
  readonly directory: Readonly<{ getSnapshot(): ModelDirectoryState; subscribe(fn: () => void): () => void }>
  readonly load: () => void
  readonly select: (selection: ModelSelection) => Promise<boolean>
}

/**
 * The child slots this seat must render, matching what the shipped selector
 * declares for the slot this seat wins.
 *
 * `conversation.input.model` is a SINGLE slot: the shipped selector only stops
 * rendering, it does not unregister, so its children stay declared under its own
 * name. Re-declaring them here is what gives this seat the same child share the
 * shipped one had, and the render function forwards them into this menu. Without
 * that, every entry appended to `conversation.input.model.options` — Agent Team's
 * session switch among them — stays registered and silently disappears.
 */
const SEAT_CHILDREN = {
  'conversation.input.model.label': { kind: 'single', scope: 'session', inline: true },
  'conversation.input.model.options': { kind: 'list', scope: 'session' },
  'conversation.input.model.pane': { kind: 'keyed', scope: 'session' },
} as const

/**
 * The child-slot dispatcher the slot layer injects for a declared child set.
 *
 * Supplied as a prop named `renderSlot`, narrowed to the entry's declared
 * children. Typed structurally here because this package does not depend on the
 * official slot types.
 */
interface SeatRenderSlotProps {
  readonly renderSlot?: (key: string, owner: unknown, opts?: unknown) => ReactNode
}

export type ComposerSeatProps = ComposerSeatInjected
  & SeatRenderSlotProps
  & { readonly locked?: boolean; readonly t?: Translation }

/**
 * Adapt the injected dispatcher to the two calls this menu makes.
 *
 * `options` carries the owner share the shipped menu passes at that site, so an
 * entry reading `locked`/`dismiss`/`reportFailure` behaves as it does under the
 * shipped selector. `pane` is forwarded for keyed consumers, but this menu shows
 * no detail pane of its own, so a pane's own navigation is left to its entry.
 *
 * @param props - the seat's render props.
 * @returns the bridge, or `undefined` when the host predates the declarations.
 */
function seatSlotBridge(props: ComposerSeatProps): SliderSlotBridge | undefined {
  const render = props.renderSlot
  if (typeof render !== 'function') return undefined
  const controls = {
    locked: props.locked === true,
    dismiss: () => undefined,
    reportFailure: () => undefined,
  }
  return {
    options: () => render('conversation.input.model.options', controls) as ReactNode,
    pane: (key: string) => render('conversation.input.model.pane', controls, { key }) as ReactNode,
  }
}

/**
 * Register the composer model seat over a Cordis-style client context. The
 * optional `modelDirectories` service is a declared `inject` dependency, so the
 * seat registers only when the official ui-model-selection service is live; it
 * is skipped when that service is absent. The `inject` list includes
 * `remote.session` only on runtimes that expose it (modern DSH); older
 * runtimes register with the base list, which is enough because the directory
 * controller owns its own `connection` face there.
 * @param context - client root context (slots + locale + optional model service).
 */
export function apply(context: ClientContext, switches?: ComponentSwitchStore): void {
  const translate = context.get('locale')
    ? (context.get('locale') as ClientLocale).bind(LOCALE_NS)
    : (key: string) => key
  let registered = false

  const registerWhenReady = (): void => {
    if (registered) return
    const modelDirectories = context.get('modelDirectories')
    if (!asModelDirectories(modelDirectories)) return

    const compatibility = modelDirectoryCompatibility(context)
    registered = true
    context.plugin({
      name: 'dsh-thinking-effort:composer-seat',
      inject: compatibility.inject,
      apply: (scope: ClientContext): void => {
        const scopedSlots = (scope as ClientContext & { slots?: ClientSlots }).slots
        if (scopedSlots === undefined) return
        const directories = asModelDirectories(scope.get('modelDirectories'))
        if (directories === undefined) return
        const resolveFace = createModelDirectoryFaceResolver(scope, directories)

        // Match the official ui-model-selection composition: slots.inject owns
        // the registration effect for the declaring plugin fiber and disposes
        // it when the fiber is unloaded or its slot declaration collapses.
        scopedSlots.inject(SEAT_NAME, () => registerComponentSlot(switches, 'composer', () => scopedSlots.register(
          {
            name: SEAT_NAME,
            priority: SEAT_PRIORITY,
            locale: LOCALE_NS,
            children: SEAT_CHILDREN,
            inject: (sessionId: string) => resolveFace(sessionId),
          },
          (props: ComposerSeatProps) => createElement(Slider, {
            directory: props.directory,
            load: props.load,
            select: props.select,
            locked: props.locked,
            t: props.t ?? translate,
            slots: seatSlotBridge(props),
          }),
        )))
      },
    })
  }

  // The official resolver is itself a plugin with service dependencies. It may
  // appear after this package's apply; probe now and retry on service updates.
  registerWhenReady()
  context.on('internal/service', (serviceName) => {
    // Cordis 4.2.2+ names associated services with `:` and normalizes the
    // `internal/service` payload the same way, so a `remote.session` listener
    // must accept `remote:session` too.
    if (serviceName === 'modelDirectories'
      || serviceName === 'remote.session' || serviceName === 'remote:session') registerWhenReady()
  })
}
