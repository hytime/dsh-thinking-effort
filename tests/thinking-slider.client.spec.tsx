// @vitest-environment jsdom
import { act, createElement, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { EFFORT_PANE_KEY, EffortMenuItem, Slider } from '../packages/composer/src/thinking-slider/slider.js'
import { createModelDirectoryFaceResolver } from '@hytime/dsh-plugin-kit'
import type { ClientContext } from '@hytime/dsh-plugin-kit'
import type { EffortMenuItemProps, ModelDirectoryState, SliderProps } from '../packages/composer/src/thinking-slider/slider.js'

const dictionary: Record<string, string> = {
  seatNoEfforts: '当前模型未提供推理档位',
  seatError: '模型目录加载失败：{message}',
  seatFollowDefault: '跟随模型默认',
  seatDefaultTick: '默认',
  seatSliderLabel: '推理档位',
  seatReasoningLabel: '推理等级',
  seatErrorAction: '模型操作失败：{message}',
}

const t = (key: string, params?: Record<string, unknown>): string => {
  const value = dictionary[key] ?? `{{${key}}}`
  return value.replace(/\{(\w+)\}/g, (_match: string, name: string) => String(params?.[name] ?? `{${name}}`))
}

function setRangeValue(input: HTMLInputElement, value: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const reasoning = {
  efforts: [
    { id: 'off', name: 'Off' },
    { id: 'high', name: 'High' },
    { id: 'max', name: 'Max', description: 'Largest budget' },
  ],
  defaultEffort: 'high',
}

function state(overrides: Partial<ModelDirectoryState> = {}): ModelDirectoryState {
  return {
    current: { provider: 'opencode-go', model: 'deepseek-v4-flash' },
    routable: true,
    groups: [{
      id: 'opencode-go',
      name: 'DeepSeek',
      models: [{
        id: 'deepseek-v4-flash',
        name: 'DeepSeek-V4-Flash',
        description: 'Fast catalog description',
        reasoning,
      }],
    }],
    failures: [],
    status: 'ready',
    error: null,
    ...overrides,
  }
}

function renderSlider(props: SliderProps) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => {
    root.render(createElement(Slider, props))
  })
  return { container, root }
}

/**
 * The native ModelSelect passes `locked || pending !== null` into its pane.
 * Reproduce that host wiring so the slider is tested with the same prop it
 * receives in the real menu while its own selection is pending.
 */
function HostLockedSlider({ directory, select, t }: Pick<SliderProps, 'directory' | 'select' | 't'>) {
  const snapshot = useSyncExternalStore(
    (fn) => directory.subscribe(fn),
    () => directory.getSnapshot(),
  )
  return createElement(Slider, {
    directory,
    select,
    t,
    locked: snapshot.pending !== null && snapshot.pending !== undefined,
  })
}

function renderHostLockedSlider(props: Pick<SliderProps, 'directory' | 'select' | 't'>) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => {
    root.render(createElement(HostLockedSlider, props))
  })
  return { container, root }
}

function renderMenuItem(props: EffortMenuItemProps) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => {
    root.render(createElement(EffortMenuItem, props))
  })
  return { container, root }
}

/**
 * Minimal native model-menu root in the shipped DOM order: native model row,
 * native effort row, then slot options. The plugin entry is rendered as a
 * sibling of the native rows, as it is through the real menu's options slot.
 */
function NativeModelMenu(
  props: EffortMenuItemProps & { readonly includePlugin?: boolean },
) {
  const { directory, t, openPane, includePlugin = true } = props
  return createElement(
    'div',
    { role: 'menu', 'data-model-menu': '' },
    createElement('button', { type: 'button', role: 'menuitem', 'data-native-row': 'model' }, '模型'),
    createElement('button', { type: 'button', role: 'menuitem', 'data-native-row': 'effort' }, '推理等级'),
    createElement('button', { type: 'button', role: 'menuitem', 'data-model-menu-pane': 'agent-team' }, '智能体团队协作'),
    includePlugin ? createElement(EffortMenuItem, { directory, openPane, t }) : null,
  )
}

function renderNativeMenu(props: EffortMenuItemProps & { readonly includePlugin?: boolean }) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => {
    root.render(createElement(NativeModelMenu, props))
  })
  return { container, root }
}

function dispose(root: ReturnType<typeof createRoot>, container: HTMLDivElement): void {
  act(() => root.unmount())
  container.remove()
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('effort menu entry', () => {
  it('hides the native effort row while mounted and removes it from keyboard navigation', () => {
    const directory = createSnapshotStore(state())
    const { container, root } = renderNativeMenu({ directory, t, openPane: vi.fn() })
    const menu = container.querySelector('[data-model-menu]') as HTMLDivElement
    const model = menu.querySelector('[data-native-row="model"]') as HTMLButtonElement
    const nativeEffort = menu.querySelector('[data-native-row="effort"]') as HTMLButtonElement
    const team = menu.querySelector('[data-model-menu-pane="agent-team"]') as HTMLButtonElement
    const plugin = menu.querySelector('[data-seat-menu-item]') as HTMLButtonElement

    expect(nativeEffort.hasAttribute('data-te-native-effort-hidden')).toBe(true)
    expect(nativeEffort.disabled).toBe(true)
    expect(nativeEffort.getAttribute('aria-hidden')).toBe('true')
    expect(model.disabled).toBe(false)
    expect(model.hasAttribute('data-te-native-effort-hidden')).toBe(false)
    expect(team.disabled).toBe(false)
    expect(plugin.disabled).toBe(false)
    expect(plugin.hasAttribute('data-te-native-effort-hidden')).toBe(false)

    // Mirror the native ModelSelect moveFocus query so a visually hidden row
    // cannot become a dead keyboard stop.
    const focusable = Array.from(menu.querySelectorAll<HTMLButtonElement>(
      'button[role="menuitem"]:not([disabled]), button[role="menuitemradio"]:not([disabled]), button[role="switch"]:not([disabled])',
    )).map(button => button.dataset.nativeRow ?? (button === plugin ? 'plugin' : button.dataset.modelMenuPane))
    expect(focusable).toEqual(['model', 'agent-team', 'plugin'])

    // State updates while open keep the native row hidden.
    act(() => {
      directory.set(state({ status: 'selecting', pending: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' } }))
    })
    expect(nativeEffort.disabled).toBe(true)
    expect(nativeEffort.hasAttribute('data-te-native-effort-hidden')).toBe(true)

    dispose(root, container)
  })

  it('restores the native effort row when the plugin entry unmounts', () => {
    const directory = createSnapshotStore(state())
    const props = { directory, t, openPane: vi.fn() }
    const { container, root } = renderNativeMenu(props)
    const nativeEffort = container.querySelector('[data-native-row="effort"]') as HTMLButtonElement
    expect(nativeEffort.disabled).toBe(true)

    act(() => { root.render(createElement(NativeModelMenu, { ...props, includePlugin: false })) })
    expect(nativeEffort.disabled).toBe(false)
    expect(nativeEffort.hasAttribute('data-te-native-effort-hidden')).toBe(false)
    expect(nativeEffort.hasAttribute('aria-hidden')).toBe(false)
    expect(nativeEffort.textContent).toBe('推理等级')

    act(() => { root.render(createElement(NativeModelMenu, { ...props, includePlugin: true })) })
    expect(nativeEffort.disabled).toBe(true)
    expect(nativeEffort.hasAttribute('data-te-native-effort-hidden')).toBe(true)
    dispose(root, container)
  })

  it('moves focus off the native effort row when the plugin entry takes over', () => {
    const directory = createSnapshotStore(state())
    const props = { directory, t, openPane: vi.fn() }
    const { container, root } = renderNativeMenu({ ...props, includePlugin: false })
    const nativeEffort = container.querySelector('[data-native-row="effort"]') as HTMLButtonElement
    act(() => { nativeEffort.focus() })
    expect(document.activeElement).toBe(nativeEffort)

    act(() => { root.render(createElement(NativeModelMenu, { ...props, includePlugin: true })) })
    const plugin = container.querySelector('[data-seat-menu-item]') as HTMLButtonElement
    expect(document.activeElement).toBe(plugin)
    expect(nativeEffort.disabled).toBe(true)
    dispose(root, container)
  })

  it('shows the current effort and opens the plugin slider pane', () => {
    const openPane = vi.fn()
    const directory = createSnapshotStore(state())
    const { container, root } = renderMenuItem({ directory, t, openPane })

    const item = container.querySelector('[data-seat-menu-item]') as HTMLButtonElement
    expect(item).not.toBeNull()
    expect(item.type).toBe('button')
    expect(item.getAttribute('role')).toBe('menuitem')
    expect(item.dataset.modelMenuPane).toBe(EFFORT_PANE_KEY)
    expect(item.textContent).toContain('推理等级')
    expect(item.textContent).not.toContain('档位滑块')
    expect(item.textContent).toContain('High')
    expect(item.textContent).not.toContain('DeepSeek-V4-Flash')

    act(() => { item.click() })
    expect(openPane).toHaveBeenCalledWith({ key: EFFORT_PANE_KEY, title: '推理等级' })

    dispose(root, container)
  })

  it('reflects the accepted pending effort until the host confirms it', () => {
    const directory = createSnapshotStore(state())
    const { container, root } = renderMenuItem({ directory, t, openPane: vi.fn() })
    const item = container.querySelector('[data-seat-menu-item]') as HTMLButtonElement

    act(() => {
      directory.set(state({
        status: 'selecting',
        current: { provider: 'opencode-go', model: 'deepseek-v4-flash' },
        pending: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' },
      }))
    })
    expect(item.textContent).toContain('Max')

    act(() => {
      directory.set(state({
        current: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' },
        pending: null,
      }))
    })
    expect(item.textContent).toContain('Max')
    dispose(root, container)
  })

  it('shows the model-default caption when no explicit effort is selected', () => {
    const directory = createSnapshotStore(state({
      groups: [{
        id: 'opencode-go',
        name: 'DeepSeek',
        models: [{
          id: 'deepseek-v4-flash',
          name: 'DeepSeek-V4-Flash',
          reasoning: { efforts: reasoning.efforts },
        }],
      }],
    }))
    const { container, root } = renderMenuItem({ directory, t, openPane: vi.fn() })

    expect(container.querySelector('[data-seat-menu-item]')?.textContent).toContain('跟随模型默认')
    dispose(root, container)
  })

  it('adds no menu entry for a model without reasoning effort levels', () => {
    const directory = createSnapshotStore(state({
      groups: [{
        id: 'opencode-go',
        name: 'DeepSeek',
        models: [{ id: 'deepseek-v4-flash', name: 'DeepSeek-V4-Flash' }],
      }],
    }))
    const { container, root } = renderMenuItem({ directory, t, openPane: vi.fn() })

    expect(container.innerHTML).toBe('')
    dispose(root, container)
  })

  it('disables the entry while the native model menu is locked', () => {
    const openPane = vi.fn()
    const { container, root } = renderMenuItem({
      directory: createSnapshotStore(state()),
      t,
      locked: true,
      openPane,
    })
    const item = container.querySelector('[data-seat-menu-item]') as HTMLButtonElement

    expect(item.disabled).toBe(true)
    act(() => { item.click() })
    expect(openPane).not.toHaveBeenCalled()
    dispose(root, container)
  })
})

describe('effort slider pane', () => {
  it('renders only the configured efforts and focuses the range when enabled', () => {
    const load = vi.fn()
    const select = vi.fn().mockResolvedValue(true)
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, load, select, t })

    expect(container.querySelector('[data-seat-pane]')).not.toBeNull()
    expect(container.querySelector('[data-seat-trigger]')).toBeNull()
    expect(container.querySelector('[data-seat-panel]')).toBeNull()
    expect(container.querySelector('[data-seat-close]')).toBeNull()
    expect(container.querySelector('[data-seat-model-row]')).toBeNull()
    expect(container.querySelector('[data-seat-model-menu]')).toBeNull()
    expect(container.querySelector('[data-seat-model-select]')).toBeNull()
    expect(container.textContent).toContain('Off')
    expect(container.textContent).toContain('High')
    expect(container.textContent).toContain('Max')
    expect(container.textContent).not.toContain('minimal')
    expect(container.textContent).not.toContain('low')

    const range = container.querySelector('[data-seat-input]') as HTMLInputElement
    expect(load).toHaveBeenCalledTimes(1)
    expect(range.type).toBe('range')
    expect(range.min).toBe('0')
    expect(range.max).toBe('2')
    expect(range.value).toBe('1')
    expect(range.disabled).toBe(false)
    expect(range.getAttribute('aria-label')).toBe('推理档位')
    expect(range.getAttribute('aria-valuetext')).toBe('High')
    expect(container.querySelector('[data-seat-active]')?.textContent).toBe('High')
    expect(document.activeElement).toBe(range)

    dispose(root, container)
  })

  it('leaves focus on the native menu surface when the range is disabled', () => {
    const menuSurface = document.createElement('div')
    menuSurface.tabIndex = -1
    document.body.append(menuSurface)
    menuSurface.focus()
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, locked: true, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    expect(range.disabled).toBe(true)
    expect(document.activeElement).toBe(menuSurface)
    dispose(root, container)
  })

  it('moves focus to the pane root when an open range becomes locked', () => {
    const directory = createSnapshotStore(state())
    const props = { directory, select: vi.fn().mockResolvedValue(true), t }
    const { container, root } = renderSlider(props)
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement
    expect(document.activeElement).toBe(range)

    act(() => { root.render(createElement(Slider, { ...props, locked: true })) })

    const pane = container.querySelector('[data-seat-pane]') as HTMLDivElement
    expect(range.disabled).toBe(true)
    expect(pane.getAttribute('role')).toBe('group')
    expect(pane.getAttribute('aria-label')).toBe('推理档位')
    expect(pane.tabIndex).toBe(-1)
    expect(document.activeElement).toBe(pane)
    dispose(root, container)
  })

  it('returns focus to the range when the host lock releases', () => {
    const directory = createSnapshotStore(state())
    const props = { directory, select: vi.fn().mockResolvedValue(true), t }
    const { container, root } = renderSlider(props)
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement
    act(() => { root.render(createElement(Slider, { ...props, locked: true })) })
    const pane = container.querySelector('[data-seat-pane]') as HTMLDivElement
    expect(document.activeElement).toBe(pane)

    act(() => { root.render(createElement(Slider, { ...props, locked: false })) })
    expect(range.disabled).toBe(false)
    expect(document.activeElement).toBe(range)
    dispose(root, container)
  })

  it('does not move focus away from the native menu when initially disabled', () => {
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, locked: true, t })
    const pane = container.querySelector('[data-seat-pane]') as HTMLDivElement

    expect(document.activeElement).toBe(document.body)
    expect(document.activeElement).not.toBe(pane)
    dispose(root, container)
  })

  it('keeps range editing keys inside the control while Escape and Tab reach the native menu', () => {
    const hostKeys: string[] = []
    function HostMenu() {
      return createElement(
        'div',
        { onKeyDown: (event: { key: string }) => { hostKeys.push(event.key) } },
        createElement(Slider, {
          directory: createSnapshotStore(state()),
          select: vi.fn().mockResolvedValue(true),
          t,
        }),
      )
    }
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => { root.render(createElement(HostMenu)) })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']) {
      act(() => { range.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) })
    }
    expect(hostKeys).toEqual([])
    for (const key of ['Escape', 'Tab']) {
      act(() => { range.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) })
    }
    expect(hostKeys).toEqual(['Escape', 'Tab'])
    dispose(root, container)
  })

  it('shows the empty efforts state when the current model provides none', () => {
    const directory = createSnapshotStore(state({
      groups: [{
        id: 'opencode-go',
        name: 'DeepSeek',
        models: [{ id: 'deepseek-v4-flash', name: 'DeepSeek-V4-Flash' }],
      }],
    }))
    const { container, root } = renderSlider({ directory, t })

    expect(container.textContent).toContain('当前模型未提供推理档位')
    expect(container.querySelector('[data-seat-input]')).toBeNull()
    expect(container.textContent).not.toContain('Off')
    dispose(root, container)
  })

  it('surfaces the directory error under the error status', () => {
    const directory = createSnapshotStore(state({
      current: null,
      groups: [],
      status: 'error',
      error: 'catalog unreachable',
    }))
    const { container, root } = renderSlider({ directory, t })

    expect(container.textContent).toContain('模型目录加载失败：catalog unreachable')
    expect(container.querySelector('[data-seat-input]')).toBeNull()
    dispose(root, container)
  })

  it('submits a range change as a session selection with the matching reasoning effort', () => {
    const select = vi.fn().mockResolvedValue(true)
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, select, t })
    const input = container.querySelector('[data-seat-input]') as HTMLInputElement

    act(() => { setRangeValue(input, '2') })
    expect(select).toHaveBeenCalledWith({
      provider: 'opencode-go',
      model: 'deepseek-v4-flash',
      reasoningEffort: 'max',
    })
    dispose(root, container)
  })

  it('does not submit while the owner locks the menu', () => {
    const select = vi.fn().mockResolvedValue(true)
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, select, locked: true, t })
    const input = container.querySelector('[data-seat-input]') as HTMLInputElement

    act(() => { setRangeValue(input, '2') })
    expect(input.disabled).toBe(true)
    expect(select).not.toHaveBeenCalled()
    dispose(root, container)
  })

  it('swallows a rejected selection promise after a range change', async () => {
    const select = vi.fn().mockRejectedValue(new Error('selection rejected'))
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, select, t })

    act(() => { setRangeValue(container.querySelector('[data-seat-input]') as HTMLInputElement, '2') })
    await Promise.resolve()
    expect(select).toHaveBeenCalledTimes(1)
    dispose(root, container)
  })

  it('surfaces a failed selection through the directory error action copy', () => {
    const select = vi.fn().mockResolvedValue(false)
    const directory = createSnapshotStore(state({ status: 'selecting' }))
    const { container, root } = renderSlider({ directory, select, t })

    act(() => { setRangeValue(container.querySelector('[data-seat-input]') as HTMLInputElement, '2') })
    act(() => { directory.set(state({ status: 'error', error: 'selection rejected' })) })
    expect(container.textContent).toContain('模型操作失败：selection rejected')
    dispose(root, container)
  })

  it('keeps model-default state on the single range without adding another focus target', () => {
    const select = vi.fn().mockResolvedValue(true)
    const modelDefaultState = state({
      groups: [{
        id: 'opencode-go',
        name: 'DeepSeek',
        models: [{
          id: 'deepseek-v4-flash',
          name: 'DeepSeek-V4-Flash',
          reasoning: { efforts: reasoning.efforts },
        }],
      }],
    })
    const directory = createSnapshotStore(modelDefaultState)
    const { container, root } = renderSlider({ directory, select, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    expect(container.querySelector('[data-seat-reasoning]')?.textContent).toContain('跟随模型默认')
    expect(range.getAttribute('aria-valuetext')).toBe('跟随模型默认')
    expect(range.getAttribute('data-seat-unset')).toBe('true')
    expect(range.max).toBe('3')
    expect(range.value).toBe('0')
    const defaultTick = container.querySelector('[data-seat-default-position]')
    expect(defaultTick?.textContent).toBe('默认')
    expect(defaultTick?.getAttribute('data-seat-active')).toBe('true')
    // The native menu intercepts Tab inside a detail pane, so a second
    // focusable control here would be unreachable from the keyboard. The
    // model-default state is therefore the range's first position.
    expect(container.querySelectorAll('button')).toHaveLength(0)

    act(() => { setRangeValue(range, '3') })
    expect(select).toHaveBeenCalledWith({
      provider: 'opencode-go',
      model: 'deepseek-v4-flash',
      reasoningEffort: 'max',
    })
    act(() => {
      directory.set({
        ...modelDefaultState,
        current: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' },
      })
    })
    act(() => { setRangeValue(range, '0') })
    expect(select).toHaveBeenLastCalledWith({
      provider: 'opencode-go',
      model: 'deepseek-v4-flash',
    })
    expect(select.mock.calls[1]?.[0]).not.toHaveProperty('reasoningEffort')
    dispose(root, container)
  })

  it('keeps the default caption out of the range labels when the model declares a default effort', () => {
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, t })

    expect(container.querySelector('[data-seat-input]')?.getAttribute('aria-valuetext')).toBe('High')
    dispose(root, container)
  })

  it('places every tick label on the same fraction as its pip', () => {
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, t })

    const ticks = [...container.querySelectorAll('[data-seat-scale] > span')]
    const pips = [...container.querySelectorAll('[data-seat-range] span span')]
    expect(ticks).toHaveLength(reasoning.efforts.length)
    expect(pips).toHaveLength(reasoning.efforts.length)
    expect(ticks.map(tick => (tick as HTMLElement).style.left))
      .toEqual(pips.map(pip => (pip as HTMLElement).style.left))
    expect((ticks[0] as HTMLElement).style.left).toBe('0%')
    expect((ticks[ticks.length - 1] as HTMLElement).style.left).toBe('100%')

    dispose(root, container)
  })

  it.each(['deepseek-official', 'deepseek-account'])('withholds Off for the %s route like the native menu', (provider) => {
    const select = vi.fn().mockResolvedValue(true)
    const directory = createSnapshotStore(state({
      current: { provider, model: 'deepseek-v4-flash' },
      groups: [{ id: provider, name: 'DeepSeek', models: [{ id: 'deepseek-v4-flash', name: 'DeepSeek-V4-Flash', reasoning }] }],
    }))
    const { container, root } = renderSlider({ directory, select, t })
    const labels = [...container.querySelectorAll('[data-seat-scale] > span')].map(node => node.textContent)
    expect(labels).toEqual(['High', 'Max'])
    expect(container.textContent).not.toContain('Off')
    dispose(root, container)
  })

  it('offers Off on a hidden provider when Off itself is the model default', () => {
    const directory = createSnapshotStore(state({
      current: { provider: 'deepseek-official', model: 'deepseek-v4-flash' },
      groups: [{
        id: 'deepseek-official',
        name: 'DeepSeek',
        models: [{
          id: 'deepseek-v4-flash',
          name: 'DeepSeek-V4-Flash',
          reasoning: { efforts: reasoning.efforts, defaultEffort: 'off' },
        }],
      }],
    }))
    const { container, root } = renderSlider({ directory, t })
    const labels = [...container.querySelectorAll('[data-seat-scale] > span')].map(node => node.textContent)
    expect(labels).toEqual(['Off', 'High', 'Max'])
    dispose(root, container)
  })

  it('keeps an unknown current effort as its own active position and can still choose Default', () => {
    const select = vi.fn().mockResolvedValue(true)
    const directory = createSnapshotStore(state({
      current: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'legacy' },
      groups: [{
        id: 'opencode-go',
        name: 'DeepSeek',
        models: [{
          id: 'deepseek-v4-flash',
          name: 'DeepSeek-V4-Flash',
          reasoning: { efforts: [{ id: 'off', name: 'Off' }, { id: 'high', name: 'High' }] },
        }],
      }],
    }))
    const { container, root } = renderSlider({ directory, select, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement
    const unknown = container.querySelector('[data-seat-unknown-position]')
    expect([...container.querySelectorAll('[data-seat-scale] > span')].map(node => node.textContent))
      .toEqual(['legacy', '默认', 'Off', 'High'])
    expect(unknown?.textContent).toBe('legacy')
    expect(unknown?.getAttribute('data-seat-active')).toBe('true')
    expect(range.value).toBe('0')
    expect(range.getAttribute('aria-valuetext')).toBe('legacy')

    act(() => { setRangeValue(range, '3') })
    expect(select).toHaveBeenLastCalledWith({
      provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'high',
    })
    act(() => { setRangeValue(range, '1') })
    expect(select).toHaveBeenLastCalledWith({ provider: 'opencode-go', model: 'deepseek-v4-flash' })
    dispose(root, container)
  })

  it('keeps an unknown current effort coherent when the model has a fixed default', () => {
    const directory = createSnapshotStore(state({
      current: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'legacy' },
    }))
    const { container, root } = renderSlider({ directory, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement
    expect([...container.querySelectorAll('[data-seat-scale] > span')].map(node => node.textContent))
      .toEqual(['legacy', 'Off', 'High', 'Max'])
    expect(range.value).toBe('0')
    expect(container.querySelector('[data-seat-unknown-position]')?.getAttribute('data-seat-active')).toBe('true')
    expect(range.getAttribute('aria-valuetext')).toBe('legacy')
    dispose(root, container)
  })
})

describe('continuous range dragging', () => {
  /**
   * The official ModelDirectory sets `status = 'selecting'` synchronously at
   * the top of its async `select()`, before the first await. Disabling the
   * range for that status would stop the rest of a drag after one step. The
   * service already takes a generation per selection and applies only the
   * newest response, so the range stays enabled while that request is pending.
   */
  it('stays draggable while a selection is still in flight', () => {
    const select = vi.fn(() => new Promise<boolean>(() => {}))
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, select, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    act(() => { setRangeValue(range, '2') })
    act(() => {
      directory.set(state({
        status: 'selecting',
        pending: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' },
      }))
    })

    expect(range.disabled).toBe(false)
    act(() => { setRangeValue(range, '0') })
    expect(select).toHaveBeenCalledTimes(2)
    expect(select).toHaveBeenLastCalledWith({
      provider: 'opencode-go',
      model: 'deepseek-v4-flash',
      reasoningEffort: 'off',
    })
    dispose(root, container)
  })

  it('stays draggable when the native host mirrors its pending state into locked', () => {
    const select = vi.fn(() => new Promise<boolean>(() => {}))
    const directory = createSnapshotStore(state())
    const { container, root } = renderHostLockedSlider({ directory, select, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    act(() => { setRangeValue(range, '2') })
    act(() => {
      directory.set(state({
        status: 'selecting',
        pending: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' },
      }))
    })

    expect(range.disabled).toBe(false)
    act(() => { setRangeValue(range, '0') })
    expect(select).toHaveBeenCalledTimes(2)
    expect(select).toHaveBeenLastCalledWith({
      provider: 'opencode-go',
      model: 'deepseek-v4-flash',
      reasoningEffort: 'off',
    })
    dispose(root, container)
  })

  it('reads the position from the pending selection until the host confirms it', () => {
    const select = vi.fn(() => new Promise<boolean>(() => {}))
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, select, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    act(() => { setRangeValue(range, '2') })
    act(() => {
      directory.set(state({
        status: 'selecting',
        pending: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' },
      }))
    })

    expect((directory.getSnapshot().current as { reasoningEffort?: string }).reasoningEffort).toBeUndefined()
    expect(range.value).toBe('2')
    expect(container.querySelector('[data-seat-active]')?.textContent).toBe('Max')
    expect(range.getAttribute('aria-valuetext')).toBe('Max')

    act(() => {
      directory.set(state({
        current: { provider: 'opencode-go', model: 'deepseek-v4-flash', reasoningEffort: 'max' },
      }))
    })
    expect(range.value).toBe('2')
    dispose(root, container)
  })

  it('falls back to the host value when a directory exposes no pending selection', () => {
    const directory = createSnapshotStore(state())
    const { container, root } = renderSlider({ directory, select: vi.fn().mockResolvedValue(true), t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    expect(range.value).toBe('1')
    act(() => { setRangeValue(range, '2') })
    expect(directory.getSnapshot().pending).toBeUndefined()
    dispose(root, container)
  })
})

describe('session projection gaps', () => {
  it('keeps the session effort scale and submits its model while the upstream directory falls back', async () => {
    const current = { provider: 'custom', model: 'session-model', reasoningEffort: 'high' }
    const fallback = { provider: 'custom', model: 'default-model', reasoningEffort: 'medium' }
    const efforts = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'].map(id => ({ id, name: id }))
    const raw = createSnapshotStore(state({
      current,
      pending: null,
      groups: [{
        id: 'custom',
        name: 'Custom',
        models: [
          { id: 'session-model', name: 'Session model', reasoning: { efforts } },
          { id: 'default-model', name: 'Default model', reasoning: { efforts: efforts.slice(2) } },
        ],
      }],
    }))
    const projected = createSnapshotStore<unknown>({ lastUsed: null, next: current })
    const submitted: Array<{ provider: string; model: string; reasoningEffort?: string }> = []
    const controller = {
      store: raw,
      load: async () => {},
      select: async (selection: { provider: string; model: string; reasoningEffort?: string }) => {
        submitted.push(selection)
        projected.set({ lastUsed: null, next: selection })
        raw.set({ ...raw.getSnapshot(), current: selection })
        return { ok: true }
      },
    }
    const disposers: Array<() => void> = []
    const owner = { effect: (callback: () => () => void) => { disposers.push(callback()) } }
    const binding = { session: { projections: { faceOf: () => projected } } }
    const context = {
      get: () => ({ binding: () => binding, scope: () => owner }),
      effect: owner.effect,
      on: () => {},
    } as unknown as ClientContext
    const face = createModelDirectoryFaceResolver(context, { directoryFor: () => controller })('session')
    const { container, root } = renderSlider({ ...face, t })
    const range = container.querySelector('[data-seat-input]') as HTMLInputElement

    for (let cycle = 0; cycle < 3; cycle++) {
      act(() => { projected.set({ lastUsed: null, next: null }); raw.set({ ...raw.getSnapshot(), current: fallback }) })
      expect(range.max).toBe('7')
      expect(container.querySelector('[data-seat-active]')?.textContent).toBe('high')
      act(() => { projected.set({ lastUsed: null, next: current }); raw.set({ ...raw.getSnapshot(), current }) })
    }
    act(() => { projected.set({ lastUsed: null, next: null }); raw.set({ ...raw.getSnapshot(), current: fallback }) })
    await act(async () => { setRangeValue(range, '7') })
    expect(submitted).toEqual([{ provider: 'custom', model: 'session-model', reasoningEffort: 'max' }])
    act(() => { projected.set({ lastUsed: null, next: fallback }); raw.set({ ...raw.getSnapshot(), current: fallback }) })
    expect(range.max).toBe('5')
    dispose(root, container)
    for (const cleanup of disposers) cleanup()
  })
})
