import { createElement } from 'react'
import { hasNativeOpenCodeSessionHeaderFromBoot, partEnabled, registerComponentSlot } from '@hytime/dsh-plugin-kit'
import { LOCALE_DATA } from './locales.js'
import { settingsBridge } from './settings-bridge.js'
import { createTakeoverRuntimeStore, observeTakeoverSettings } from './takeover-runtime.js'
import { LOCALE_NS } from './constants.js'
import { SectionEditor } from './SectionEditor.js'
import { LegacyMigrationModal } from './components/LegacyMigrationModal.js'
import type { ClientContext, ClientLocale, ClientSlots, ComponentSwitchStore, ConfigFormsService } from '@hytime/dsh-plugin-kit'
import { useSyncExternalStore } from 'react'

export const name = '@hytime/dsh-thinking-effort'
export const inject = ['slots', 'connection', 'locale'] as const

/**
 * The legacy-migration dialog, rendered only while its Loader row is on.
 *
 * The slot stays registered so the dialog can appear when its row is enabled.
 */
function MigrationOverlayGate({ settings, t, switches }: {
  readonly settings: Parameters<typeof LegacyMigrationModal>[0]['settings']
  readonly t: Parameters<typeof LegacyMigrationModal>[0]['t']
  readonly switches?: ComponentSwitchStore
}): ReturnType<typeof createElement> | null {
  const snapshot = useSyncExternalStore(
    switches?.subscribe ?? (() => () => undefined),
    switches?.getSnapshot ?? (() => undefined),
    switches?.getSnapshot ?? (() => undefined),
  )
  // No store means an older caller, which renders everything.
  if (switches !== undefined && snapshot !== undefined && !partEnabled(snapshot, 'migration')) return null
  return createElement(LegacyMigrationModal, { settings, t })
}

const SLOT_NAME = 'settings.section'
// A UI Slot id, unrelated to the settings section id (`PLUGIN_ENTRY_ID`).
const SLOT_ID = 'thinking-effort'
const SLOT_ORDER = 12
const BUNDLE_SETTINGS_NAME = 'plugins.bundle.settings'
const BUNDLE_SETTINGS_ID = 'thinking-effort-settings'
const OVERLAY_NAME = 'shell.overlay'
const OVERLAY_ID = 'thinking-effort-legacy-migration'
const OVERLAY_ORDER = 40

interface BundleSettingsProps {
  readonly subject?: {
    readonly kind?: string
    readonly pkg?: { readonly name?: string }
  }
}

function hasLanguage(locale: ClientLocale, id: string): boolean {
  const snapshot = locale.getSnapshot?.()
  return Array.isArray(snapshot?.locales) && snapshot.locales.some((entry) => entry?.id === id)
}

/**
 * A live view of the optional `ctx.configForms` service (DSH 0.1.7+).
 *
 * The service belongs to `@deepseek-ai/dsh-client-ui-settings`, whose fiber can
 * activate AFTER this plugin's `apply` (client entries are created
 * concurrently), and `mount()` registers its slots exactly once. Re-reading on
 * every `get` therefore lets a late arrival reach an editor that is already
 * mounted, and keeps `configForms` out of the static `inject` array — a
 * declared-but-missing service parks the whole fiber.
 *
 * DSH 0.3.0 stopped providing the service: its Client Service catalogue holds
 * only `layout`, `locale`, `sessions`, `slots`, `theme`, `timer`, `uiWorkspace`
 * and `workspaces`. That is a supported state, not a break — an absent face
 * leaves `formFor` off the built `SettingsApi`, and every save then goes through
 * `remote.settings`, which is the transport this plugin used before 0.1.7
 * existed. Verified on 0.3.0-rc.1: the panel renders, a model card opens, and an
 * edit reports "saved" with no console error.
 *
 * @param context - The client context whose service table is re-read per call.
 * @returns A `ConfigFormsService` face that is never itself `undefined`; `get`
 *   answers `undefined` while the real service has not been provided yet.
 */
function configFormsView(context: ClientContext): ConfigFormsService {
  const resolve = (): ConfigFormsService | undefined => {
    const value = context.get('configForms')
    return value !== null && typeof value === 'object' && typeof (value as ConfigFormsService).get === 'function'
      ? value as ConfigFormsService
      : undefined
  }
  return {
    get: (entryId) => resolve()?.get(entryId),
    whileServed: (namespaces, register) => {
      const service = resolve()
      if (service?.whileServed !== undefined) return service.whileServed(namespaces, register)
      // Older hosts have no shipped-namespace mirror; keep the page visible
      // exactly as it was and let the editor report a missing section.
      return register(new Set(namespaces))
    },
  }
}

export interface SettingsApplyOptions {
  readonly switches?: ComponentSwitchStore
  readonly reread?: () => Promise<unknown>
}

export function apply(context: ClientContext, options: SettingsApplyOptions = {}): void {
  const { switches, reread } = options
  const onMounted = reread === undefined ? undefined : () => { void reread() }
  const slots = context.get('slots') as ClientSlots | undefined
  if (slots === undefined) return
  const connection = context.get('connection') as import('@hytime/dsh-plugin-kit').ClientConnection | undefined
  const locale = context.get('locale') as ClientLocale
  const configForms = configFormsView(context)
  const nativeOpenCodeSessionHeader = hasNativeOpenCodeSessionHeaderFromBoot()
  let mounted = false

  const mount = (settings: ReturnType<typeof settingsBridge>): void => {
    if (mounted || settings === undefined) return
    mounted = true
    const runtime = createTakeoverRuntimeStore()
    const observedSettings = observeTakeoverSettings(settings, runtime.update)
    const translate = locale.bind(LOCALE_NS)
    context.effect(() => {
      const languageDisposers: Array<() => void> = []
      const disposeDictionaries = locale.register(LOCALE_NS, LOCALE_DATA)
      const canRegisterExternalLanguages = settings.externalLanguages && typeof locale.addLanguage === 'function'
      try {
        if (canRegisterExternalLanguages && !hasLanguage(locale, 'ja')) {
          languageDisposers.push(locale.addLanguage!({ id: 'ja', label: translate('languageJapanese'), fallback: 'en' }))
        }
        if (canRegisterExternalLanguages && !hasLanguage(locale, 'ko')) {
          languageDisposers.push(locale.addLanguage!({ id: 'ko', label: translate('languageKorean'), fallback: 'en' }))
        }
      } catch (error) {
        for (const dispose of languageDisposers.reverse()) dispose()
        disposeDictionaries()
        runtime.dispose()
        observedSettings.dispose()
        throw error
      }
      return () => {
        observedSettings.dispose()
        runtime.dispose()
        for (const dispose of languageDisposers.reverse()) dispose()
        disposeDictionaries()
      }
    }, 'dsh-thinking-effort: language pack dictionaries')

    const renderSettingsEditor = (): ReturnType<typeof createElement> => createElement(SectionEditor, {
      settings: observedSettings, locale, t: translate, takeoverRuntime: runtime,
      switches, onMounted, nativeOpenCodeSessionHeader,
    })
    // Both editor surfaces edit llm-pi-ai, so DSH 0.4.0+ withdraws them while
    // that namespace is not served. Older hosts lack whileServed and keep the
    // previous always-registered behavior through the compatibility fallback.
    const registerSettingsSurfaces = (): (() => void) => {
      const disposeSection = slots.inject(SLOT_NAME, () => registerComponentSlot(switches, 'settings', () => slots.register(
        {
          name: SLOT_NAME,
          id: SLOT_ID,
          order: SLOT_ORDER,
          locale: LOCALE_NS,
          label: () => translate('pageTitle'),
        },
        renderSettingsEditor,
      )))
      // The Plugins page shows settings.section on a row's own configuration
      // surface, but a bundle whose root row module equals the package name
      // renders bundleSections as empty. Contribute the same editor explicitly
      // through the official bundle-settings list so the plugin's Settings tab
      // shows the configuration without duplicating any UI.
      const disposeBundle = slots.inject(BUNDLE_SETTINGS_NAME, () => registerComponentSlot(switches, 'settings', () => slots.register(
        {
          name: BUNDLE_SETTINGS_NAME,
          id: BUNDLE_SETTINGS_ID,
          order: SLOT_ORDER,
        },
        (props: BundleSettingsProps) => {
          const subject = props.subject
          if (subject?.kind !== 'bundle' || subject.pkg?.name !== name) return null
          return renderSettingsEditor()
        },
      )))
      return () => {
        disposeBundle()
        disposeSection()
      }
    }
    const liveConfigForms = context.get('configForms') as ConfigFormsService | undefined
    if (typeof liveConfigForms?.whileServed === 'function') {
      context.effect(
        () => configForms.whileServed!(['llm-pi-ai'], registerSettingsSurfaces),
        'dsh-thinking-effort: settings surfaces follow llm-pi-ai service',
      )
    } else {
      // Legacy hosts and the pre-0.4 client used to have no whileServed API.
      // `slots.inject` already owns its effect, so no extra cleanup wrapper is
      // needed or wanted here.
      registerSettingsSurfaces()
    }
    slots.inject(OVERLAY_NAME, () => slots.register(
      { name: OVERLAY_NAME, id: OVERLAY_ID, order: OVERLAY_ORDER },
      () => createElement(MigrationOverlayGate, { settings: observedSettings, t: translate, switches }),
    ))
  }

  const mountFromRemote = (): void => {
    mount(settingsBridge(connection, context.get('remote.settings'), locale.addLanguage, configForms))
  }
  mountFromRemote()
  context.on('internal/service', (serviceName) => {
    // Cordis 4.2.2+ names associated services with `:` and normalizes the
    // `internal/service` payload the same way, so a `remote.settings` listener
    // must accept `remote:settings` too. `remote` and `configForms` carry no
    // separator and are unaffected.
    if (serviceName === 'remote.settings' || serviceName === 'remote:settings'
      || serviceName === 'remote' || serviceName === 'configForms') mountFromRemote()
  })
}
