// @vitest-environment jsdom
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SectionEditor } from '../packages/settings-ui/src/client/SectionEditor.js'
import { AUTO_SAVE_IDLE_MS } from '../packages/settings-ui/src/client/section-editor/use-auto-save.js'
import { createTakeoverRuntimeStore, type TakeoverRuntimeResolution } from '../packages/settings-ui/src/client/takeover-runtime.js'
import { resolveGatewayCompat } from '@hytime/dsh-plugin-kit'
import { GatewayCompatControls, renderGatewayCompatControls } from '../packages/settings-ui/src/client/components/GatewayCompatControls.js'
import { ModelEditor } from '../packages/settings-ui/src/client/components/ModelEditor.js'
import { ConfigBackupCard } from '../packages/settings-ui/src/client/components/ConfigBackupCard.js'
import { inventoryFrom, modelGatewayCompatViewFrom, providerGatewayCompatViewFrom } from '../packages/settings-ui/src/client/model-inventory.js'
import { en, ja, ko, zh } from '../packages/settings-ui/src/client/locales.js'
import { isOpenCodeSessionNamespace, openCodeSessionKey, openCodeSessionView } from '../packages/settings-ui/src/client/model-header-ops.js'
import { applyOpenCodeSessionMutation, createOpenCodeSessionState, saveOpenCodeSession, type OpenCodeSessionState } from '../packages/settings-ui/src/client/SectionEditor.js'
import { modelView, providerView } from './gateway-compat-test-helpers.js'
import { iosPalette } from '../packages/settings-ui/src/client/theme.js'
import type {
  ClientLocale,
  ClientResult,
  ConfigFormFace,
  InventoryItem,
  SettingsApi,
  SettingsNamespace,
  SettingsOp,
  Translation,
} from '@hytime/dsh-plugin-kit'

const packageManifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', 'package.json'), 'utf8')) as { version: string }

const text = (key: string, params?: Record<string, unknown>): string => {
  const value = (zh as Record<string, string>)[key] ?? key
  return value.replace(/\{(\w+)\}/g, (_match: string, name: string) => String(params?.[name] ?? `{${name}}`))
}

const realGatewaySchema = {
  uid: 6,
  refs: {
    '0': { type: 'boolean', meta: {} },
    '1': { type: 'string', meta: {} },
    '2': { type: 'object', meta: { default: {} }, dict: {
      supportsStore: 0,
      supportsDeveloperRole: 0,
      supportsReasoningEffort: 0,
      supportsUsageInStreaming: 0,
      supportsFinishReason: 0,
      requiresToolResultName: 0,
      requiresAssistantAfterToolResult: 0,
      requiresThinkingAsText: 0,
      requiresReasoningContentOnAssistantMessages: 0,
      supportsThinkingTokenBudget: 0,
      supportsStrictMode: 0,
      supportsLongCacheRetention: 0,
      maxTokensField: 1,
      thinkingFormat: 1,
      cacheControlFormat: 1,
    } },
    '3': { type: 'object', meta: { default: {} }, dict: { compat: 2 } },
    '4': { type: 'dict', meta: { default: {} }, inner: 3, sKey: 5 },
    '5': { type: 'string', meta: {} },
    '6': { type: 'object', meta: { default: {} }, dict: { providers: 4 } },
  },
} as const

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const namespace = (overrides: Partial<SettingsNamespace> = {}): SettingsNamespace => ({
  ns: 'llm-pi-ai',
  revision: 2,
  value: {
    providers: {
      provider: {
        models: [
          {
            id: 'model-a',
            name: 'Model A',
            reasoningEfforts: { off: null },
            input: ['text'],
            contextWindow: 8192,
          },
          {
            id: 'model-b',
            reasoningEfforts: { off: null, high: 'high' },
            input: ['text', 'image'],
          },
        ],
        modelOverrides: {
          'override-a': {
            name: 'Override A',
            reasoningEfforts: { off: null, low: 'low' },
            input: ['image'],
          },
        },
      },
    },
  },
  user: { subagentEffort: 'high' },
  ...overrides,
})

/**
 * The plugin's own section under the 0.1.7 entry-config model: the Loader entry
 * id names it, and every plugin setting — including `subagentEffort` — lives in
 * it rather than in the `llm-pi-ai` section.
 */
const entryConfigNamespace = (overrides: Partial<SettingsNamespace> = {}): SettingsNamespace => ({
  ns: 'thinking-effort',
  revision: 9,
  value: {
    opencodeSession: { providers: { provider: { models: { 'model-a': true } } } },
    subagentEffort: 'medium',
    profiles: {},
    autoBackup: { kind: 'dsh-thinking-effort/config-snapshot', version: 1, createdAt: '', pluginVersion: '', sourceProfile: 'unknown', sections: {} },
  },
  user: { subagentEffort: 'medium' },
  ...overrides,
})

const openCodeNamespace = (overrides: Partial<SettingsNamespace> = {}): SettingsNamespace => ({
  ns: 'dsh-thinking-effort',
  revision: 17,
  value: {
    opencodeSession: {
      providers: {
        provider: { models: { 'model-a': true } },
      },
    },
  },
  ...overrides,
})

const modelItem = (source: SettingsNamespace = namespace()): InventoryItem => {
  const item = inventoryFrom(source).find((candidate) => candidate.route === 'provider' && candidate.model === 'model-a')
  if (item === undefined) throw new Error('missing provider/model-a fixture')
  return { ...item, modelSourceConflict: false }
}

const openCodeLlmNamespace = (overrides: Partial<SettingsNamespace> = {}): SettingsNamespace => namespace({
  value: {
    providers: {
      provider: {
        models: [
          {
            id: 'model-a',
            name: 'Model A',
            reasoningEfforts: { off: null },
            input: ['text'],
            contextWindow: 8192,
          },
          {
            id: 'model-b',
            name: 'Model B',
            reasoningEfforts: { off: null, high: 'high' },
            input: ['text', 'image'],
          },
        ],
      },
    },
  },
  ...overrides,
})

function localeSnapshot(locales: readonly string[] = ['zh', 'en', 'ja']): ClientLocale {
  return {
    register: () => () => undefined,
    bind: () => text,
    getSnapshot: () => ({ active: 'zh', locales: locales.map((id) => ({ id })) }),
    setLocale: vi.fn(),
  }
}

function renderEditor(options: {
  describe?: () => Promise<ClientResult<{ namespaces: readonly SettingsNamespace[] }>>
  mutate?: (ns: string, ops: readonly SettingsOp[], revision: number) => Promise<ClientResult<SettingsNamespace>>
  baseNamespace?: SettingsNamespace
  namespaces?: readonly SettingsNamespace[]
  locales?: readonly string[]
  compatibilityProfile?: 'modern' | 'legacy' | 'unknown'
  takeoverResolution?: TakeoverRuntimeResolution
  /**
   * The DSH 0.1.7+ `ctx.configForms.get(entryId)` face. Omit it and the editor
   * sees no `formFor` at all, exactly like every host before 0.1.7.
   */
  formFor?: (entryId: string) => ConfigFormFace | undefined
  /**
   * The bundle's component switches, as the client entry resolves them. A live
   * store rather than fixed flags, because the panel has to react to a toggle
   * while it is open.
   */
  switches?: Record<string, 'on' | 'off' | 'unknown'>
  /** A live store the test drives, for asserting that a toggle reaches the page. */
  liveStore?: { getSnapshot(): Record<string, 'on' | 'off'>; subscribe(listener: () => void): () => void }
  /** The once-per-mount re-read the entry supplies. */
  onMounted?: () => void
  /** Whether the running DSH/pi-ai already sends the OpenCode session Header. */
  nativeOpenCodeSessionHeader?: boolean
} = {}): {
  container: HTMLDivElement
  root: Root
  locale: ClientLocale
  mutate: ReturnType<typeof vi.fn>
  describe: ReturnType<typeof vi.fn>
  unmount: () => void
} {
  const container = document.createElement('div')
  document.body.append(container)
  const locale = localeSnapshot(options.locales)
  const mutate = vi.fn<SettingsApi['mutate']>(options.mutate ?? (async (ns, _ops, _revision) => ({ ok: true as const, value: ns === 'dsh-thinking-effort' ? openCodeNamespace() : namespace() })))
  // Counted so a test can prove the form path re-reads after a successful write,
  // which is how the accepted form result reaches the provider/model views.
  const describe = vi.fn<() => Promise<ClientResult<{ namespaces: readonly SettingsNamespace[] }>>>(
    options.describe ?? (async () => ({ ok: true as const, value: { namespaces: [options.baseNamespace ?? namespace(), ...(options.namespaces ?? [])] } })),
  )
  const settings: SettingsApi = {
    externalLanguages: false,
    compatibilityProfile: options.compatibilityProfile ?? 'unknown',
    describe,
    mutate,
    ...(options.formFor === undefined ? {} : { formFor: options.formFor }),
  }
  const root = createRoot(container)
  const takeoverRuntime = options.takeoverResolution === undefined ? undefined : createTakeoverRuntimeStore()
  takeoverRuntime?.update(options.takeoverResolution!)
  act(() => {
    const switchStore = options.liveStore ?? (options.switches === undefined ? undefined : {
      getSnapshot: () => options.switches as never,
      subscribe: () => () => undefined,
      // A static fixture never moves away from what it rendered.
    })
    root.render(<SectionEditor settings={settings} locale={locale} t={text as Translation} takeoverRuntime={takeoverRuntime} switches={switchStore as never} {...options.onMounted === undefined ? {} : { onMounted: options.onMounted }} {...options.nativeOpenCodeSessionHeader === undefined ? {} : { nativeOpenCodeSessionHeader: options.nativeOpenCodeSessionHeader }} />)
  })
  return {
    container,
    root,
    locale,
    mutate,
    describe,
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

function button(container: HTMLElement, label: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((candidate) => candidate.getAttribute('aria-label') === label || candidate.textContent?.includes(label))
  expect(found).not.toBeUndefined()
  return found as HTMLButtonElement
}

function setValue(element: HTMLInputElement | HTMLSelectElement, value: string): void {
  const prototype = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}

function allSwitches(container: HTMLElement): HTMLButtonElement[] {
  return [...container.querySelectorAll('button[role="switch"]')] as HTMLButtonElement[]
}

function modelSettingsButton(container: HTMLElement): HTMLButtonElement {
  return button(container, text('openModelSettings'))
}

function providerButton(container: HTMLElement): HTMLButtonElement {
  return button(container, text('expandProvider'))
}

function openFirstModel(container: HTMLElement): void {
  act(() => providerButton(container).click())
  act(() => modelSettingsButton(container).click())
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('OpenCode session Client namespace state', () => {
  it('reads an exact provider/model view without inheriting sibling settings', () => {
    const item = modelItem()
    const plugin = openCodeNamespace()

    expect(isOpenCodeSessionNamespace(plugin)).toBe(true)
    expect(openCodeSessionKey(item)).toBe(JSON.stringify(['provider', 'model-a']))
    expect(openCodeSessionView(plugin, item)).toBe(true)
    expect(openCodeSessionView(plugin, { ...item, model: 'model-b' })).toBe(false)
    expect(openCodeSessionView(plugin, { ...item, route: 'other-provider' })).toBe(false)
  })

  it('marks missing or malformed plugin namespaces unavailable without changing the model UI source', async () => {
    const item = modelItem()
    const missing = createOpenCodeSessionState(undefined, [item])
    const malformed = createOpenCodeSessionState({
      ...openCodeNamespace(),
      revision: undefined as never,
      value: [] as never,
    }, [item])

    expect(missing).toMatchObject({ found: false, available: false, namespace: null, views: {}, drafts: {}, dirty: {} })
    expect(malformed).toMatchObject({ found: true, available: false, namespace: null, views: {}, drafts: {}, dirty: {} })

    const view = renderEditor()
    await settle()
    expect(view.container.textContent).toContain(text('pageTitle'))
    openFirstModel(view.container)
    expect(view.container.textContent).toContain(text('reasoningLevels'))
    view.unmount()
  })

  it('keeps the plugin revision independent and retains a dirty draft after a failed save', () => {
    const item = modelItem()
    const key = openCodeSessionKey(item)
    const initial = createOpenCodeSessionState(openCodeNamespace(), [item])
    const dirty: OpenCodeSessionState = {
      ...initial,
      drafts: { [key]: false },
      dirty: { [key]: true },
    }
    const failed = applyOpenCodeSessionMutation(dirty, {
      ok: false,
      error: { message: 'stale revision' },
    }, [item], key)

    expect(failed).toBe(dirty)
    expect(failed.namespace?.revision).toBe(17)
    expect(failed.drafts[key]).toBe(false)
    expect(failed.dirty[key]).toBe(true)
  })

  it('uses the plugin namespace revision and preserves a failed mutate result', async () => {
    const item = modelItem()
    const mutate = vi.fn<SettingsApi['mutate']>(async (ns, ops, revision) => {
      expect(ns).toBe('dsh-thinking-effort')
      expect(ops).toEqual([{
        op: 'set',
        path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
        value: true,
      }])
      expect(revision).toBe(17)
      return { ok: false as const, error: { message: 'stale revision' } }
    })

    await expect(saveOpenCodeSession({ mutate }, openCodeNamespace(), item, true)).resolves.toEqual({
      ok: false,
      error: { message: 'stale revision' },
    })
    expect(mutate).toHaveBeenCalledTimes(1)
  })

  it('refreshes a clean draft and only the saved key after a successful plugin mutation', () => {
    const item = modelItem()
    const other = { ...item, model: 'model-b' }
    const key = openCodeSessionKey(item)
    const otherKey = openCodeSessionKey(other)
    const initial = createOpenCodeSessionState(openCodeNamespace(), [item, other])
    const dirty: OpenCodeSessionState = {
      ...initial,
      drafts: { [key]: false, [otherKey]: true },
      dirty: { [key]: true, [otherKey]: true },
    }
    const saved = openCodeNamespace({
      revision: 18,
      value: {
        opencodeSession: {
          providers: {
            provider: { models: { 'model-a': false, 'model-b': true } },
          },
        },
      },
    })
    const refreshed = applyOpenCodeSessionMutation(dirty, { ok: true, value: saved }, [item, other], key)

    expect(refreshed.namespace?.revision).toBe(18)
    expect(refreshed.views[key]).toBe(false)
    expect(refreshed.drafts[key]).toBe(false)
    expect(refreshed.dirty[key]).toBeUndefined()
    expect(refreshed.drafts[otherKey]).toBe(true)
    expect(refreshed.dirty[otherKey]).toBe(true)
  })

  it('preserves a dirty draft when the plugin mutation returns an invalid namespace descriptor', () => {
    const item = modelItem()
    const key = openCodeSessionKey(item)
    const initial = createOpenCodeSessionState(openCodeNamespace(), [item])
    const dirty: OpenCodeSessionState = {
      ...initial,
      drafts: { [key]: false },
      dirty: { [key]: true },
    }
    const invalid = openCodeNamespace({
      ns: 'llm-pi-ai',
      revision: 18,
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': 'yes' } } } } },
    })
    const refreshed = applyOpenCodeSessionMutation(dirty, { ok: true, value: invalid }, [item], key)

    expect(refreshed).toBe(dirty)
    expect(refreshed.drafts[key]).toBe(false)
    expect(refreshed.dirty[key]).toBe(true)
    expect(refreshed.namespace?.revision).toBe(17)
  })

  it('reports missing namespace when SectionEditor receives an invalid OpenCode mutation response', async () => {
    const llm = openCodeLlmNamespace({ schema: realGatewaySchema })
    const plugin = openCodeNamespace({
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } },
    })
    const mutate = vi.fn<SettingsApi['mutate']>(async () => ({
      ok: true as const,
      value: openCodeNamespace({
        ns: 'llm-pi-ai',
        value: { opencodeSession: { providers: { provider: { models: { 'model-a': 'invalid' } } } } },
      }) as never,
    }))
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [llm, plugin] } }),
      mutate,
      compatibilityProfile: 'modern',
    })
    await settle()
    openFirstModel(view.container)
    const headerSwitch = view.container.querySelector(`[data-scope="opencode-session"] button[role="switch"][aria-label="${text('opencodeSessionHeaderTitle')}"]`) as HTMLButtonElement
    act(() => headerSwitch.click())
    await settle()

    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain(text('saveMissingNamespace'))
    expect(mutate).toHaveBeenCalledWith('dsh-thinking-effort', expect.any(Array), plugin.revision)
    view.unmount()
  })

  it('saves through SectionEditor with both namespaces and refreshes plugin state without changing llm state', async () => {
    const llm = openCodeLlmNamespace({
      schema: realGatewaySchema,
      user: { providers: { provider: { compat: { supportsDeveloperRole: false } } } },
    })
    const plugin = openCodeNamespace({
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } },
    })
    const savedPlugin = openCodeNamespace({
      revision: 18,
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': true } } } } },
    })
    const mutate = vi.fn<SettingsApi['mutate']>(async (ns, ops, revision) => {
      expect(ns).toBe('dsh-thinking-effort')
      expect(ops).toEqual([{
        op: 'set',
        path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
        value: true,
      }])
      expect(revision).toBe(plugin.revision)
      return { ok: true as const, value: savedPlugin }
    })
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [llm, plugin] } }),
      mutate,
      compatibilityProfile: 'modern',
    })
    await settle()

    expect(view.container.textContent).toContain(text('pageTitle'))
    openFirstModel(view.container)
    const beforeSupportsDeveloperRole = view.container.querySelector(
      `[data-scope="provider"] select[aria-label="${text('supportsDeveloperRole')}"]`,
    ) as HTMLSelectElement
    expect(beforeSupportsDeveloperRole).not.toBeNull()
    expect(beforeSupportsDeveloperRole.value).toBe('unsupported')
    const headerSwitch = view.container.querySelector(`[data-scope="opencode-session"] button[role="switch"][aria-label="${text('opencodeSessionHeaderTitle')}"]`) as HTMLButtonElement
    expect(headerSwitch).not.toBeNull()
    act(() => headerSwitch.click())
    await settle()

    expect(mutate).toHaveBeenCalledWith('dsh-thinking-effort', [{
      op: 'set',
      path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
      value: true,
    }], plugin.revision)
    expect(view.container.textContent).toContain(text('opencodeSessionSaved'))
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).toBeNull()
    const afterSupportsDeveloperRole = view.container.querySelector(
      `[data-scope="provider"] select[aria-label="${text('supportsDeveloperRole')}"]`,
    ) as HTMLSelectElement
    expect(afterSupportsDeveloperRole).not.toBeNull()
    expect(afterSupportsDeveloperRole.value).toBe(beforeSupportsDeveloperRole.value)
    expect(view.container.querySelector('[data-scope="provider"]')).not.toBeNull()
    view.unmount()
  })

  it('saves the OpenCode session toggle immediately without a separate save button', async () => {
    const llm = openCodeLlmNamespace({
      schema: realGatewaySchema,
      user: { providers: { provider: { compat: { supportsDeveloperRole: false } } } },
    })
    const plugin = openCodeNamespace({
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } },
    })
    const savedPlugin = openCodeNamespace({
      revision: 18,
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': true } } } } },
    })
    const mutate = vi.fn<SettingsApi['mutate']>(async (ns, ops, revision) => {
      expect(ns).toBe('dsh-thinking-effort')
      expect(ops).toEqual([{
        op: 'set',
        path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
        value: true,
      }])
      expect(revision).toBe(plugin.revision)
      return { ok: true as const, value: savedPlugin }
    })
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [llm, plugin] } }),
      mutate,
      compatibilityProfile: 'modern',
    })
    await settle()

    openFirstModel(view.container)
    const headerSwitch = view.container.querySelector(`[data-scope="opencode-session"] button[role="switch"][aria-label="${text('opencodeSessionHeaderTitle')}"]`) as HTMLButtonElement
    expect(headerSwitch).not.toBeNull()
    act(() => headerSwitch.click())
    await settle()

    expect(mutate).toHaveBeenCalledWith('dsh-thinking-effort', [{
      op: 'set',
      path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
      value: true,
    }], plugin.revision)
    expect(view.container.textContent).toContain(text('opencodeSessionSaved'))
    expect(view.container.querySelector(`[data-scope="opencode-session"] button[aria-label="${text('saveOpenCodeSessionAria')}"]`)).toBeNull()
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).toBeNull()
    view.unmount()
  })

  it('hides the OpenCode session Header switch when DSH already supplies it natively', async () => {
    const llm = openCodeLlmNamespace({ schema: realGatewaySchema })
    const plugin = openCodeNamespace({
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } },
    })
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [llm, plugin] } }),
      compatibilityProfile: 'modern',
      nativeOpenCodeSessionHeader: true,
    })
    await settle()

    openFirstModel(view.container)
    expect(view.container.querySelector('[data-scope="opencode-session"]')).toBeNull()
    expect(view.container.querySelector('[data-scope="opencode-format"]')).not.toBeNull()
    view.unmount()
  })

  it('writes the entry-id section a 0.1.7 host publishes instead of the legacy namespace', async () => {
    const llm = openCodeLlmNamespace()
    // The 0.1.7 entry-config model publishes one section per Loader entry and
    // no legacy namespace at all, so the switch has to resolve that section or
    // the whole OpenCode surface reads as unavailable.
    const entry = entryConfigNamespace({
      revision: 21,
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } },
    })
    const savedEntry = entryConfigNamespace({
      revision: 22,
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': true } } } } },
    })
    const mutate = vi.fn<SettingsApi['mutate']>(async (ns, ops, revision) => {
      expect(ns).toBe('thinking-effort')
      expect(ops).toEqual([{
        op: 'set',
        path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
        value: true,
      }])
      expect(revision).toBe(entry.revision)
      return { ok: true as const, value: savedEntry }
    })
    const view = renderEditor({
      namespaces: [entry],
      describe: async () => ({ ok: true, value: { namespaces: [llm, entry] } }),
      mutate,
      compatibilityProfile: 'modern',
    })
    await settle()

    openFirstModel(view.container)
    const headerSwitch = view.container.querySelector(`[data-scope="opencode-session"] button[role="switch"][aria-label="${text('opencodeSessionHeaderTitle')}"]`) as HTMLButtonElement
    expect(headerSwitch).not.toBeNull()
    act(() => headerSwitch.click())
    await settle()

    expect(mutate).toHaveBeenCalledTimes(1)
    expect(view.container.textContent).toContain(text('opencodeSessionSaved'))
    view.unmount()
  })

  it('renders the OpenCode transport setting only inside the model editor and toggles it immediately', () => {
    const item = modelItem()
    const onSave = vi.fn()
    const onOpenCodeSessionChange = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '', oneMillion: false, previousValue: '', touched: false }} inputDraft={{ text: true, image: false, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={text as Translation} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={onSave} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} openCodeSession={false} openCodeSessionAvailable onOpenCodeSessionChange={onOpenCodeSessionChange} />)
    })

    const modelScope = container
    const transport = modelScope.querySelector('[data-scope="opencode-session"]') as HTMLElement
    expect(transport).not.toBeNull()
    expect(container.querySelector('[data-scope="provider"]')).toBeNull()
    expect(transport.textContent).toContain(text('opencodeSessionHeaderTitle'))
    expect(transport.textContent).toContain(text('opencodeSessionHeaderDescription'))
    expect(transport.querySelector(`button[aria-label="${text('saveOpenCodeSessionAria')}"]`)).toBeNull()

    const headerSwitch = transport.querySelector('button[role="switch"]') as HTMLButtonElement
    expect(headerSwitch.getAttribute('aria-label')).toBe(text('opencodeSessionHeaderTitle'))
    act(() => headerSwitch.click())
    expect(onOpenCodeSessionChange).toHaveBeenCalledWith(true)
    expect(onSave).not.toHaveBeenCalled()
    act(() => root.unmount())
    container.remove()
  })

  it('hides unavailable transport settings and disables non-editable transport controls', () => {
    const item = modelItem()
    const render = (available: boolean, onChange?: (enabled: boolean) => void): { container: HTMLDivElement; root: Root } => {
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      act(() => {
        root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '', oneMillion: false, previousValue: '', touched: false }} inputDraft={{ text: true, image: false, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={text as Translation} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={vi.fn()} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} openCodeSession={false} openCodeSessionAvailable={available} onOpenCodeSessionChange={onChange} />)
      })
      return { container, root }
    }

    const unavailable = render(false)
    expect(unavailable.container.querySelector('[data-scope="opencode-session"]')).toBeNull()
    act(() => unavailable.root.unmount())
    unavailable.container.remove()

    const nonEditable = render(true)
    const headerSwitch = nonEditable.container.querySelector('[data-scope="opencode-session"] button[role="switch"]') as HTMLButtonElement
    expect(headerSwitch.disabled).toBe(true)
    act(() => nonEditable.root.unmount())
    nonEditable.container.remove()
  })

  it('hides the transport setting for conflicting model sources', () => {
    const item = { ...modelItem(), modelSourceConflict: true }
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '', oneMillion: false, previousValue: '', touched: false }} inputDraft={{ text: true, image: false, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={text as Translation} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={vi.fn()} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} openCodeSession={false} openCodeSessionAvailable onOpenCodeSessionChange={vi.fn()} />)
    })

    expect(container.querySelector('[data-scope="opencode-session"]')).toBeNull()
    expect(container.textContent).toContain(text('reasoningLevels'))
    act(() => root.unmount())
    container.remove()
  })

  it('isolates Header drafts by exact provider and model in the rendered editor', async () => {
    const plugin = openCodeNamespace({
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': true, 'model-b': false } } } } },
    })
    const view = renderEditor({ baseNamespace: openCodeLlmNamespace(), namespaces: [plugin] })
    await settle()
    act(() => providerButton(view.container).click())

    const modelButtons = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
    const modelAButton = modelButtons.find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-a'))
    const modelBButton = modelButtons.find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-b'))
    expect(modelAButton).toBeDefined()
    expect(modelBButton).toBeDefined()
    act(() => modelAButton!.click())
    const modelA = [...view.container.querySelectorAll('[data-scope="opencode-session"]')][0] as HTMLElement
    expect((modelA.querySelector('button[role="switch"]') as HTMLButtonElement).getAttribute('aria-checked')).toBe('true')

    act(() => modelBButton!.click())
    const modelControls = [...view.container.querySelectorAll('[data-scope="opencode-session"]')]
    expect(modelControls).toHaveLength(2)
    expect((modelControls[1]!.querySelector('button[role="switch"]') as HTMLButtonElement).getAttribute('aria-checked')).toBe('false')
    view.unmount()
  })

  it('saves the Header toggle immediately and keeps the value across collapsing', async () => {
    const plugin = openCodeNamespace({
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } },
    })
    const view = renderEditor({
      baseNamespace: openCodeLlmNamespace(),
      namespaces: [plugin],
      mutate: async (ns, ops, revision) => {
        expect(ns).toBe('dsh-thinking-effort')
        expect(ops).toEqual([{
          op: 'set',
          path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
          value: true,
        }])
        return { ok: true as const, value: openCodeNamespace({ revision: (revision as number) + 1, value: { opencodeSession: { providers: { provider: { models: { 'model-a': true } } } } } }) }
      },
    })
    await settle()
    openFirstModel(view.container)

    const transport = view.container.querySelector('[data-scope="opencode-session"]') as HTMLElement
    const headerSwitch = transport.querySelector('button[role="switch"]') as HTMLButtonElement
    act(() => headerSwitch.click())
    await settle()
    expect(headerSwitch.getAttribute('aria-checked')).toBe('true')
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).toBeNull()

    act(() => button(view.container, text('closeModelSettings')).click())
    expect(view.container.querySelector('[data-scope="opencode-session"]')).toBeNull()
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).toBeNull()

    act(() => modelSettingsButton(view.container).click())
    const reopenedTransport = view.container.querySelector('[data-scope="opencode-session"]') as HTMLElement
    const reopenedSwitch = reopenedTransport.querySelector('button[role="switch"]') as HTMLButtonElement
    expect(reopenedSwitch.getAttribute('aria-checked')).toBe('true')
    expect(reopenedTransport.querySelector(`button[aria-label="${text('saveOpenCodeSessionAria')}"]`)).toBeNull()
    view.unmount()
  })

  it('reports a failed toggle save and keeps the switch value', async () => {
    const plugin = openCodeNamespace({
      value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } },
    })
    const view = renderEditor({
      baseNamespace: openCodeLlmNamespace(),
      namespaces: [plugin],
      mutate: async () => ({ ok: false as const, error: { message: 'conflict' } }),
    })
    await settle()
    openFirstModel(view.container)

    const transport = view.container.querySelector('[data-scope="opencode-session"]') as HTMLElement
    const headerSwitch = transport.querySelector('button[role="switch"]') as HTMLButtonElement
    act(() => headerSwitch.click())
    await settle()

    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('conflict')
    expect(headerSwitch.getAttribute('aria-checked')).toBe('true')
    expect(transport.querySelector(`button[aria-label="${text('saveOpenCodeSessionAria')}"]`)).toBeNull()
    view.unmount()
  })

  it('provides OpenCode-specific copy for every supported locale without GPT or generic gateway wording', () => {
    const locales: readonly [string, Record<string, string>][] = [['en', en], ['zh', zh], ['ja', ja], ['ko', ko]]
    // Key presence is `scripts/check-locales.mjs`'s job; the wording constraints
    // below are what that check cannot see.
    for (const [locale, dictionary] of locales) {
      expect(dictionary.opencodeSessionHeaderDescription).toContain('x-opencode-session')
      expect(dictionary.opencodeSessionHeaderDescription.toLowerCase()).not.toContain('gpt')
      expect(dictionary.opencodeSessionHeaderDescription.toLowerCase()).not.toContain('gateway compatibility')
    }
  })
})

describe('SectionEditor user behavior', () => {
  it('renders provider gateway compatibility controls and emits only a view change', () => {
    const view = providerView({
      provider: 'provider',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'max_tokens' as const,
      supportsDeveloperRoleAvailable: true,
      maxTokensFieldAvailable: true,
      supportsDeveloperRoleSource: 'unknown' as const,
      maxTokensFieldSource: 'unknown' as const,
      source: 'unknown' as const,
    })
    const onChange = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<GatewayCompatControls view={view} onChange={onChange} availableCount={0} />)
    })

    expect(container.textContent).toContain('Gateway compatibility')
    expect(container.textContent).toContain('Auto')
    const selects = [...container.querySelectorAll('select')] as HTMLSelectElement[]
    expect(selects).toHaveLength(2)
    expect(selects[0]?.value).toBe('auto')
    expect(selects[1]?.value).toBe('max_tokens')
    act(() => setValue(selects[0]!, 'unsupported'))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ supportsDeveloperRole: 'unsupported' }))
    act(() => root.unmount())
    container.remove()
  })

  it('renders model compat controls with field sources and Auto inheritance', () => {
    const view = modelView({
      provider: 'provider',
      model: 'model-b',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'max_tokens' as const,
      supportsDeveloperRoleSource: 'provider' as const,
      maxTokensFieldSource: 'model' as const,
      supportsDeveloperRoleAvailable: true,
      maxTokensFieldAvailable: true,
    })
    const onChange = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<GatewayCompatControls scope="model" view={view} onChange={onChange} availableCount={0} />)
    })

    expect(container.textContent).toContain('model-b')
    expect(container.textContent).toContain(en.compatSourceProvider)
    expect(container.textContent).toContain(en.compatSourceModel)
    const selects = [...container.querySelectorAll('select')] as HTMLSelectElement[]
    expect(selects).toHaveLength(2)
    expect([...selects[0]!.options].map((option) => option.value)).toContain('auto')
    expect([...selects[1]!.options].map((option) => option.value)).toContain('auto')
    expect(container.textContent).toContain(en.gatewayCompatAuto)
    act(() => setValue(selects[0]!, 'unsupported'))
    expect(onChange).toHaveBeenLastCalledWith({ supportsDeveloperRole: 'unsupported' })
    act(() => setValue(selects[1]!, 'auto'))
    expect(onChange).toHaveBeenLastCalledWith({ maxTokensField: 'auto' })
    act(() => root.unmount())
    container.remove()
  })

  it('renders a distinct base source label instead of the protocol source label', () => {
    const view = modelView({
      provider: 'provider',
      model: 'model-b',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'auto' as const,
      supportsDeveloperRoleSource: 'base' as const,
      maxTokensFieldSource: 'unknown' as const,
      supportsDeveloperRoleAvailable: true,
      maxTokensFieldAvailable: true,
    })
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<GatewayCompatControls scope="model" view={view} onChange={vi.fn()} availableCount={0} />)
    })

    expect(container.textContent).toContain(en.compatSourceBase)
    expect(container.textContent).not.toContain(en.compatSourceProtocol)
    act(() => root.unmount())
    container.remove()
  })

  it('keeps the other model compat field editable when one field is unavailable', () => {
    const view = modelView({
      provider: 'provider',
      model: 'model-b',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'max_tokens' as const,
      supportsDeveloperRoleSource: 'unknown' as const,
      maxTokensFieldSource: 'model' as const,
      supportsDeveloperRoleAvailable: false,
      maxTokensFieldAvailable: true,
    })
    const onChange = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<GatewayCompatControls scope="model" view={view} onChange={onChange} availableCount={0} />)
    })

    const selects = [...container.querySelectorAll('select')] as HTMLSelectElement[]
    expect(selects).toHaveLength(1)
    expect(selects[0]?.getAttribute('aria-label')).toBe(en.maxTokensField)
    act(() => setValue(selects[0]!, 'max_completion_tokens'))
    expect(onChange).toHaveBeenCalledWith({ maxTokensField: 'max_completion_tokens' })
    act(() => root.unmount())
    container.remove()
  })

  it('renders model compatibility copy from every locale without key fallbacks', () => {
    const locales: readonly [string, Record<string, string>][] = [['en', en], ['zh', zh], ['ja', ja], ['ko', ko]]
    const keys = ['modelGatewayCompatTitle', 'compatSourceBase', 'compatSourceModel', 'compatSourceProvider', 'compatSourceCatalog', 'compatSourceProtocol', 'compatSourceUnknown', 'inheritProviderCompat', 'saveModelGatewayCompat', 'modelGatewayCompatSaved']
    const view = modelView({
      provider: 'provider',
      model: 'model-b',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'max_tokens' as const,
      supportsDeveloperRoleSource: 'base' as const,
      maxTokensFieldSource: 'unknown' as const,
      supportsDeveloperRoleAvailable: true,
      maxTokensFieldAvailable: true,
    })
    // Key parity lives in `scripts/check-locales.mjs`; these cases prove the
    // component renders from each dictionary rather than falling back to raw keys.
    for (const [locale, dictionary] of locales) {
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      act(() => {
        root.render(renderGatewayCompatControls({ scope: 'model', view, onChange: vi.fn(), availableCount: 0 }, { palette: iosPalette(), t: (key) => dictionary[key] ?? key }))
      })
      expect(container.textContent).toContain(dictionary.modelGatewayCompatTitle)
      expect(container.textContent).toContain(dictionary.compatSourceBase)
      expect(container.textContent).toContain(dictionary.inheritProviderCompat)
      expect(container.textContent).not.toContain('compatSourceBase')
      act(() => root.unmount())
      container.remove()
    }
  })

  it('renders the models[] save note from every locale in the model editor', () => {
    const locales: readonly [string, Record<string, string>][] = [['en', en], ['zh', zh], ['ja', ja], ['ko', ko]]
    const item: InventoryItem = { route: 'provider', model: 'model-a', name: 'Model A', levels: { off: null }, input: ['text'], raw: { id: 'model-a' }, index: 0, inOverrides: false }
    const compatView = modelView({
      provider: 'provider',
      model: 'model-a',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'auto' as const,
      supportsDeveloperRoleSource: 'provider' as const,
      maxTokensFieldSource: 'provider' as const,
      supportsDeveloperRoleAvailable: true,
      maxTokensFieldAvailable: true,
    })
    for (const [locale, dictionary] of locales) {
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      act(() => {
        root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '', oneMillion: false, previousValue: '', touched: false }} inputDraft={{ text: true, image: false, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={(key) => dictionary[key] ?? key} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={vi.fn()} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} compatView={compatView} onCompatChange={vi.fn()} onSaveCompat={vi.fn()} />)
      })
      expect(container.textContent, `${locale} missing models[] save note`).toContain(dictionary.modelsArrayCompatSaveNote)
      act(() => root.unmount())
      container.remove()
    }
  })

  it('renders model editor compat controls without changing base model controls', () => {
    const item: InventoryItem = {
      route: 'provider',
      model: 'model-b',
      name: 'Model B',
      levels: { off: null },
      contextWindow: 8192,
      input: ['text', 'image'],
      raw: { id: 'model-b' },
      index: 1,
      inOverrides: true,
    }
    const compatView = modelView({
      provider: 'provider',
      model: 'model-b',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'max_tokens' as const,
      supportsDeveloperRoleSource: 'provider' as const,
      maxTokensFieldSource: 'model' as const,
      supportsDeveloperRoleAvailable: true,
      maxTokensFieldAvailable: true,
    })
    const onCompatChange = vi.fn()
    const onSaveCompat = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '8192', oneMillion: false, previousValue: '8192', touched: false }} inputDraft={{ text: true, image: true, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={text as Translation} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={vi.fn()} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} compatView={compatView} onCompatChange={onCompatChange} onSaveCompat={onSaveCompat} />)
    })

    expect(container.textContent).toContain('model-b')
    expect(container.textContent).toContain(text('reasoningLevels'))
    expect(container.querySelector(`input[aria-label="${text('contextLength')}"]`)).not.toBeNull()
    expect(container.textContent).toContain(text('textInput'))
    const selects = [...container.querySelectorAll('select')] as HTMLSelectElement[]
    expect(selects).toHaveLength(2)
    act(() => setValue(selects[0]!, 'unsupported'))
    expect(onCompatChange).toHaveBeenCalledWith({ supportsDeveloperRole: 'unsupported' })
    act(() => root.unmount())
    container.remove()
  })

  it('renders saveable model compat controls for models[] entries', () => {
    const item: InventoryItem = {
      route: 'provider',
      model: 'model-a',
      name: 'Model A',
      levels: { off: null },
      contextWindow: 8192,
      input: ['text'],
      raw: { id: 'model-a' },
      index: 0,
      inOverrides: false,
    }
    const compatView = modelView({
      provider: 'provider',
      model: 'model-a',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'auto' as const,
      supportsDeveloperRoleSource: 'catalog' as const,
      maxTokensFieldSource: 'protocol' as const,
      supportsDeveloperRoleAvailable: true,
      maxTokensFieldAvailable: true,
    })
    const onCompatChange = vi.fn()
    const onSaveCompat = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '8192', oneMillion: false, previousValue: '8192', touched: false }} inputDraft={{ text: true, image: false, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={text as Translation} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={vi.fn()} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} compatView={compatView} onCompatChange={onCompatChange} onSaveCompat={onSaveCompat} />)
    })

    expect(container.querySelectorAll('select')).toHaveLength(2)
    expect(container.textContent).toContain(text('saveModelGatewayCompat'))
    expect(onSaveCompat).not.toHaveBeenCalled()
    expect(container.textContent).toContain(text('reasoningLevels'))
    expect(container.querySelector(`input[aria-label="${text('contextLength')}"]`)).not.toBeNull()
    act(() => root.unmount())
    container.remove()
  })

  it('hides models[] compat controls when the source is not editable', () => {
    const item: InventoryItem = { route: 'provider', model: 'legacy-model', name: 'Legacy Model', levels: { off: null }, input: ['text'], raw: { id: 'legacy-model' }, index: 0, inOverrides: false }
    const compatView = modelView({
      provider: 'provider',
      model: 'legacy-model',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'auto' as const,
      supportsDeveloperRoleSource: 'unknown' as const,
      maxTokensFieldSource: 'unknown' as const,
      supportsDeveloperRoleAvailable: false,
      maxTokensFieldAvailable: false,
    })
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '', oneMillion: false, previousValue: '', touched: false }} inputDraft={{ text: true, image: false, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={text as Translation} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={vi.fn()} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} compatView={compatView} onCompatChange={vi.fn()} onSaveCompat={vi.fn()} compatDirty={{}} />)
    })
    expect(container.querySelector('[data-scope="model"]')).toBeNull()
    expect(container.textContent).not.toContain(text('saveModelGatewayCompat'))
    expect(container.querySelector(`input[aria-label="${text('contextLength')}"]`)).not.toBeNull()
    act(() => root.unmount())
    container.remove()
  })

  it('hides model compat save controls when all model fields are unavailable', () => {
    const item: InventoryItem = {
      route: 'provider',
      model: 'legacy-model',
      name: 'Legacy Model',
      levels: { off: null },
      input: ['text'],
      raw: { id: 'legacy-model' },
      index: -1,
      inOverrides: true,
    }
    const compatView = modelView({
      provider: 'provider',
      model: 'legacy-model',
      supportsDeveloperRole: 'auto' as const,
      maxTokensField: 'auto' as const,
      supportsDeveloperRoleSource: 'unknown' as const,
      maxTokensFieldSource: 'unknown' as const,
      supportsDeveloperRoleAvailable: false,
      maxTokensFieldAvailable: false,
    })
    const onSaveCompat = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(<ModelEditor item={item} draft={{ off: { on: true, wire: '' } }} contextDraft={{ value: '', oneMillion: false, previousValue: '', touched: false }} inputDraft={{ text: true, image: false, touched: false }} dirty={false} busy={false} palette={iosPalette()} t={text as Translation} onLevelChange={vi.fn()} onContextChange={vi.fn()} onOneMillionChange={vi.fn()} onInputChange={vi.fn()} onSave={vi.fn()} onRestoreReasoning={vi.fn()} onRestoreCapability={vi.fn()} compatView={compatView} onSaveCompat={onSaveCompat} compatDirty={{}} />)
    })

    expect(container.querySelector('[data-scope="model"]')).toBeNull()
    expect(container.textContent).not.toContain(text('saveModelGatewayCompat'))
    expect(onSaveCompat).not.toHaveBeenCalled()
    expect(container.textContent).toContain(text('reasoningLevels'))
    act(() => root.unmount())
    container.remove()
  })

  it('hides unavailable provider fields without hiding the settings page', async () => {
    const view = renderEditor({
      describe: async () => ({
        ok: true,
        value: {
          namespaces: [namespace({
            value: { providers: { provider: { models: [{ id: 'model-a' }] } } },
            schema: {},
          })],
        },
      }),
    })
    await settle()
    expect(view.container.textContent).toContain(text('pageTitle'))
    expect(view.container.textContent).not.toContain(text('supportsDeveloperRole'))
    expect(view.container.textContent).not.toContain(text('maxTokensField'))
    view.unmount()
  })

  it('hides the provider gateway-compat panel while the provider is collapsed and restores dirty edits on re-expand', async () => {
    const providerNamespace = namespace({
      value: { providers: { provider: { models: [{ id: 'model-a' }] } } },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [providerNamespace] } }),
    })
    await settle()

    expect(view.container.querySelector('[data-scope="provider"]')).toBeNull()
    act(() => providerButton(view.container).click())
    const providerControls = view.container.querySelector('[data-scope="provider"]') as HTMLElement
    expect(providerControls).not.toBeNull()
    const supports = providerControls.querySelector(`select[aria-label="${text('supportsDeveloperRole')}"]`) as HTMLSelectElement
    expect(supports).not.toBeNull()
    act(() => setValue(supports, 'unsupported'))
    expect(button(providerControls.parentElement!, text('saveGatewayCompat'))).toBeDefined()

    act(() => button(view.container, text('collapseProvider')).click())
    expect(view.container.querySelector('[data-scope="provider"]')).toBeNull()
    expect(view.container.querySelector(`button[aria-label="${text('saveGatewayCompat')}"]`)).toBeNull()

    act(() => providerButton(view.container).click())
    const restored = view.container.querySelector('[data-scope="provider"]') as HTMLElement
    expect(restored).not.toBeNull()
    expect((restored.querySelector(`select[aria-label="${text('supportsDeveloperRole')}"]`) as HTMLSelectElement).value).toBe('unsupported')
    expect(button(restored.parentElement!, text('saveGatewayCompat'))).toBeDefined()
    view.unmount()
  })

  it('projects provider compat sources and saves field-level operations', async () => {
    const provider = {
      models: [{ id: 'model-a' }],
      compat: { supportsDeveloperRole: true, maxTokensField: 'max_completion_tokens' },
    }
    const projected = providerGatewayCompatViewFrom({
      value: { providers: { provider } },
      user: { providers: { provider: { compat: { supportsDeveloperRole: false } } } },
      base: { providers: { provider: { compat: { maxTokensField: 'max_tokens' } } } },
      schema: realGatewaySchema,
    }, 'provider', 'modern')
    expect(projected).toMatchObject({ supportsDeveloperRole: 'unsupported', maxTokensField: 'auto', source: 'user' })

    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [namespace({
        value: { providers: { provider } },
        user: { providers: { provider: { compat: { supportsDeveloperRole: false } } } },
        base: { providers: { provider: { compat: { maxTokensField: 'max_tokens' } } } },
        schema: realGatewaySchema,
      })] } }),
    })
    await settle()
    act(() => providerButton(view.container).click())
    expect(view.container.textContent).toContain(text('gatewayCompatTitle'))
    // The subagent card now owns two selects of its own, so the compat selects
    // are addressed by exclusion rather than by a fixed offset: an offset would
    // silently point at a different control every time a card gains one.
    const compatSelects = [...view.container.querySelectorAll('select')]
      .filter((element) => element.closest('[data-scope="subagent-model"]') === null)
    const selects = compatSelects.slice(2) as HTMLSelectElement[]
    expect(selects[0]?.value).toBe('unsupported')
    act(() => setValue(selects[1]!, 'max_completion_tokens'))
    act(() => button(view.container, text('saveGatewayCompat')).click())
    await settle()
    expect(view.mutate).toHaveBeenCalledWith('llm-pi-ai', [
      { op: 'set', path: ['providers', 'provider', 'compat', 'maxTokensField'], value: 'max_completion_tokens' },
    ], 2)
    view.unmount()
  })

  it('saves both provider compatibility fields in one mutation', async () => {
    const providerNamespace = namespace({
      value: { providers: { provider: { models: [{ id: 'model-a' }] } } },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [providerNamespace] } }),
      mutate: async (_ns, _ops, _revision) => ({ ok: true as const, value: providerNamespace }),
    })
    await settle()
    act(() => providerButton(view.container).click())

    const providerControls = [...view.container.querySelectorAll('[data-scope="provider"]')]
    expect(providerControls).toHaveLength(1)
    const selects = [...providerControls[0]!.querySelectorAll('select')] as HTMLSelectElement[]
    act(() => setValue(selects[0]!, 'unsupported'))
    act(() => setValue(selects[1]!, 'max_tokens'))
    act(() => button(providerControls[0]!.parentElement!, text('saveGatewayCompat')).click())
    await settle()

    expect(view.mutate).toHaveBeenCalledWith('llm-pi-ai', [
      { op: 'set', path: ['providers', 'provider', 'compat', 'supportsDeveloperRole'], value: false },
      { op: 'set', path: ['providers', 'provider', 'compat', 'maxTokensField'], value: 'max_tokens' },
    ], 2)
    view.unmount()
  })

  it('saves a new scalar field and leaves already-changed fields pending', async () => {
    const providerNamespace = namespace({
      value: { providers: { provider: { models: [{ id: 'model-a' }] } } },
      schema: realGatewaySchema,
    })
    let capturedOps: readonly SettingsOp[] | undefined
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [providerNamespace] } }),
      mutate: async (_ns, ops) => {
        capturedOps = ops
        return { ok: true as const, value: providerNamespace }
      },
    })
    await settle()
    act(() => providerButton(view.container).click())

    const providerControls = view.container.querySelector('[data-scope="provider"]') as HTMLElement
    expect(providerControls).not.toBeNull()
    act(() => button(providerControls, text('gatewayMoreFields', { count: 13 })).click())
    const supportsStore = providerControls.querySelector(`select[aria-label="${text('supportsStore')}"]`) as HTMLSelectElement
    const thinkingFormat = providerControls.querySelector(`select[aria-label="${text('thinkingFormat')}"]`) as HTMLSelectElement
    expect(supportsStore).not.toBeNull()
    expect(thinkingFormat).not.toBeNull()
    act(() => setValue(supportsStore, 'unsupported'))
    act(() => setValue(thinkingFormat, 'deepseek'))
    act(() => button(providerControls.parentElement!, text('saveGatewayCompat')).click())
    await settle()

    expect(capturedOps).toEqual([
      { op: 'set', path: ['providers', 'provider', 'compat', 'thinkingFormat'], value: 'deepseek' },
      { op: 'set', path: ['providers', 'provider', 'compat', 'supportsStore'], value: false },
    ])
    expect(view.mutate).toHaveBeenCalledTimes(1)
    view.unmount()
  })

  it('retains another provider draft when the first provider save succeeds', async () => {
    const providers = {
      providerA: { models: [{ id: 'model-a' }] },
      providerB: { models: [{ id: 'model-b' }] },
    }
    const initial = namespace({ value: { providers }, schema: realGatewaySchema })
    const saved = namespace({
      revision: 3,
      value: { providers },
      user: { providers: { providerA: { compat: { maxTokensField: 'max_tokens' } } } },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [initial] } }),
      mutate: async (_ns, ops) => {
        expect(ops).toEqual([{ op: 'set', path: ['providers', 'providerA', 'compat', 'maxTokensField'], value: 'max_tokens' }])
        return { ok: true as const, value: saved }
      },
    })
    await settle()
    for (const expand of [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('expandProvider')}"]`)]) act(() => expand.click())

    const providerControls = [...view.container.querySelectorAll('[data-scope="provider"]')]
    expect(providerControls).toHaveLength(2)
    const providerASelects = [...providerControls[0]!.querySelectorAll('select')] as HTMLSelectElement[]
    const providerBSelects = [...providerControls[1]!.querySelectorAll('select')] as HTMLSelectElement[]
    act(() => setValue(providerBSelects[1]!, 'max_completion_tokens'))
    act(() => setValue(providerASelects[1]!, 'max_tokens'))
    act(() => button(providerControls[0]!.parentElement!, text('saveGatewayCompat')).click())
    await settle()

    const refreshed = [...view.container.querySelectorAll('[data-scope="provider"]')]
    expect((refreshed[1]!.querySelectorAll('select')[1] as HTMLSelectElement).value).toBe('max_completion_tokens')
    expect(button(refreshed[1]!.parentElement!, text('saveGatewayCompat'))).toBeDefined()
    view.unmount()
  })

  it('refreshes provider defaults without replacing dirty model compat drafts', async () => {
    const initial = namespace({
      value: {
        providers: {
          provider: {
            modelOverrides: {
              'model-a': { id: 'model-a', input: ['text'] },
              'model-b': { id: 'model-b', input: ['text'] },
            },
          },
        },
      },
      user: { providers: { provider: { compat: { supportsDeveloperRole: false } } } },
      base: { providers: { provider: { compat: { maxTokensField: 'max_completion_tokens' } } } },
      schema: realGatewaySchema,
    })
    const refreshed = namespace({
      revision: 8,
      value: initial.value,
      user: { providers: { provider: { compat: { supportsDeveloperRole: false, maxTokensField: 'max_tokens' } } } },
      base: initial.base,
      schema: realGatewaySchema,
    })
    const initialModelA = inventoryFrom(initial).find((item) => item.model === 'model-a')
    const refreshedModelB = inventoryFrom(refreshed).find((item) => item.model === 'model-b')
    expect(initialModelA).toBeDefined()
    expect(refreshedModelB).toBeDefined()
    expect(modelGatewayCompatViewFrom(initial, initialModelA!, 'modern')).toMatchObject({
      maxTokensField: 'auto',
      maxTokensFieldResolved: 'max_completion_tokens',
      maxTokensFieldSource: 'base',
    })

    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [initial] } }),
      mutate: async (_ns, ops, revision) => {
        expect(revision).toBe(2)
        expect(ops).toEqual([{ op: 'set', path: ['providers', 'provider', 'compat', 'maxTokensField'], value: 'max_tokens' }])
        expect(ops.some((op) => op.path.includes('modelOverrides'))).toBe(false)
        return { ok: true as const, value: refreshed }
      },
    })
    await settle()
    act(() => providerButton(view.container).click())
    const modelButtons = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
    const modelAButton = modelButtons.find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-a'))
    expect(modelAButton).toBeDefined()
    act(() => modelAButton!.click())
    const dirtyModel = view.container.querySelector('[data-scope="model"]')
    expect(dirtyModel?.textContent).toContain(text('compatSourceBase'))
    const modelAMaxTokens = dirtyModel?.querySelector(`select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement
    act(() => setValue(modelAMaxTokens, 'max_completion_tokens'))

    const providerMaxTokens = view.container.querySelector(`[data-scope="provider"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement
    act(() => setValue(providerMaxTokens, 'max_tokens'))
    act(() => button(view.container, text('saveGatewayCompat')).click())
    await settle()

    expect((view.container.querySelector(`[data-scope="provider"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement).value).toBe('max_tokens')
    const refreshedDirtyModel = view.container.querySelector('[data-scope="model"]')
    expect((refreshedDirtyModel?.querySelector(`select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement).value).toBe('max_completion_tokens')
    expect(refreshedDirtyModel?.textContent).toContain(text('compatSourceProvider'))
    expect(refreshedDirtyModel?.textContent).not.toContain(text('compatSourceBase'))

    expect(modelGatewayCompatViewFrom(refreshed, refreshedModelB!, 'modern')).toMatchObject({
      maxTokensField: 'auto',
      maxTokensFieldResolved: 'max_tokens',
      maxTokensFieldSource: 'provider',
    })
    const modelBButton = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
      .find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-b'))
    expect(modelBButton).toBeDefined()
    act(() => modelBButton!.click())
    const cleanModel = view.container.querySelectorAll('[data-scope="model"]')[1]
    expect((cleanModel?.querySelector(`select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement).value).toBe('auto')
    expect(cleanModel?.textContent).toContain(text('compatSourceProvider'))
    expect(cleanModel?.textContent).not.toContain(text('compatSourceBase'))
    view.unmount()
  })

  it('renders provider controls from the runtime takeover projection', async () => {
    const takeoverResolution: TakeoverRuntimeResolution = {
      providers: ['provider'],
      compat: [resolveGatewayCompat({
        provider: 'provider',
        model: 'model-a',
        modelCompat: { thinkingFormat: 'qwen', supportsReasoningEffort: true },
        providerCompat: { supportsDeveloperRole: false, maxTokensField: 'max_completion_tokens' },
      })],
    }
    const view = renderEditor({
      compatibilityProfile: 'modern',
      takeoverResolution,
      describe: async () => ({ ok: true, value: { namespaces: [namespace({
        value: { providers: { provider: { models: [{ id: 'model-a' }] } } },
        schema: realGatewaySchema,
      })] } }),
    })
    await settle()
    act(() => providerButton(view.container).click())

    // The subagent card now owns two selects of its own, so the compat selects
    // are addressed by exclusion rather than by a fixed offset: an offset would
    // silently point at a different control every time a card gains one.
    const compatSelects = [...view.container.querySelectorAll('select')]
      .filter((element) => element.closest('[data-scope="subagent-model"]') === null)
    const selects = compatSelects.slice(2) as HTMLSelectElement[]
    expect(selects[0]?.value).toBe('auto')
    expect(selects[1]?.value).toBe('auto')
    view.unmount()
  })

  it('saves model override compat changes and clears them back to provider inheritance', async () => {
    const modelNamespace = namespace({
      value: {
        providers: {
          provider: {
            modelOverrides: {
              'model-a': { id: 'model-a', name: 'Model A', input: ['text'] },
              'model-b': { id: 'model-b', name: 'Model B', input: ['text'] },
            },
          },
        },
      },
      user: {
        providers: {
          provider: {
            compat: { supportsDeveloperRole: false },
            modelOverrides: {
              'model-b': { compat: { maxTokensField: 'max_completion_tokens' } },
            },
          },
        },
      },
      schema: realGatewaySchema,
    })
    const savedNamespace = namespace({
      revision: 7,
      value: modelNamespace.value,
      user: {
        providers: {
          provider: {
            compat: { supportsDeveloperRole: false },
            modelOverrides: {
              'model-b': { compat: { maxTokensField: 'max_tokens' } },
            },
          },
        },
      },
      schema: realGatewaySchema,
    })
    let mutationCount = 0
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [modelNamespace] } }),
      mutate: async () => ({ ok: true as const, value: mutationCount++ === 0 ? savedNamespace : modelNamespace }),
    })
    await settle()

    act(() => providerButton(view.container).click())
    const modelBButton = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
      .find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-b'))
    expect(modelBButton).toBeDefined()
    act(() => modelBButton!.click())

    const maxTokens = view.container.querySelector(`[data-scope="model"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement
    expect(maxTokens).not.toBeNull()
    expect(maxTokens.value).toBe('max_completion_tokens')
    act(() => setValue(maxTokens, 'max_tokens'))
    act(() => button(view.container, text('saveModelGatewayCompat')).click())
    await settle()

    expect(view.mutate).toHaveBeenNthCalledWith(1, 'llm-pi-ai', [{
      op: 'set',
      path: ['providers', 'provider', 'modelOverrides', 'model-b', 'compat', 'maxTokensField'],
      value: 'max_tokens',
    }], 2)

    const refreshedMaxTokens = view.container.querySelector(`[data-scope="model"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement
    act(() => setValue(refreshedMaxTokens, 'auto'))
    act(() => button(view.container, text('saveModelGatewayCompat')).click())
    await settle()

    expect(view.mutate).toHaveBeenNthCalledWith(2, 'llm-pi-ai', [{
      op: 'unset',
      path: ['providers', 'provider', 'modelOverrides', 'model-b', 'compat', 'maxTokensField'],
    }], 7)
    view.unmount()
  })

  it('keeps the model compat draft after a stale revision conflict', async () => {
    const modelNamespace = namespace({
      value: { providers: { provider: { modelOverrides: { 'model-b': { id: 'model-b', input: ['text'] } } } } },
      user: { providers: { provider: { modelOverrides: { 'model-b': { compat: { maxTokensField: 'max_completion_tokens' } } } } } },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [modelNamespace] } }),
      mutate: async () => ({ ok: false, error: { message: 'stale revision' } }),
    })
    await settle()
    act(() => providerButton(view.container).click())
    const modelBButton = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
      .find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-b'))
    expect(modelBButton).toBeDefined()
    act(() => modelBButton!.click())
    const maxTokens = view.container.querySelector(`[data-scope="model"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement
    act(() => setValue(maxTokens, 'max_tokens'))
    act(() => button(view.container, text('saveModelGatewayCompat')).click())
    await settle()

    expect(view.mutate).toHaveBeenCalledWith('llm-pi-ai', [{
      op: 'set',
      path: ['providers', 'provider', 'modelOverrides', 'model-b', 'compat', 'maxTokensField'],
      value: 'max_tokens',
    }], 2)
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('stale revision')
    expect((view.container.querySelector(`[data-scope="model"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement).value).toBe('max_tokens')
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).not.toBeNull()
    view.unmount()
  })

  it('does not drop a model another writer added while the panel was open', async () => {
    // The Host's own default-levels fill adds a model between this panel's read
    // and its Save. The retry must rebuild the models array from the fresh
    // inventory; replaying the stale one would succeed while deleting model-c.
    const modelsOf = (revision: number, extra: readonly Record<string, unknown>[] = []): SettingsNamespace => namespace({
      revision,
      value: { providers: { provider: { models: [
        { id: 'model-a', name: 'Model A', reasoningEfforts: { off: null, high: 'high' }, input: ['text'], contextWindow: 8192 },
        ...extra,
      ] } } },
    })
    let host = modelsOf(2)
    const container = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [host] } }),
      mutate: async (_ns, ops, revision) => {
        if (revision !== host.revision) {
          return { ok: false as const, error: { message: `settings namespace "llm-pi-ai" changed since it was read (expected revision ${revision}, now ${host.revision})` } }
        }
        const models = (ops[0] as { value: readonly Record<string, unknown>[] }).value
        host = modelsOf(host.revision + 1, models.slice(1))
        return { ok: true as const, value: host }
      },
    })
    await settle()
    openFirstModel(container.container)
    act(() => button(container.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    // Concurrent write: a new model appears.
    host = modelsOf(3, [{ id: 'model-c', name: 'Model C', reasoningEfforts: { off: null, high: 'high' }, input: ['text'], contextWindow: 128000 }])

    act(() => button(container.container, text('saveModelChanges')).click())
    await settle()

    const ids = ((host.value as { providers: { provider: { models: readonly { id: string }[] } } }).providers.provider.models).map((model) => model.id)
    expect(ids).toContain('model-c')
    expect(container.container.querySelector('[role="alert"]')).toBeNull()
    container.unmount()
  })

  it('does not revert a concurrent edit to a sibling model', async () => {
    const modelsOf = (levelsB: Record<string, unknown>, revision: number): SettingsNamespace => namespace({
      revision,
      value: { providers: { provider: { models: [
        { id: 'model-a', name: 'Model A', reasoningEfforts: { off: null, high: 'high' }, input: ['text'], contextWindow: 8192 },
        { id: 'model-b', name: 'Model B', reasoningEfforts: levelsB, input: ['text'], contextWindow: 4096 },
      ] } } },
    })
    let host = modelsOf({ off: null, high: 'high' }, 2)
    const container = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [host] } }),
      mutate: async (_ns, ops, revision) => {
        if (revision !== host.revision) {
          return { ok: false as const, error: { message: `settings namespace "llm-pi-ai" changed since it was read (expected revision ${revision}, now ${host.revision})` } }
        }
        const models = (ops[0] as { value: readonly Record<string, unknown>[] }).value
        host = namespace({ revision: host.revision + 1, value: { providers: { provider: { models: models as unknown[] } } } })
        return { ok: true as const, value: host }
      },
    })
    await settle()
    act(() => button(container.container, text('expandProvider')).click())
    const openButtons = [...container.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
    act(() => openButtons[0]!.click())
    act(() => button(container.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    // Concurrent write: model-b gains `max`.
    host = modelsOf({ off: null, high: 'high', max: 'max' }, 3)

    act(() => button(container.container, text('saveModelChanges')).click())
    await settle()

    const committed = (host.value as { providers: { provider: { models: readonly { id: string; reasoningEfforts: unknown }[] } } }).providers.provider.models
    expect(committed.find((model) => model.id === 'model-b')?.reasoningEfforts).toEqual({ off: null, high: 'high', max: 'max' })
    container.unmount()
  })

  it('reports the conflict rather than writing when the retry cannot rebuild any ops', async () => {
    // The only model this write targets is gone by the time the retry reads the
    // section, so there is nothing to rebuild: report instead of claiming a save.
    let host = namespace({ revision: 2, value: { providers: { provider: { models: [
      { id: 'model-a', name: 'Model A', reasoningEfforts: { off: null, high: 'high' }, input: ['text'], contextWindow: 8192 },
    ] } } } })
    const sent: number[] = []
    const container = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [host] } }),
      mutate: async (_ns, _ops, revision) => {
        sent.push(revision as number)
        if (sent.length === 1) {
          // Move the section AND delete the model, then refuse as stale.
          host = namespace({ revision: 3, value: { providers: { provider: { models: [] } } } })
          return { ok: false as const, error: { message: 'settings namespace "llm-pi-ai" changed since it was read (expected revision 2, now 3)' } }
        }
        return { ok: true as const, value: host }
      },
    })
    await settle()
    openFirstModel(container.container)
    act(() => button(container.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    act(() => button(container.container, text('saveModelChanges')).click())
    await settle()

    // Only the first attempt ran; the retry had no ops and reported instead.
    expect(sent).toEqual([2])
    expect(container.container.querySelector('[role="alert"]')?.textContent).toContain('changed since it was read')
    container.unmount()
  })

  it('re-reads the revision and retries once after a stale-revision conflict', async () => {
    // The panel read revision 2 at mount; an unrelated writer moved the section
    // to 3 before Save. Without the retry every later save is fenced forever.
    let hostRevision = 2
    const sent: number[] = []
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [namespace({ revision: hostRevision })] } }),
      mutate: async (_ns, _ops, revision) => {
        sent.push(revision as number)
        if (revision !== hostRevision) {
          return { ok: false as const, error: { message: `settings namespace "llm-pi-ai" changed since it was read (expected revision ${revision}, now ${hostRevision})` } }
        }
        hostRevision += 1
        return { ok: true as const, value: namespace({ revision: hostRevision }) }
      },
    })
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    hostRevision = 3

    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()

    expect(sent).toEqual([2, 3])
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    expect(view.container.textContent).toContain(text('modelSettingsSaved'))
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).toBeNull()
    view.unmount()
  })

  it('reports a second conflict instead of retrying forever', async () => {
    const sent: number[] = []
    // Mount reads 2. The first refused write also moves the host to 9, so the
    // retry is fenced too and must be reported rather than retried again.
    let hostRevision = 2
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [namespace({ revision: hostRevision })] } }),
      mutate: async (_ns, _ops, revision) => {
        sent.push(revision as number)
        hostRevision = 9
        return { ok: false as const, error: { message: `settings namespace "llm-pi-ai" changed since it was read (expected revision ${revision}, now 9)` } }
      },
    })
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()

    // Exactly one retry: the first write, then one against the freshly read revision.
    expect(sent).toEqual([2, 9])
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('changed since it was read')
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).not.toBeNull()
    view.unmount()
  })

  it('does not retry when the re-read revision did not move', async () => {
    const sent: number[] = []
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [namespace({ revision: 2 })] } }),
      mutate: async (_ns, _ops, revision) => {
        sent.push(revision as number)
        return { ok: false as const, error: { message: 'settings namespace "llm-pi-ai" changed since it was read (expected revision 2, now 2)' } }
      },
    })
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()

    expect(sent).toEqual([2])
    expect(view.container.querySelector('[role="alert"]')).not.toBeNull()
    view.unmount()
  })

  it('retries a conflict thrown by the legacy settings transport', async () => {
    let hostRevision = 2
    const sent: number[] = []
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [namespace({ revision: hostRevision })] } }),
      mutate: (async (_ns: string, _ops: readonly SettingsOp[], revision: number) => {
        sent.push(revision)
        if (revision !== hostRevision) {
          const error = new Error(`settings namespace "llm-pi-ai" changed since it was read (expected revision ${revision}, now ${hostRevision})`)
          Object.assign(error, { code: 'SETTINGS_CONFLICT' })
          throw error
        }
        hostRevision += 1
        return { ok: true as const, value: namespace({ revision: hostRevision }) }
      }) as SettingsApi['mutate'],
    })
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    hostRevision = 5

    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()

    expect(sent).toEqual([2, 5])
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    view.unmount()
  })

  it('saves a new model override scalar field via the model group expansion', async () => {
    const modelNamespace = namespace({
      value: {
        providers: {
          provider: {
            modelOverrides: {
              'model-a': { id: 'model-a', name: 'Model A', input: ['text'] },
            },
          },
        },
      },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [modelNamespace] } }),
      mutate: async (_ns, _ops, _revision) => ({ ok: true as const, value: modelNamespace }),
    })
    await settle()

    act(() => providerButton(view.container).click())
    const modelAButton = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
      .find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-a'))
    expect(modelAButton).toBeDefined()
    act(() => modelAButton!.click())

    const modelControls = view.container.querySelector('[data-scope="model"]') as HTMLElement
    expect(modelControls).not.toBeNull()
    expect(modelControls.querySelector(`select[aria-label="${text('supportsStore')}"]`)).toBeNull()
    act(() => button(modelControls, text('gatewayMoreFields', { count: 13 })).click())
    const supportsStore = modelControls.querySelector(`select[aria-label="${text('supportsStore')}"]`) as HTMLSelectElement
    const thinkingFormat = modelControls.querySelector(`select[aria-label="${text('thinkingFormat')}"]`) as HTMLSelectElement
    expect(supportsStore).not.toBeNull()
    expect(thinkingFormat).not.toBeNull()
    act(() => setValue(supportsStore, 'unsupported'))
    act(() => setValue(thinkingFormat, 'deepseek'))
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).not.toBeNull()
    act(() => button(view.container, text('saveModelGatewayCompat')).click())
    await settle()

    expect(view.mutate).toHaveBeenCalledWith('llm-pi-ai', [
      { op: 'set', path: ['providers', 'provider', 'modelOverrides', 'model-a', 'compat', 'thinkingFormat'], value: 'deepseek' },
      { op: 'set', path: ['providers', 'provider', 'modelOverrides', 'model-a', 'compat', 'supportsStore'], value: false },
    ], 2)
    view.unmount()
  })

  it('fails closed for conflicting model sources while keeping provider and baseline editors', async () => {
    const conflict = namespace({
      value: {
        providers: {
          provider: {
            compat: { supportsDeveloperRole: false, maxTokensField: 'max_tokens' },
            models: [{ id: 'model-a', name: 'Model A', reasoningEfforts: { off: null }, input: ['text'] }],
            modelOverrides: { 'override-model': { id: 'override-model', name: 'Override Model', reasoningEfforts: { off: null }, input: ['text'], compat: { maxTokensField: 'max_completion_tokens' } } },
          },
        },
      },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [conflict] } }),
    })
    await settle()

    act(() => providerButton(view.container).click())
    expect(view.container.querySelector('[data-scope="provider"]')).not.toBeNull()
    const overrideModelButton = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
      .find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('override-model'))
    expect(overrideModelButton).toBeDefined()
    act(() => overrideModelButton!.click())
    expect(view.container.querySelector('[data-scope="model"]')).toBeNull()
    expect(view.container.querySelector(`input[aria-label="${text('contextLength')}"]`)).not.toBeNull()
    expect(view.container.textContent).toContain(text('reasoningLevels'))
    expect(view.container.textContent).not.toContain(text('saveModelGatewayCompat'))
    view.unmount()
  })

  it('hides dirty model compat drafts after a conflict refresh while retaining baseline controls', async () => {
    const initial = namespace({
      value: {
        providers: {
          provider: {
            compat: { supportsDeveloperRole: false },
            models: [{ id: 'model-a', name: 'Model A', input: ['text'] }],
          },
        },
      },
      user: {
        providers: {
          provider: {
            models: [{ id: 'model-a', name: 'Model A', input: ['text'], compat: { maxTokensField: 'max_tokens' } }],
          },
        },
      },
      schema: realGatewaySchema,
    })
    const conflict = namespace({
      revision: 3,
      value: {
        providers: {
          provider: {
            compat: { supportsDeveloperRole: false },
            models: [{ id: 'model-a', name: 'Model A', input: ['text'] }],
            modelOverrides: { 'model-a': { id: 'model-a', input: ['text'] } },
          },
        },
      },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [initial] } }),
      mutate: async (_ns, ops) => {
        expect(ops).toEqual([{ op: 'set', path: ['providers', 'provider', 'compat', 'supportsDeveloperRole'], value: true }])
        return { ok: true as const, value: conflict }
      },
    })
    await settle()
    act(() => providerButton(view.container).click())
    act(() => modelSettingsButton(view.container).click())
    const modelMaxTokens = view.container.querySelector(`[data-scope="model"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement
    act(() => setValue(modelMaxTokens, 'max_completion_tokens'))
    expect(modelMaxTokens.value).toBe('max_completion_tokens')
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).not.toBeNull()
    expect(view.container.querySelector('[data-scope="model"]')).not.toBeNull()
    const providerSupports = view.container.querySelector(`[data-scope="provider"] select[aria-label="${text('supportsDeveloperRole')}"]`) as HTMLSelectElement
    act(() => setValue(providerSupports, 'supported'))
    act(() => button(view.container, text('saveGatewayCompat')).click())
    await settle()

    expect(view.mutate).toHaveBeenCalledTimes(1)
    expect(view.container.querySelector('[data-scope="model"]')).toBeNull()
    expect(view.container.textContent).not.toContain(text('saveModelGatewayCompat'))
    expect(view.container.querySelector(`input[aria-label="${text('contextLength')}"]`)).not.toBeNull()
    view.unmount()
  })

  it('offers saveable model compat controls for models array entries', async () => {
    const modelNamespace = namespace({
      value: {
        providers: {
          provider: {
            models: [{ id: 'model-a', name: 'Model A', compat: { maxTokensField: 'max_completion_tokens' } }],
          },
        },
      },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [modelNamespace] } }),
      mutate: async () => ({ ok: true, value: modelNamespace }),
    })
    await settle()

    act(() => providerButton(view.container).click())
    act(() => modelSettingsButton(view.container).click())
    expect(view.container.querySelector('[data-scope="model"]')).not.toBeNull()
    expect(view.container.textContent).toContain(text('saveModelGatewayCompat'))
    expect(view.mutate).not.toHaveBeenCalled()
    view.unmount()
  })

  it('shows and saves compat controls for a models[] model with one complete array set', async () => {
    const modelNamespace = namespace({
      value: {
        providers: {
          provider: {
            models: [
              { id: 'model-a', name: 'Model A', custom: 'keep-a', compat: { maxTokensField: 'max_tokens', keep: true } },
              { id: 'model-b', name: 'Model B', custom: 'keep-b' },
            ],
          },
        },
      },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [modelNamespace] } }),
      mutate: async (_ns, ops) => {
        expect(ops).toEqual([{
          op: 'set',
          path: ['providers', 'provider', 'models'],
          value: [
            { id: 'model-a', name: 'Model A', custom: 'keep-a', compat: { maxTokensField: 'max_tokens', keep: true, supportsDeveloperRole: false } },
            { id: 'model-b', name: 'Model B', custom: 'keep-b' },
          ],
        }])
        return { ok: true as const, value: modelNamespace }
      },
    })
    await settle()
    act(() => providerButton(view.container).click())
    act(() => modelSettingsButton(view.container).click())

    const modelControls = view.container.querySelector('[data-scope="model"]')
    expect(modelControls).not.toBeNull()
    const supportsDeveloperRole = modelControls?.querySelector(`select[aria-label="${text('supportsDeveloperRole')}"]`) as HTMLSelectElement
    expect(supportsDeveloperRole).not.toBeNull()
    act(() => setValue(supportsDeveloperRole, 'unsupported'))
    act(() => button(view.container, text('saveModelGatewayCompat')).click())
    await settle()
    expect(view.mutate).toHaveBeenCalledTimes(1)
    view.unmount()
  })

  it('uses one array set for models[] Auto and keeps the draft after a failed mutation', async () => {
    const modelNamespace = namespace({
      value: {
        providers: {
          provider: {
            models: [
              { id: 'model-a', custom: 'keep-a' },
              { id: 'model-b', custom: 'keep-b', compat: { maxTokensField: 'max_completion_tokens', other: true } },
            ],
          },
        },
      },
      user: {
        providers: {
          provider: {
            models: [
              { id: 'model-a', custom: 'keep-a' },
              { id: 'model-b', custom: 'keep-b', compat: { maxTokensField: 'max_completion_tokens', other: true } },
            ],
          },
        },
      },
      schema: realGatewaySchema,
    })
    const view = renderEditor({
      compatibilityProfile: 'modern',
      describe: async () => ({ ok: true, value: { namespaces: [modelNamespace] } }),
      mutate: async (_ns, ops) => {
        expect(ops).toEqual([{
          op: 'set',
          path: ['providers', 'provider', 'models'],
          value: [
            { id: 'model-a', custom: 'keep-a' },
            { id: 'model-b', custom: 'keep-b', compat: { other: true } },
          ],
        }])
        return { ok: false as const, error: { message: 'stale revision' } }
      },
    })
    await settle()
    act(() => providerButton(view.container).click())
    const modelBButton = [...view.container.querySelectorAll<HTMLButtonElement>(`button[aria-label="${text('openModelSettings')}"]`)]
      .find((candidate) => candidate.parentElement?.parentElement?.parentElement?.textContent?.includes('model-b'))
    expect(modelBButton).toBeDefined()
    act(() => modelBButton!.click())
    const maxTokens = view.container.querySelector(`[data-scope="model"] select[aria-label="${text('maxTokensField')}"]`) as HTMLSelectElement
    act(() => setValue(maxTokens, 'auto'))
    act(() => button(view.container, text('saveModelGatewayCompat')).click())
    await settle()

    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('stale revision')
    expect(maxTokens.value).toBe('auto')
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).not.toBeNull()
    view.unmount()
  })

  it('shows loading first and then reports a describe failure', async () => {
    let resolveDescribe!: (value: ClientResult<{ namespaces: readonly SettingsNamespace[] }>) => void
    const describe = vi.fn(() => new Promise<ClientResult<{ namespaces: readonly SettingsNamespace[] }>>((resolve) => {
      resolveDescribe = resolve
    }))
    const view = renderEditor({ describe })
    expect(view.container.textContent).toContain(text('loading'))

    await act(async () => {
      resolveDescribe({ ok: false, error: { message: 'offline' } })
      await Promise.resolve()
    })
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('offline')
    view.unmount()
  })

  it('shows the inherit option when the namespace exists without an effort', async () => {
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [namespace({ user: { subagentEffort: null } })] } }),
    })
    await settle()
    expect(view.container.textContent).toContain(text('currentDefault', { effort: text('providerDefault') }))
    expect(view.container.textContent).not.toContain(text('unconfiguredSubagent'))
    view.unmount()
  })

  it('filters models by search and expands the matching provider and model', async () => {
    const view = renderEditor()
    await settle()
    const search = view.container.querySelector(`input[placeholder="${text('searchPlaceholder')}"]`) as HTMLInputElement
    act(() => {
      setValue(search, 'override')
    })
    expect(view.container.textContent).toContain('override-a')
    expect(view.container.textContent).not.toContain('Model A')
    expect(view.container.querySelector(`button[aria-label="${text('expandProvider')}"]`)).toBeNull()
    expect(view.container.querySelector(`button[aria-label="${text('openModelSettings')}"]`)).not.toBeNull()
    act(() => modelSettingsButton(view.container).click())
    expect(view.container.textContent).toContain(text('reasoningLevels'))
    view.unmount()
  })

  it('updates an effort wire value, context mode, and input modalities before saving', async () => {
    const saved = namespace({ revision: 3 })
    const view = renderEditor({
      mutate: async (_ns, _ops, _revision) => ({ ok: true as const, value: saved }),
    })
    await settle()
    openFirstModel(view.container)

    const minimal = button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`)
    act(() => minimal.click())
    const wire = view.container.querySelector('input[placeholder="' + text('wirePlaceholder') + '"]') as HTMLInputElement
    expect(wire.value).toBe('minimal')
    act(() => {
      setValue(wire, 'ultra')
    })

    const context = view.container.querySelector(`input[aria-label="${text('contextLength')}"]`) as HTMLInputElement
    act(() => {
      setValue(context, '64000')
    })
    const million = allSwitches(view.container).find((candidate) => candidate.getAttribute('aria-label') === text('oneMillionMode'))
    expect(million).toBeDefined()
    act(() => million!.click())
    expect(context.value).toBe('1000000')

    const textSwitch = allSwitches(view.container).find((candidate) => candidate.getAttribute('aria-label') === text('textInput'))
    const imageSwitch = allSwitches(view.container).find((candidate) => candidate.getAttribute('aria-label') === text('imageInput'))
    expect(textSwitch?.getAttribute('aria-checked')).toBe('true')
    act(() => imageSwitch!.click())
    act(() => textSwitch!.click())
    expect(textSwitch?.getAttribute('aria-checked')).toBe('false')

    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()
    expect(view.mutate).toHaveBeenCalledWith('llm-pi-ai', expect.arrayContaining([
      expect.objectContaining({ path: ['providers', 'provider', 'models'] }),
    ]), 2)
    const ops = view.mutate.mock.calls[0][1] as SettingsOp[]
    const model = (ops[0].value as Array<Record<string, unknown>>)[0]
    expect(model.reasoningEfforts).toEqual({ off: null, minimal: 'ultra' })
    expect(model.contextWindow).toBe(1000000)
    expect(model.input).toEqual(['image'])
    expect(view.container.textContent).toContain(text('modelSettingsSaved'))
    view.unmount()
  })

  it('accepts a k suffix in the context field and normalizes it to the stored integer', async () => {
    const saved = namespace({ revision: 3 })
    const view = renderEditor({
      mutate: async (_ns, _ops, _revision) => ({ ok: true as const, value: saved }),
    })
    await settle()
    openFirstModel(view.container)

    // Turn on a thinking level so the model is savable (an off-only draft is blocked).
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    const context = view.container.querySelector(`input[aria-label="${text('contextLength')}"]`) as HTMLInputElement
    act(() => {
      setValue(context, '32k')
    })
    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()

    const ops = view.mutate.mock.calls[0]?.[1] as SettingsOp[]
    const model = (ops[0]?.value as Array<Record<string, unknown>>)[0]
    expect(model.contextWindow).toBe(32768)
    // After a successful save the field shows the stored integer, not the typed `32k`.
    expect(context.value).toBe('32768')
    view.unmount()
  })

  it('keeps the loaded model list mounted while a save re-reads settings', async () => {
    // A save on the configForms transport refreshes through `load()`. Swapping
    // the populated list for the one-line loading placeholder collapses the
    // document height, which is what reset the scroll position and lost the row
    // just edited, so the placeholder must be reserved for the first read only.
    // The re-read is held open so the in-flight state is what gets asserted.
    const form: ConfigFormFace & { mutate: ReturnType<typeof vi.fn> } = {
      getSnapshot: () => ({ revision: 2, writable: true }),
      subscribe: () => () => undefined,
      mutate: vi.fn(async () => true),
      set: vi.fn(async () => true),
      unset: vi.fn(async () => true),
      dispose: vi.fn(async () => undefined),
    }
    let release: ((value: ClientResult<{ namespaces: readonly SettingsNamespace[] }>) => void) | undefined
    const view = renderEditor({
      formFor: (entryId) => (entryId === 'llm-pi-ai' ? form : undefined),
      // Every read before the write answers straight away; the re-read the save
      // triggers is the one held open, so the in-flight render is observable.
      describe: () => (form.mutate.mock.calls.length === 0
        ? Promise.resolve({ ok: true as const, value: { namespaces: [namespace()] } })
        : new Promise((resolve) => { release = resolve })),
    })
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())

    const before = view.container.textContent ?? ''
    expect(before).toContain('model-a')
    expect(before).not.toContain(text('loading'))

    act(() => button(view.container, text('saveModelChanges')).click())
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(form.mutate).toHaveBeenCalled()
    // The re-read is in flight: the list must still be on screen.
    expect(view.container.textContent).not.toContain(text('loading'))
    expect(view.container.querySelector('input[aria-label="' + text('contextLength') + '"]')).not.toBeNull()

    await act(async () => {
      release?.({ ok: true as const, value: { namespaces: [namespace({ revision: 3 })] } })
      await Promise.resolve()
    })
    await settle()
    expect(view.container.textContent).not.toContain(text('loading'))
    view.unmount()
  })

  it('still shows the loading placeholder on the first read', async () => {
    let release: ((value: ClientResult<{ namespaces: readonly SettingsNamespace[] }>) => void) | undefined
    const view = renderEditor({
      describe: () => new Promise((resolve) => { release = resolve }),
    })
    // The mount-time read has not answered yet, so the placeholder is required.
    expect(view.container.textContent).toContain(text('loading'))
    await act(async () => {
      release?.({ ok: true as const, value: { namespaces: [namespace()] } })
      await Promise.resolve()
    })
    await settle()
    expect(view.container.textContent).not.toContain(text('loading'))
    view.unmount()
  })
  it('dismisses the success notice on its own after the countdown', async () => {
    // The notice is a transient badge, so it must clear itself without another
    // interaction. Nothing else observes the timer, which is why the countdown
    // is pinned here rather than left to the manual browser check.
    vi.useFakeTimers()
    try {
      const saved = namespace({ revision: 3 })
      const view = renderEditor({
        mutate: async (_ns, _ops, _revision) => ({ ok: true as const, value: saved }),
      })
      await settle()
      openFirstModel(view.container)
      act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
      act(() => button(view.container, text('saveModelChanges')).click())
      await settle()
      expect(view.container.textContent).toContain(text('modelSettingsSaved'))

      // Just short of the deadline the badge is still up, so the assertion
      // below cannot pass merely because the notice never rendered.
      await act(async () => { vi.advanceTimersByTime(2500) })
      expect(view.container.textContent).toContain(text('modelSettingsSaved'))

      await act(async () => { vi.advanceTimersByTime(500) })
      expect(view.container.textContent).not.toContain(text('modelSettingsSaved'))
      view.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('saves the selected subagent effort and writes the configured namespace key', async () => {
    const view = renderEditor()
    await settle()
    const select = view.container.querySelectorAll('select')[1] as HTMLSelectElement
    expect(select.value).toBe('high')
    act(() => {
      setValue(select, 'custom')
    })
    const custom = view.container.querySelector(`input[placeholder="${text('customPlaceholder')}"]`) as HTMLInputElement
    act(() => {
      setValue(custom, 'deep')
    })
    act(() => button(view.container, text('apply')).click())
    await settle()
    expect(view.mutate).toHaveBeenCalledWith('llm-pi-ai', [{ op: 'set', path: ['subagentEffort'], value: 'deep' }], 2)
    expect(view.container.textContent).toContain(text('subagentSaved'))
    view.unmount()
  })

  it('saves the subagent effort into the plugin section under the entry-config model', async () => {
    const entry = entryConfigNamespace()
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [namespace(), entry] } }),
      mutate: async (ns, _ops, _revision) => ({
        ok: true as const,
        value: ns === 'thinking-effort'
          ? entryConfigNamespace({ revision: 10, user: { subagentEffort: 'deep' }, value: { ...entry.value, subagentEffort: 'deep' } })
          : namespace(),
      }),
    })
    await settle()

    const select = view.container.querySelectorAll('select')[1] as HTMLSelectElement
    // The draft comes from the plugin's own section, not from `llm-pi-ai`.
    expect(select.value).toBe('medium')
    act(() => {
      setValue(select, 'custom')
    })
    const custom = view.container.querySelector(`input[placeholder="${text('customPlaceholder')}"]`) as HTMLInputElement
    act(() => {
      setValue(custom, 'deep')
    })
    act(() => button(view.container, text('apply')).click())
    await settle()

    // The plugin section carries its own revision (9), not the llm-pi-ai one (2).
    expect(view.mutate).toHaveBeenCalledWith('thinking-effort', [{ op: 'set', path: ['subagentEffort'], value: 'deep' }], 9)
    expect(view.container.textContent).toContain(text('subagentSaved'))
    view.unmount()
  })

  /**
   * The subagent save and the OpenCode header toggle write the SAME section
   * under the entry-config model, and 0.1.7 revisions are per section: the
   * second write of any such pair has to carry the revision the first write's
   * response reported, or the host refuses it as a conflict and the user has to
   * reload. Each order reaches that section through a different code path —
   * `entrySectionWrite` for the save, the OpenCode mutation for the toggle — so
   * both are covered.
   */
  const entryWithToggle = (revision: number, effort: string, enabled: boolean): SettingsNamespace => entryConfigNamespace({
    revision,
    user: { subagentEffort: effort },
    value: {
      opencodeSession: { providers: { provider: { models: { 'model-a': enabled } } } },
      subagentEffort: effort,
    },
  })

  const headerSwitchOf = (container: HTMLElement): HTMLButtonElement => container.querySelector(
    `[data-scope="opencode-session"] button[role="switch"][aria-label="${text('opencodeSessionHeaderTitle')}"]`,
  ) as HTMLButtonElement

  const saveSubagentEffort = async (view: ReturnType<typeof renderEditor>, effort: string): Promise<void> => {
    const select = view.container.querySelectorAll('select')[1] as HTMLSelectElement
    act(() => {
      setValue(select, 'custom')
    })
    const custom = view.container.querySelector(`input[placeholder="${text('customPlaceholder')}"]`) as HTMLInputElement
    act(() => {
      setValue(custom, effort)
    })
    act(() => button(view.container, text('apply')).click())
    await settle()
  }

  const toggleOpenCodeSession = async (view: ReturnType<typeof renderEditor>): Promise<void> => {
    openFirstModel(view.container)
    act(() => headerSwitchOf(view.container).click())
    await settle()
  }

  it('sends the refreshed entry revision after a subagent save, then an OpenCode toggle', async () => {
    const llm = openCodeLlmNamespace()
    const entry = entryWithToggle(9, 'medium', false)
    const responses = [entryWithToggle(10, 'deep', false), entryWithToggle(11, 'deep', true)]
    const mutate = vi.fn<SettingsApi['mutate']>(async (ns) => {
      // The same section both times; only the revision the caller sends differs.
      expect(ns).toBe('thinking-effort')
      return { ok: true as const, value: responses.shift()! }
    })
    const view = renderEditor({
      namespaces: [entry],
      describe: async () => ({ ok: true, value: { namespaces: [llm, entry] } }),
      mutate,
      compatibilityProfile: 'modern',
    })
    await settle()

    await saveSubagentEffort(view, 'deep')
    await toggleOpenCodeSession(view)

    expect(view.mutate).toHaveBeenCalledTimes(2)
    expect(view.mutate.mock.calls[0]?.[2]).toBe(9)
    // The stale-revision defect: this used to send 9 again.
    expect(view.mutate.mock.calls[1]?.[2]).toBe(10)
    expect(view.mutate.mock.calls[1]?.[1]).toEqual([{
      op: 'set',
      path: ['opencodeSession', 'providers', 'provider', 'models', 'model-a'],
      value: true,
    }])
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    view.unmount()
  })

  it('sends the refreshed entry revision after an OpenCode toggle, then a subagent save', async () => {
    const llm = openCodeLlmNamespace()
    const entry = entryWithToggle(9, 'medium', false)
    const responses = [entryWithToggle(10, 'medium', true), entryWithToggle(11, 'deep', true)]
    const mutate = vi.fn<SettingsApi['mutate']>(async (ns) => {
      expect(ns).toBe('thinking-effort')
      return { ok: true as const, value: responses.shift()! }
    })
    const view = renderEditor({
      namespaces: [entry],
      describe: async () => ({ ok: true, value: { namespaces: [llm, entry] } }),
      mutate,
      compatibilityProfile: 'modern',
    })
    await settle()

    await toggleOpenCodeSession(view)
    await saveSubagentEffort(view, 'deep')

    expect(view.mutate).toHaveBeenCalledTimes(2)
    expect(view.mutate.mock.calls[0]?.[2]).toBe(9)
    expect(view.mutate.mock.calls[1]?.[2]).toBe(10)
    expect(view.mutate.mock.calls[1]?.[1]).toEqual([{ op: 'set', path: ['subagentEffort'], value: 'deep' }])
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    view.unmount()
  })

  // The subagent save and the OpenCode header toggle address the SAME section
  // under the entry-config model, so the id alone cannot pick the failure copy:
  // a failed subagent save must not be reported as a failed OpenCode session
  // save. The write kind is the discriminator.
  it('uses the generic write copy for a failed subagent save on an entry-config host', async () => {
    const view = renderEditor({
      describe: async () => ({ ok: true, value: { namespaces: [namespace(), entryConfigNamespace()] } }),
      mutate: async () => ({ ok: false, error: { message: 'conflict' } }),
    })
    await settle()

    const select = view.container.querySelectorAll('select')[1] as HTMLSelectElement
    act(() => {
      setValue(select, 'custom')
    })
    const custom = view.container.querySelector(`input[placeholder="${text('customPlaceholder')}"]`) as HTMLInputElement
    act(() => {
      setValue(custom, 'deep')
    })
    act(() => button(view.container, text('apply')).click())
    await settle()

    expect(view.mutate).toHaveBeenCalledWith('thinking-effort', [{ op: 'set', path: ['subagentEffort'], value: 'deep' }], 9)
    const alert = view.container.querySelector('[role="alert"]')?.textContent ?? ''
    expect(alert).toContain(text('writeError', { message: 'conflict' }))
    expect(alert).not.toContain(text('opencodeSessionSaveFailed', { message: 'conflict' }))
    view.unmount()
  })

  it('keeps the OpenCode-specific failure copy for the header toggle on an entry-config host', async () => {
    const llm = openCodeLlmNamespace()
    const entry = entryConfigNamespace({ revision: 21, value: { opencodeSession: { providers: { provider: { models: { 'model-a': false } } } } } })
    const view = renderEditor({
      namespaces: [entry],
      describe: async () => ({ ok: true, value: { namespaces: [llm, entry] } }),
      mutate: async () => ({ ok: false, error: { message: 'conflict' } }),
      compatibilityProfile: 'modern',
    })
    await settle()

    openFirstModel(view.container)
    const headerSwitch = view.container.querySelector(`[data-scope="opencode-session"] button[role="switch"][aria-label="${text('opencodeSessionHeaderTitle')}"]`) as HTMLButtonElement
    act(() => headerSwitch.click())
    await settle()

    expect(view.mutate).toHaveBeenCalledWith('thinking-effort', expect.any(Array), entry.revision)
    const alert = view.container.querySelector('[role="alert"]')?.textContent ?? ''
    expect(alert).toContain(text('opencodeSessionSaveFailed', { message: 'conflict' }))
    view.unmount()
  })

  it('keeps the draft and shows a write failure after a rejected save', async () => {
    const view = renderEditor({
      mutate: async () => ({ ok: false, error: { message: 'conflict' } }),
    })
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    expect((view.container.querySelector('input[placeholder="' + text('wirePlaceholder') + '"]') as HTMLInputElement).value).toBe('minimal')
    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('conflict')
    expect(view.container.querySelector('input[placeholder="' + text('wirePlaceholder') + '"]')).not.toBeNull()
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).not.toBeNull()
    view.unmount()
  })

  it('explains an off-only refusal beside the Save button instead of only at page top', async () => {
    const view = renderEditor()
    await settle()
    openFirstModel(view.container)
    // Turn one thinking level on and back off, leaving only `off` selected.
    const minimal = button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`)
    act(() => minimal.click())
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    await settle()

    // The reason is rendered in the model card, next to the button it blocks.
    const inline = view.container.querySelector('[data-scope="model-save-blocked"]')
    expect(inline?.textContent).toContain(text('atLeastThinking'))
    const save = button(view.container, text('saveChanges'))
    expect(save.disabled).toBe(true)
    // The disabled button cannot dispatch the write at all.
    act(() => save.click())
    await settle()
    expect(view.mutate).not.toHaveBeenCalled()
    view.unmount()
  })

  it('disables Save and names the level when a selected level has no wire value', async () => {
    const view = renderEditor()
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    const wire = view.container.querySelector('input[placeholder="' + text('wirePlaceholder') + '"]') as HTMLInputElement
    act(() => setValue(wire, ''))
    await settle()

    const inline = view.container.querySelector('[data-scope="model-save-blocked"]')
    expect(inline?.textContent).toContain(text('levelNeedsValue', { level: text('levelMinimal') }))
    expect(button(view.container, text('saveChanges')).disabled).toBe(true)
    view.unmount()
  })

  it('keeps Save enabled and unannotated for a valid configuration', async () => {
    const view = renderEditor()
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    await settle()

    expect(view.container.querySelector('[data-scope="model-save-blocked"]')).toBeNull()
    expect(button(view.container, text('saveChanges')).disabled).toBe(false)
    view.unmount()
  })

  it('does not annotate an untouched model that is already unsavable', async () => {
    // The fixture stores `{ off: null }`, which the Host refuses to save. A user
    // who has changed nothing must not be shown a warning about it.
    const view = renderEditor()
    await settle()
    openFirstModel(view.container)
    expect(view.container.querySelector('[data-scope="model-save-blocked"]')).toBeNull()
    view.unmount()
  })

  it('applies presets, restores defaults, preserves drafts across collapse, and filters locales', async () => {
    const view = renderEditor({ locales: ['zh', 'en'] })
    await settle()
    const language = view.container.querySelector('select') as HTMLSelectElement
    expect([...language.options].map((option) => option.value)).toEqual(['zh', 'en'])
    expect(view.container.textContent).toContain(`v${packageManifest.version}`)

    act(() => button(view.container, text('quickSettings')).click())
    act(() => button(view.container, text('presetOfficial')).click())
    await settle()
    expect(view.mutate).toHaveBeenCalled()

    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    act(() => button(view.container, text('closeModelSettings')).click())
    act(() => modelSettingsButton(view.container).click())
    expect(view.container.querySelector('input[placeholder="' + text('wirePlaceholder') + '"]')).not.toBeNull()
    act(() => button(view.container, text('restoreReasoning')).click())
    await settle()
    expect(view.container.textContent).toContain(text('restoreReasoning'))
    view.unmount()
  })
})

describe('ConfigBackupCard integration', () => {
  it('mounts under the subagent card and exports the live configuration', async () => {
    const download = vi.fn()
    const view = renderEditor()
    await settle()

    const scope = view.container.querySelector('[data-scope="config-backup"]')
    expect(scope).not.toBeNull()

    const header = [...scope!.querySelectorAll('button')].find((candidate) => candidate.textContent?.includes(text('backupCardTitle')))
    expect(header).not.toBeUndefined()
    act(() => header!.click())
    await settle()

    const exportButton = [...scope!.querySelectorAll('button')].find((candidate) => candidate.textContent?.includes(text('backupExportCurrent')))
    expect(exportButton).not.toBeUndefined()
    view.unmount()
  })

  it('renders the card directly with an injected download so the export body is assertable', async () => {
    const download = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const settings: SettingsApi = {
      externalLanguages: false,
      compatibilityProfile: 'modern',
      // Both fixtures need a `user` layer: the snapshot captures the raw user
      // section, and `openCodeNamespace()` defaults to `value` only.
      describe: async () => ({
        ok: true,
        value: {
          namespaces: [
            openCodeLlmNamespace({ user: { subagentEffort: 'high' } }),
            openCodeNamespace({ user: { opencodeSession: { providers: { provider: { models: { 'model-a': true } } } } } }),
          ],
        },
      }),
      mutate: vi.fn(async (ns, _ops, revision) => ({ ok: true as const, value: { ns, revision: revision + 1, value: {} } })),
    }
    act(() => {
      root.render(<ConfigBackupCard settings={settings} palette={iosPalette()} t={text as Translation} download={download} onApplied={vi.fn()} />)
    })
    await settle()

    const scope = container.querySelector('[data-scope="config-backup"]')!
    act(() => [...scope.querySelectorAll('button')].find((candidate) => candidate.textContent?.includes(text('backupCardTitle')))!.click())
    await settle()
    act(() => [...scope.querySelectorAll('button')].find((candidate) => candidate.textContent?.includes(text('backupExportCurrent')))!.click())
    await settle()

    expect(download).toHaveBeenCalledTimes(1)
    const body = JSON.parse((download.mock.calls[0] as [string, string])[1]) as { sections: Record<string, Record<string, unknown>> }
    expect(body.sections['llm-pi-ai']).toEqual({ subagentEffort: 'high' })
    expect(body.sections['dsh-thinking-effort']).toEqual({ opencodeSession: { providers: { provider: { models: { 'model-a': true } } } } })

    act(() => root.unmount())
    container.remove()
  })
})

/**
 * The DSH 0.1.7+ write path: when the host exposes `ctx.configForms`, the panel
 * hands its ops to that form's serialized queue instead of to `settings.mutate`.
 *
 * Every case here is a UNIT DOUBLE of the form — it proves the panel chooses and
 * calls the right branch with the right arguments, not that the real
 * `ConfigFormController` serializes, fences, or recovers the way its own tests
 * claim.
 */
describe('SectionEditor configForms write path', () => {
  function formDouble(options: {
    snapshot?: { status?: string; revision?: number; writable?: boolean }
    mutate?: (ops: readonly SettingsOp[], expectedRevision?: number) => Promise<boolean>
  } = {}): ConfigFormFace & { mutate: ReturnType<typeof vi.fn> } {
    return {
      // A whole snapshot, not a merge: the revision-less case must genuinely
      // have no `revision`, and a default spread over it would supply one.
      getSnapshot: () => options.snapshot ?? { revision: 2, writable: true },
      subscribe: () => () => undefined,
      mutate: vi.fn(options.mutate ?? (async () => true)),
      set: vi.fn(async () => true),
      unset: vi.fn(async () => true),
      dispose: vi.fn(async () => undefined),
    }
  }

  const saveFirstModel = async (view: ReturnType<typeof renderEditor>): Promise<void> => {
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()
  }

  it('writes through the form, skips the legacy transport, re-reads, and keeps the page populated', async () => {
    const form = formDouble()
    const view = renderEditor({ formFor: (entryId) => (entryId === 'llm-pi-ai' ? form : undefined) })
    await settle()
    // The settings cards read on mount too, so the re-read this test is about
    // is measured as a DELTA across the save.
    const readsBeforeSave = view.describe.mock.calls.length

    await saveFirstModel(view)

    expect(form.mutate).toHaveBeenCalledTimes(1)
    const ops = form.mutate.mock.calls[0]?.[0] as SettingsOp[]
    // The first attempt is fenced against the revision the editor read, not
    // against the form mirror's newer revision: otherwise a stale `models`
    // array would be accepted and overwrite concurrent edits.
    expect(form.mutate.mock.calls[0]?.[1]).toBe(2)
    expect(ops).toHaveLength(1)
    expect(ops[0]?.path).toEqual(['providers', 'provider', 'models'])
    // The legacy transport is not touched at all on this host.
    expect(view.mutate).not.toHaveBeenCalled()
    // `mutate` answers a bare boolean, so the accepted write reaches the views
    // through a fresh `describe` rather than an echoed descriptor.
    expect(view.describe.mock.calls.length).toBeGreaterThan(readsBeforeSave)
    // ...and that re-read repopulates the provider and model views instead of
    // projecting an empty value (which would blank the page).
    expect(view.container.textContent).toContain('provider')
    expect(view.container.textContent).toContain('model-a')
    expect(view.container.textContent).toContain(text('modelSettingsSaved'))
    expect(view.container.textContent).toContain(text('quickSettings'))
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    view.unmount()
  })

  it('normalizes a k-suffixed context to the stored integer on the form transport', async () => {
    const form = formDouble()
    const view = renderEditor({ formFor: (entryId) => (entryId === 'llm-pi-ai' ? form : undefined) })
    await settle()
    openFirstModel(view.container)
    act(() => button(view.container, `${text('levelMinimal')}${text('levelSuffix')}`).click())
    const context = view.container.querySelector(`input[aria-label="${text('contextLength')}"]`) as HTMLInputElement
    act(() => {
      setValue(context, '32k')
    })
    act(() => button(view.container, text('saveModelChanges')).click())
    await settle()

    const ops = form.mutate.mock.calls[0]?.[0] as SettingsOp[]
    const model = (ops[0]?.value as Array<Record<string, unknown>>)[0]
    expect(model.contextWindow).toBe(32768)
    // The write path and the normalization both survived the form re-read.
    expect(view.container.textContent).toContain(text('modelSettingsSaved'))
    expect((view.container.querySelector(`input[aria-label="${text('contextLength')}"]`) as HTMLInputElement).value).toBe('32768')
    view.unmount()
  })

  it('retries once through the form with ops rebuilt from a fresh read', async () => {
    const calls: Array<{ ops: readonly SettingsOp[]; revision: number | undefined }> = []
    const form = formDouble({
      mutate: async (ops, expectedRevision) => {
        calls.push({ ops, revision: expectedRevision })
        return calls.length === 2
      },
    })
    const view = renderEditor({
      // The fresh read carries a third model and a moved revision, so a replay
      // of the panel's stale array would be visibly different from the rebuild.
      describe: async () => {
        const firstRead = form.mutate.mock.calls.length === 0
        const base = namespace({ revision: firstRead ? 2 : 5 })
        if (firstRead) return { ok: true, value: { namespaces: [base] } }
        const providers = base.value.providers as Record<string, { models: unknown[] }>
        providers.provider!.models = [...providers.provider!.models, { id: 'model-c', reasoningEfforts: { off: null }, input: ['text'] }]
        return { ok: true, value: { namespaces: [base] } }
      },
      formFor: () => form,
    })
    await settle()

    await saveFirstModel(view)

    expect(form.mutate).toHaveBeenCalledTimes(2)
    expect(calls[0]?.revision).toBe(2)
    // The rebuilt ops came from the FRESH inventory — the concurrent addition
    // survives instead of being overwritten by the stale array.
    const rebuilt = calls[1]?.ops as SettingsOp[]
    expect(rebuilt).toHaveLength(1)
    expect((rebuilt[0]?.value as Array<Record<string, unknown>>).map((model) => model.id)).toEqual(['model-a', 'model-b', 'model-c'])
    expect(calls[1]?.revision).toBe(5)
    expect(view.mutate).not.toHaveBeenCalled()
    expect(view.container.textContent).toContain(text('modelSettingsSaved'))
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    view.unmount()
  })

  it('reports a refused form write after one retry instead of falling back to the legacy transport', async () => {
    const form = formDouble({ mutate: async () => false })
    const view = renderEditor({ formFor: () => form })
    await settle()

    await saveFirstModel(view)

    expect(form.mutate).toHaveBeenCalledTimes(2)
    expect(view.mutate).not.toHaveBeenCalled()
    const alert = view.container.querySelector('[role="alert"]')?.textContent ?? ''
    // `mutate` carries no host message, so the generic write failure is the
    // honest report.
    expect(alert).toContain(text('writeError', { message: text('writeFailed') }))
    // The draft and its unsaved marker survive the refusal.
    expect(view.container.querySelector('[title="' + text('unsaved') + '"]')).not.toBeNull()
    view.unmount()
  })

  it.each([
    ['an unwritable form', { revision: 2, writable: false }],
    ['a revision-less form', { writable: true }],
  ])('leaves the legacy transport in charge for %s', async (_label, snapshot) => {
    const form = formDouble({ snapshot })
    const view = renderEditor({ formFor: () => form })
    await settle()

    await saveFirstModel(view)

    expect(form.mutate).not.toHaveBeenCalled()
    expect(view.mutate).toHaveBeenCalledTimes(1)
    expect(view.mutate.mock.calls[0]?.[0]).toBe('llm-pi-ai')
    view.unmount()
  })

  it('leaves the legacy transport in charge when the host exposes no form at all', async () => {
    const view = renderEditor()
    await settle()

    await saveFirstModel(view)

    expect(view.mutate).toHaveBeenCalledTimes(1)
    expect(view.container.textContent).toContain(text('modelSettingsSaved'))
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    view.unmount()
  })
})

/**
 * The plugin's own compaction policy and subagent default route.
 *
 * Both are leaves of the plugin's entry section — not of the `providers[].models`
 * container the rest of the editor rewrites — so these cases exist to pin that
 * they take their own mutation and never ride `setOps`.
 */
describe('SectionEditor compaction policy and subagent default route', () => {
  const withPluginSection = (overrides: Partial<SettingsNamespace> = {}): SettingsNamespace => entryConfigNamespace({
    value: {
      opencodeSession: { providers: {} },
      subagentEffort: 'medium',
      compaction: { thresholdRatio: 0.6, retainRatio: 0.16, models: {} },
      subagentModel: { provider: '', model: '' },
      profiles: {},
      autoBackup: { kind: 'dsh-thinking-effort/config-snapshot', version: 1, createdAt: '', pluginVersion: '', sourceProfile: 'unknown', sections: {} },
      ...overrides.value,
    },
    ...overrides,
    ...(overrides.value === undefined ? {} : {}),
  })

  const renderWithPluginSection = (overrides: Partial<Parameters<typeof renderEditor>[0]> = {}): ReturnType<typeof renderEditor> => renderEditor({
    namespaces: [withPluginSection()],
    describe: async () => ({ ok: true, value: { namespaces: [namespace(), withPluginSection()] } }),
    ...overrides,
  })

  const compactionScope = (container: HTMLElement): HTMLElement => container.querySelector('[data-scope="compaction"]') as HTMLElement
  const compactionInput = (container: HTMLElement, label: string): HTMLInputElement => container.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement
  /**
   * Let the auto-save idle window elapse and the resulting write settle.
   *
   * The panel has no Save button any more: a field writes itself once typing
   * pauses, so every assertion about a stored value has to advance the timer
   * first. Real timers are used elsewhere, so this awaits the actual delay.
   */
  const settleAutoSave = async (): Promise<void> => {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, AUTO_SAVE_IDLE_MS + 120)) })
    await settle()
  }

  it('renders the global ratios as placeholders instead of pinning them into the fields', async () => {
    const view = renderWithPluginSection()
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    expect(scope).not.toBeNull()
    expect(scope.textContent).toContain(text('compactionSectionTitle'))
    const threshold = compactionInput(scope, text('compactionThreshold'))
    const retain = compactionInput(scope, text('compactionRetain'))
    // An unset override renders EMPTY: the inherited number belongs in the
    // placeholder, because a value in the input would be saved as an override.
    expect(threshold.value).toBe('')
    expect(retain.value).toBe('')
    expect(threshold.placeholder).toBe(text('compactionFollowGlobal', { percent: '60' }))
    expect(retain.placeholder).toBe(text('compactionFollowGlobal', { percent: '16' }))
    // No Save button: an untouched pair is already stored, so the card says so
    // instead of offering a control that would do nothing.
    expect(scope.textContent).toContain(text('compactionAutoSave'))
    expect([...scope.querySelectorAll('button')].some((b) => b.textContent?.includes(text('compactionSave')))).toBe(false)
    view.unmount()
  })

  it('shows a stored per-model override as editable percentages', async () => {
    const plugin = withPluginSection({
      value: { compaction: { enabled: true, thresholdRatio: 0.6, retainRatio: 0.16, models: { provider: { 'model-a': { thresholdRatio: 0.4, retainRatio: 0.1 } } } } } as unknown as SettingsNamespace['value'],
    })
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [namespace(), plugin] } }),
    })
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    expect(compactionInput(scope, text('compactionThreshold')).value).toBe('40')
    expect(compactionInput(scope, text('compactionRetain')).value).toBe('10')
    view.unmount()
  })

  it('writes the override as one leaf op and never rewrites the models array', async () => {
    let captured: readonly SettingsOp[] | undefined
    const mutating = vi.fn<SettingsApi['mutate']>(async (ns, ops) => {
      captured = ops
      return { ok: true as const, value: withPluginSection({ revision: 10 }) }
    })
    const view = renderWithPluginSection({ mutate: mutating })
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    act(() => setValue(compactionInput(scope, text('compactionThreshold')), '45'))
    act(() => setValue(compactionInput(scope, text('compactionRetain')), '12'))
    // Typing both fields inside one idle window is ONE write: the timer batches
    // them, which is what keeps "no Save button" from meaning "one write per
    // keystroke".
    await settleAutoSave()

    expect(mutating).toHaveBeenCalledTimes(1)
    const [ns, ops, revision] = mutating.mock.calls[0]!
    expect(ns).toBe('thinking-effort')
    // The section's own revision, not the llm-pi-ai one.
    expect(revision).toBe(9)
    expect(ops).toEqual([{ op: 'set', path: ['compaction', 'models', 'provider', 'model-a'], value: { thresholdRatio: 0.45, retainRatio: 0.12 } }])
    expect(captured).toEqual(ops)
    // A compaction save must not touch the provider model container.
    expect(ops.some((op) => op.path[0] === 'providers')).toBe(false)
    expect(view.container.textContent).toContain(text('compactionSaved'))
    view.unmount()
  })

  it('refuses a retention at or above the threshold and disables save', async () => {
    const mutating = vi.fn<SettingsApi['mutate']>(async () => ({ ok: true as const, value: withPluginSection() }))
    const view = renderWithPluginSection({ mutate: mutating })
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    act(() => setValue(compactionInput(scope, text('compactionThreshold')), '40'))
    act(() => setValue(compactionInput(scope, text('compactionRetain')), '40'))

    // The official backend refuses such a pair at LOAD time, which would break
    // the preset rather than just the setting, so the panel must never write it —
    // and with no Save button, the only thing that can refuse is the timer.
    expect(scope.textContent).toContain(text('compactionRetainNotBelow'))

    await settleAutoSave()
    expect(mutating).not.toHaveBeenCalled()
    view.unmount()
  })

  it('rejects an unparseable or out-of-range threshold', async () => {
    const view = renderWithPluginSection()
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    act(() => setValue(compactionInput(scope, text('compactionThreshold')), 'abc'))
    expect(scope.textContent).toContain(text('compactionInvalidThreshold'))

    act(() => setValue(compactionInput(scope, text('compactionThreshold')), '99'))
    expect(scope.textContent).toContain(text('compactionInvalidThreshold'))

    act(() => setValue(compactionInput(scope, text('compactionThreshold')), '60'))
    act(() => setValue(compactionInput(scope, text('compactionRetain')), '0'))
    expect(scope.textContent).toContain(text('compactionInvalidRetain'))
    view.unmount()
  })

  it('offers only the percentages, with no on/off switch', async () => {
    const view = renderWithPluginSection()
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    // The percentages ARE the configuration. A switch could only mean "do not
    // compact at all", which this plugin cannot offer: DSH runs its own
    // automatic pass whatever is set here, so a switch would misdescribe the
    // host as well as the plugin.
    expect(scope.querySelector('button[role="switch"]')).toBeNull()
    expect(scope.textContent).toContain(text('compactionSectionHint'))
    // Both fields stay editable — there is nothing to enable first.
    expect(compactionInput(scope, text('compactionThreshold')).disabled).toBe(false)
    expect(compactionInput(scope, text('compactionRetain')).disabled).toBe(false)
    view.unmount()
  })

  it('keeps the compaction write limited to the per-model ratios', async () => {
    const mutating = vi.fn<SettingsApi['mutate']>(async () => ({ ok: true as const, value: withPluginSection({ revision: 10 }) }))
    const view = renderWithPluginSection({ mutate: mutating })
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    act(() => setValue(compactionInput(scope, text('compactionThreshold')), '45'))
    await settleAutoSave()

    // One leaf write naming the model's own override path: no global flag, and
    // no `providers` container rebuild.
    expect(mutating).toHaveBeenCalledTimes(1)
    const [ns, ops] = mutating.mock.calls[0]!
    expect(ns).toBe('thinking-effort')
    expect(ops.every((op) => op.path[0] === 'compaction' && op.path[1] === 'models')).toBe(true)
    expect(ops.some((op) => op.path[1] === 'enabled')).toBe(false)
    view.unmount()
  })

  it('clears the override with an unset when both fields are emptied', async () => {
    const plugin = withPluginSection({
      value: { compaction: { enabled: true, thresholdRatio: 0.6, retainRatio: 0.16, models: { provider: { 'model-a': { thresholdRatio: 0.4, retainRatio: 0.1 } } } } } as unknown as SettingsNamespace['value'],
    })
    const mutating = vi.fn<SettingsApi['mutate']>(async () => ({ ok: true as const, value: plugin }))
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [namespace(), plugin] } }),
      mutate: mutating,
    })
    await settle()
    openFirstModel(view.container)

    const scope = compactionScope(view.container)
    act(() => setValue(compactionInput(scope, text('compactionThreshold')), ''))
    act(() => setValue(compactionInput(scope, text('compactionRetain')), ''))
    await settleAutoSave()

    // Empty means "inherit the global ratio", and the stored shape cannot say
    // that with a value, so the whole override is removed.
    expect(mutating.mock.calls[0]?.[1]).toEqual([{ op: 'unset', path: ['compaction', 'models', 'provider', 'model-a'] }])
    view.unmount()
  })

  it('offers no compaction editor when the host publishes no plugin section', async () => {
    const view = renderEditor()
    await settle()
    openFirstModel(view.container)
    expect(view.container.querySelector('[data-scope="compaction"]')).toBeNull()
    view.unmount()
  })

  it('lists the inventory routes in the subagent default-model picker', async () => {
    const view = renderWithPluginSection()
    await settle()

    const scope = view.container.querySelector('[data-scope="subagent-model"]') as HTMLElement
    expect(scope).not.toBeNull()
    expect(scope.textContent).toContain(text('subagentModelTitle'))
    const providerSelect = scope.querySelector(`select[aria-label="${text('subagentModelProvider')}"]`) as HTMLSelectElement
    // The first option is the shipped inheritance default, which is the empty
    // provider id rather than a route.
    expect([...providerSelect.options].map((option) => option.value)).toEqual(['', 'provider'])
    expect([...providerSelect.options][0]!.textContent).toBe(text('subagentModelInherit'))
    expect(providerSelect.value).toBe('')

    // Choosing a provider reveals its models; the model select stays disabled
    // while the parent session is being inherited, because that names no route.
    const modelSelect = scope.querySelector(`select[aria-label="${text('subagentModelModel')}"]`) as HTMLSelectElement
    expect(modelSelect.disabled).toBe(true)
    act(() => setValue(providerSelect, 'provider'))
    // Both `models[]` entries and `modelOverrides` entries are selectable: they
    // are distinct models of the same route, which is exactly what the picker
    // addresses.
    expect([...modelSelect.options].map((option) => option.value)).toEqual(['model-a', 'model-b', 'override-a'])
    expect(modelSelect.disabled).toBe(false)
    view.unmount()
  })

  it('shows the stored route and saves both halves in one mutation', async () => {
    const plugin = withPluginSection({
      value: { subagentModel: { provider: 'provider', model: 'model-b' } } as unknown as SettingsNamespace['value'],
    })
    const mutating = vi.fn<SettingsApi['mutate']>(async () => ({ ok: true as const, value: plugin }))
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [namespace(), plugin] } }),
      mutate: mutating,
    })
    await settle()

    const scope = view.container.querySelector('[data-scope="subagent-model"]') as HTMLElement
    const providerSelect = scope.querySelector(`select[aria-label="${text('subagentModelProvider')}"]`) as HTMLSelectElement
    const modelSelect = scope.querySelector(`select[aria-label="${text('subagentModelModel')}"]`) as HTMLSelectElement
    expect(providerSelect.value).toBe('provider')
    expect(modelSelect.value).toBe('model-b')

    act(() => setValue(modelSelect, 'model-a'))
    await settleAutoSave()

    expect(mutating.mock.calls[0]?.[0]).toBe('thinking-effort')
    expect(mutating.mock.calls[0]?.[1]).toEqual([
      { op: 'set', path: ['subagentModel', 'provider'], value: 'provider' },
      { op: 'set', path: ['subagentModel', 'model'], value: 'model-a' },
    ])
    expect(view.container.textContent).toContain(text('subagentModelSaved'))
    view.unmount()
  })

  it('clears the route with unsets when inheritance is chosen again', async () => {
    const plugin = withPluginSection({
      value: { subagentModel: { provider: 'provider', model: 'model-a' } } as unknown as SettingsNamespace['value'],
    })
    const mutating = vi.fn<SettingsApi['mutate']>(async () => ({ ok: true as const, value: plugin }))
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [namespace(), plugin] } }),
      mutate: mutating,
    })
    await settle()

    const scope = view.container.querySelector('[data-scope="subagent-model"]') as HTMLElement
    act(() => setValue(scope.querySelector(`select[aria-label="${text('subagentModelProvider')}"]`) as HTMLSelectElement, ''))
    await settleAutoSave()

    expect(mutating.mock.calls[0]?.[1]).toEqual([
      { op: 'unset', path: ['subagentModel', 'provider'] },
      { op: 'unset', path: ['subagentModel', 'model'] },
    ])
    view.unmount()
  })

  it('keeps a route the inventory dropped visible and offers to clear it', async () => {
    const plugin = withPluginSection({
      value: { subagentModel: { provider: 'gone', model: 'retired' } } as unknown as SettingsNamespace['value'],
    })
    const view = renderEditor({
      namespaces: [plugin],
      describe: async () => ({ ok: true, value: { namespaces: [namespace(), plugin] } }),
    })
    await settle()

    const scope = view.container.querySelector('[data-scope="subagent-model"]') as HTMLElement
    const providerSelect = scope.querySelector(`select[aria-label="${text('subagentModelProvider')}"]`) as HTMLSelectElement
    const modelSelect = scope.querySelector(`select[aria-label="${text('subagentModelModel')}"]`) as HTMLSelectElement
    // The saved value must not disappear from the control that owns it.
    expect(providerSelect.value).toBe('gone')
    expect(modelSelect.value).toBe('retired')
    expect(scope.textContent).toContain(text('subagentModelUnavailable', { route: 'gone' }))
    view.unmount()
  })

  it('keeps the Chinese compaction copy as the reference wording', () => {
    // Key presence and cross-locale parity are `scripts/check-locales.mjs`'s
    // job — it compares every dictionary's key set against zh and runs as the
    // first step of `pnpm run build`. Re-asserting 21 keys across 4 locales
    // here duplicated that check without covering anything it misses.
    //
    // What this file can still catch is the wording itself: a translation that
    // drifts back to a literal rendering would pass the key check.
    expect(zh.compactionThreshold).toBe('压缩阈值')
    expect(zh.compactionRetain).toBe('保留最近上下文')
  })

  describe('SectionEditor component switches', () => {
    /**
     * A mount that can reach every gated card.
     *
     * Mirrors the passing OpenCode tests exactly: the plugin section is the
     * `dsh-thinking-effort` namespace that carries `opencodeSession`, and
     * `llm-pi-ai` supplies the inventory `openFirstModel` clicks into. The
     * compaction and subagent halves need their own fields, so those are added
     * on top rather than replacing the shape the panel already expects.
     */
    /**
     * A switch map with one row toggled and everything else on.
     *
     * The panel reads the store per render, so these tests exercise the same
     * path a live toggle takes rather than a mount-time flag.
     */
    const switchesWith = (key: 'opencode' | 'compaction' | 'subagent' | 'migration', on: boolean): Record<string, 'on' | 'off'> => ({
      levels: 'on',
      settings: 'on',
      opencode: 'on',
      compaction: 'on',
      subagent: 'on',
      migration: 'on',
      composer: 'on',
      [key]: on ? 'on' : 'off',
    })

    const mountWith = (switches?: Record<string, 'on' | 'off'>): ReturnType<typeof renderEditor> => {
      const llm = openCodeLlmNamespace({ schema: realGatewaySchema })
      const plugin = openCodeNamespace({
        revision: 9,
        value: {
          opencodeSession: { providers: { provider: { models: { 'model-a': true } } } },
          subagentEffort: 'medium',
          compaction: { thresholdRatio: 0.6, retainRatio: 0.16, models: {} },
          subagentModel: { provider: '', model: '' },
          profiles: {},
          autoBackup: { kind: 'dsh-thinking-effort/config-snapshot', version: 1, createdAt: '', pluginVersion: '', sourceProfile: 'unknown', sections: {} },
        },
      })
      return renderEditor({
        namespaces: [plugin],
        describe: async () => ({ ok: true, value: { namespaces: [llm, plugin] } }),
        compatibilityProfile: 'modern',
        ...(switches === undefined ? {} : { switches }),
      })
    }

    it('renders the OpenCode controls only while that row is on', async () => {
      const on = mountWith(switchesWith('opencode', true))
      await settle()
      openFirstModel(on.container)
      expect(on.container.textContent).toContain(text('opencodeSessionHeaderTitle'))
      on.unmount()

      const off = mountWith(switchesWith('opencode', false))
      await settle()
      openFirstModel(off.container)
      expect(off.container.textContent).not.toContain(text('opencodeSessionHeaderTitle'))
      off.unmount()
    })

    it('renders the subagent card only while that row is on', async () => {
      const on = mountWith(switchesWith('subagent', true))
      await settle()
      expect(on.container.textContent).toContain(text('subagentCardTitle'))
      on.unmount()

      const off = mountWith(switchesWith('subagent', false))
      await settle()
      expect(off.container.textContent).not.toContain(text('subagentCardTitle'))
      off.unmount()
    })

    it('renders the compaction card only while that row is on', async () => {
      const open = mountWith(switchesWith('compaction', true))
      await settle()
      openFirstModel(open.container)
      expect(open.container.textContent).toContain(text('compactionSectionTitle'))
      open.unmount()

      const closed = mountWith(switchesWith('compaction', false))
      await settle()
      openFirstModel(closed.container)
      expect(closed.container.textContent).not.toContain(text('compactionSectionTitle'))
      closed.unmount()
    })

    it.each([
      ['opencode', 'opencodeSessionHeaderTitle'],
      ['compaction', 'compactionSectionTitle'],
      ['subagent', 'subagentCardTitle'],
      ['migration', 'legacyMigrationRescan'],
    ] as const)('updates the %s UI while the page stays open', async (key, label) => {
    // The defect this covers: the panel used to read the switches once at
    // mount, so turning a row off in the plugin page only took effect after a
    // full page refresh. A store the component subscribes to is what fixes it,
    // and this is the only test that proves the subscription is live rather
    // than sampled once.
    const plugin = withPluginSection({ revision: 9 })
    const llm = openCodeLlmNamespace({ schema: realGatewaySchema })
    let current: Record<string, 'on' | 'off'> = switchesWith(key, true)
    const listeners = new Set<() => void>()
    const liveStore = {
      getSnapshot: () => current,
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    }
    const view = renderEditor({
      namespaces: [plugin, llm],
      describe: async () => ({ ok: true, value: { namespaces: [llm, plugin] } }),
      compatibilityProfile: 'modern',
      liveStore,
    })
    await settle()
    openFirstModel(view.container)
    expect(view.container.textContent).toContain(text(label))

    act(() => {
      current = switchesWith(key, false)
      for (const listener of listeners) listener()
    })
    await settle()
    expect(view.container.textContent).not.toContain(text(label))
    expect(view.container.querySelector('[data-scope="component-switch-refresh"]')).toBeNull()

    act(() => {
      current = switchesWith(key, true)
      for (const listener of listeners) listener()
    })
    await settle()
    expect(view.container.textContent).toContain(text(label))
    view.unmount()
  })

  it('asks the entry to re-read once when the panel mounts', async () => {
    // The read is what discovers a change, so it must run once per visit — not
    // per render, which would poll the Host on every keystroke.
    const onMounted = vi.fn()
    const view = renderEditor({
      namespaces: [withPluginSection({ revision: 9 }), openCodeLlmNamespace({ schema: realGatewaySchema })],
      describe: async () => ({ ok: true, value: { namespaces: [] } }),
      compatibilityProfile: 'modern',
      onMounted,
    })
    await settle()
    expect(onMounted).toHaveBeenCalledTimes(1)
    view.unmount()
  })

  it('renders nothing at all when the panel row itself is off', async () => {
    // The editor also honors the switch when mounted on its own.
    const view = mountWith({ ...switchesWith('opencode', true), settings: 'off', opencode: 'off', compaction: 'off', subagent: 'off' })
    await settle()
    expect(view.container.textContent).toBe('')
    expect(view.container.querySelector('[data-scope="component-switch-refresh"]')).toBeNull()
    view.unmount()
  })

  it('lists every locale the host exposes, including languages added after the original four', async () => {
    const view = renderEditor({ locales: ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'] })
    await settle()
    const select = view.container.querySelector('select') as HTMLSelectElement
    expect([...select.options].map(option => option.value)).toEqual(['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'])
    expect(select.options[3]?.textContent).toBe('es')
    view.unmount()
  })

  it('defaults every switch to on, so a standalone mount keeps its controls', async () => {
      // An older client bundle, or a host whose inventory read failed, passes no
      // `parts` at all. Hiding working controls there would be worse than showing
      // one whose switch may be stale.
      const view = mountWith()
      await settle()
      expect(view.container.textContent).toContain(text('subagentCardTitle'))
      openFirstModel(view.container)
      expect(view.container.textContent).toContain(text('opencodeSessionHeaderTitle'))
      expect(view.container.textContent).toContain(text('compactionSectionTitle'))
      view.unmount()
    })
  })
})

/**
 * The bundle ships seven Loader rows but ONE browser artifact, so a row the
 * profile switched off still loads this code. Without the switch check the panel
 * keeps rendering cards whose host half is not mounted — the OpenCode card would
 * offer a header format for a feature that is not injecting anything.
 *
 * `parts` is how the client entry hands the Host's answer down. These tests pin
 * that each card disappears with its own row and comes back when it is on,
 * because a gate that never closes is indistinguishable from no gate at all.
 */
