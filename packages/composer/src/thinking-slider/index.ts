/**
 * Thinking-effort controls inside DSH's native model menu: one root option
 * opens a plugin-owned pane holding the slider. The shipped model selector
 * remains the only owner of `conversation.input.model` and its child slots, so
 * model selection, Agent Team and other plugins' menu options are untouched.
 * The directory service is read from the application context at apply time —
 * when the official ui-model-selection plugin is absent the contribution is
 * skipped so the Settings page keeps working. The injected face is exactly
 * the JSON-safe directory store/verbs (`{ directory, load, select }`); the
 * entry and pane render only through those props.
 *
 * DSH version adaptation (see version-research.md): the control's closure calls
 * `directoryFor()`, whose controller internally reaches the session remote
 * face. That face is `remote.session` from DSH `0.1.2-alpha.1+` (npm
 * `0.1.2-alpha.2`+) but `connection.api.sessions` on `0.1.0-rc.7` and
 * `0.1.0-rc.8` — a version where `remote.session` does not exist as a service.
 * Because Cordis silently parks a fiber whose `inject` lists a missing service
 * (never calling `apply`), the control must declare `remote.session` only when the
 * runtime exposes it, decided here by a shape probe via `context.get` (the
 * inject-free read face).
 */
import { createElement } from 'react'
import { LOCALE_NS, asModelDirectories, createModelDirectoryFaceResolver, hasSessionRemote, modelDirectoryCompatibility, registerComponentSlot } from '@hytime/dsh-plugin-kit'
import type { ClientContext, ClientLocale, ClientSlots, ComponentSwitchStore, Translation } from '@hytime/dsh-plugin-kit'
import { EFFORT_PANE_KEY, EffortMenuItem, Slider } from './slider.js'
import type { EffortMenuItemProps, ModelSelection, SliderDirectory } from './slider.js'

/**
 * Re-exported for callers that reach the session-remote probe through this
 * composer module. The implementation lives in `src/compat/model-directory.ts`:
 * this control and the directory compatibility planner must agree on the probe,
 * because it decides whether `remote.session` is listed in a Cordis `inject` —
 * the difference between registering the control and silently parking its fiber.
 */
export { hasSessionRemote }

export { EFFORT_PANE_KEY, EffortMenuItem, Slider } from './slider.js'
export type {
  EffortDirectoryProps,
  EffortMenuItemProps,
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

/** Native model-menu child slots; both are owned by the shipped selector. */
const MENU_OPTIONS_SLOT = 'conversation.input.model.options'
const MENU_PANE_SLOT = 'conversation.input.model.pane'
const MENU_ITEM_ID = EFFORT_PANE_KEY

/** The slider's injected business face. */
export interface ComposerEffortInjected {
  readonly directory: SliderDirectory
  readonly load: () => void
  readonly select: (selection: ModelSelection) => Promise<boolean>
}

type MenuItemRuntimeProps = ComposerEffortInjected & Pick<EffortMenuItemProps, 'locked' | 'openPane'>
  & { readonly t?: Translation }

export type ComposerEffortPaneProps = ComposerEffortInjected & {
  readonly locked?: boolean
  readonly t?: Translation
}

/**
 * Register the slider entry and pane inside the native model menu. The
 * optional `modelDirectories` service is a declared `inject` dependency, so
 * the contribution appears only when the official ui-model-selection service
 * is live. The pane declaration is the capability gate: older DSH releases
 * that expose only `model.options` cannot render a slider detail pane, so
 * neither registration is made there. The native model slot is never
 * registered or shadowed.
 *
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
      name: 'dsh-thinking-effort:composer-effort-control',
      inject: compatibility.inject,
      apply: (scope: ClientContext): void => {
        const scopedSlots = (scope as ClientContext & { slots?: ClientSlots }).slots
        if (scopedSlots === undefined) return
        const directories = asModelDirectories(scope.get('modelDirectories'))
        if (directories === undefined) return
        const resolveFace = createModelDirectoryFaceResolver(scope, directories)

        // The native selector owns the model slot and declares these child
        // slots. Waiting for the pane declaration prevents an entry from
        // appearing on hosts where model.options exists without a pane outlet.
        scopedSlots.inject(MENU_PANE_SLOT, () => {
          const disposePane = registerComponentSlot(switches, 'composer', () => scopedSlots.register(
            {
              name: MENU_PANE_SLOT,
              key: EFFORT_PANE_KEY,
              locale: LOCALE_NS,
              inject: (sessionId: string) => resolveFace(sessionId),
            },
            (props: ComposerEffortPaneProps) => createElement(Slider, {
              directory: props.directory,
              load: props.load,
              select: props.select,
              locked: props.locked,
              t: props.t ?? translate,
            }),
          ))
          const disposeMenu = registerComponentSlot(switches, 'composer', () => scopedSlots.register(
            {
              name: MENU_OPTIONS_SLOT,
              id: MENU_ITEM_ID,
              locale: LOCALE_NS,
              inject: (sessionId: string) => resolveFace(sessionId),
            },
            (props: MenuItemRuntimeProps) => createElement(EffortMenuItem, {
              directory: props.directory,
              locked: props.locked,
              openPane: props.openPane,
              t: props.t ?? translate,
            }),
          ))
          return () => {
            disposeMenu()
            disposePane()
          }
        })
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
