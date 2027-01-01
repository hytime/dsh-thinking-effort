/**
 * Composer effort controls rendered inside DSH's native model menu. The menu
 * contributes one root option and a keyed detail pane; this module owns only
 * reasoning-effort presentation and selection, never model selection.
 */
import {
  createElement, useEffect, useLayoutEffect, useRef, useSyncExternalStore,
} from 'react'
import type { ChangeEvent, CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import type { Translation } from '@hytime/dsh-plugin-kit'
import css from './slider.module.css'

/**
 * Local minimal mirror of the official catalog shapes
 * (deepseek-harness packages/api/session-controller/src/types.ts:104-123).
 * The official type package is intentionally not a dependency; runtime values
 * reach this component only through the single seam assertion in `index.ts`.
 */
export interface ModelReasoningEffort {
  readonly id: string
  readonly name: string
  readonly description?: string
}

export interface ModelReasoning {
  readonly efforts: readonly ModelReasoningEffort[]
  readonly defaultEffort?: string
}

export interface ModelCatalogModel {
  readonly id: string
  readonly name: string
  readonly description?: string
  readonly reasoning?: ModelReasoning
}

export interface ModelProviderGroup {
  readonly id: string
  readonly name: string
  readonly models: readonly ModelCatalogModel[]
}

export interface ModelSelection {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

export type ModelDirectoryStatus = 'idle' | 'loading' | 'ready' | 'selecting' | 'error'

export interface ModelCatalogFailure {
  readonly id: string
  readonly name: string
  readonly message: string
}

export interface ModelDirectoryState {
  readonly current: ModelSelection | null
  readonly routable: boolean | null
  readonly groups: readonly ModelProviderGroup[]
  readonly failures: readonly ModelCatalogFailure[]
  readonly status: ModelDirectoryStatus
  readonly error: string | null
  /**
   * The selection the host has accepted but not yet confirmed, present on the
   * official directory store. Optional because the plugin also runs against
   * directory builds that predate it, and absent there is not an error.
   */
  readonly pending?: ModelSelection | null
}

/** Read face of the shared per-session directory store (uSES-compatible). */
export interface SliderDirectory {
  getSnapshot(): ModelDirectoryState
  subscribe(fn: () => void): () => void
}

/** Injected directory face shared by the native menu entry and its pane. */
export interface EffortDirectoryProps {
  readonly directory: SliderDirectory
}

export interface SliderProps extends EffortDirectoryProps {
  readonly load?: () => void
  readonly select?: (selection: ModelSelection) => Promise<boolean>
  readonly locked?: boolean
  readonly t: Translation
}

export interface EffortMenuItemProps extends EffortDirectoryProps {
  readonly locked?: boolean
  readonly openPane: (pane: { key: string; title: string }) => void
  readonly t: Translation
}

/** Registration key shared by the native model menu entry and its detail pane. */
export const EFFORT_PANE_KEY = 'thinking-effort-slider'

const EMPTY_EFFORTS: readonly ModelReasoningEffort[] = []
const RANGE_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Home', 'End', 'PageUp', 'PageDown',
])

/** Whether two host selections identify the same pending change. */
function sameSelection(
  a: ModelSelection | null | undefined,
  b: ModelSelection | null | undefined,
): boolean {
  return a != null && b != null
    && a.provider === b.provider
    && a.model === b.model
    && a.reasoningEffort === b.reasoningEffort
}

/** Resolve the current selection back to its catalog model entry. */
function currentModelOf(state: ModelDirectoryState): ModelCatalogModel | undefined {
  if (state.current === null) return undefined
  for (const group of state.groups) {
    for (const model of group.models) {
      if (group.id === state.current.provider && model.id === state.current.model) return model
    }
  }
  return undefined
}

interface EffortView {
  readonly current: ModelSelection | null
  readonly efforts: readonly ModelReasoningEffort[]
  readonly effortIndex: number
  readonly effectiveEffort: string | undefined
  readonly unknownEffort: boolean
  readonly offersModelDefault: boolean
  readonly followingModelDefault: boolean
  readonly currentEffortLabel: string
}

/**
 * DSH's native model menu hides `off` for its own routes unless the model
 * explicitly defaults to it. The slider replaces that row, so it mirrors the
 * same policy instead of exposing an option the native menu withheld.
 */
const OFF_HIDDEN_PROVIDERS: ReadonlySet<string> = new Set(['deepseek-account', 'deepseek-official'])

/** Derive the effective effort position from the host-resolved directory. */
function effortViewOf(state: ModelDirectoryState, t: Translation): EffortView {
  const current = state.current
  const reasoning = currentModelOf(state)?.reasoning
  const allEfforts = reasoning?.efforts ?? EMPTY_EFFORTS
  const hidesOff = current !== null && OFF_HIDDEN_PROVIDERS.has(current.provider)
  const efforts = hidesOff
    ? allEfforts.filter(effort => effort.id !== 'off' || effort.id === reasoning?.defaultEffort)
    : allEfforts
  // `pending` is the selection the host has already accepted, so it is the
  // honest position of a drag in progress; `current` only catches up once the
  // host answers. A directory without it falls through to `current`.
  const effectiveEffort = (state.pending ?? current)?.reasoningEffort ?? reasoning?.defaultEffort
  const effortIndex = efforts.findIndex(({ id }) => id === effectiveEffort)
  const rangeEffort = efforts[effortIndex]
  const unknownEffort = effectiveEffort !== undefined && effortIndex < 0
  const offersModelDefault = efforts.length > 0 && reasoning?.defaultEffort === undefined
  const followingModelDefault = current !== null
    && current.reasoningEffort === undefined
    && reasoning?.defaultEffort === undefined
  const currentEffortLabel = followingModelDefault
    ? t('seatFollowDefault')
    : unknownEffort
      ? effectiveEffort!
      : rangeEffort?.name ?? t('seatNoEfforts')
  return {
    current, efforts, effortIndex, effectiveEffort, unknownEffort,
    offersModelDefault, followingModelDefault, currentEffortLabel,
  }
}

/**
 * Native model-menu root entry. It is one ordinary menu row and opens the
 * plugin-owned pane; it never selects or renders models itself.
 */
export function EffortMenuItem({ directory, locked = false, openPane, t }: EffortMenuItemProps): ReactNode {
  const state = useSyncExternalStore(
    (fn) => directory.subscribe(fn),
    () => directory.getSnapshot(),
  )
  const itemRef = useRef<HTMLButtonElement | null>(null)
  const view = effortViewOf(state, t)
  const effortCount = view.efforts.length

  /**
   * The shipped ModelSelect hard-codes its effort row before the options slot,
   * so hiding it is the only way to present one reasoning control. Mark the
   * exact native row and remove it from the native keyboard query as well:
   * `display:none` alone would leave the row in the menu's focusable item list.
   * Cleanup restores the original attributes when the plugin switch turns off.
   */
  useLayoutEffect(() => {
    if (effortCount === 0) return
    const item = itemRef.current
    const menu = item?.closest<HTMLElement>('[data-model-menu]')
    if (item === null || menu === null || menu === undefined) return
    const nativeRows = Array.from(menu.children).filter((child): child is HTMLButtonElement => (
      child instanceof HTMLButtonElement
      && child.getAttribute('role') === 'menuitem'
      && !child.hasAttribute('data-model-menu-pane')
    ))
    const nativeEffort = nativeRows[1]
    if (nativeEffort === undefined || nativeEffort === item) return

    const wasDisabled = nativeEffort.disabled
    const previousAriaHidden = nativeEffort.getAttribute('aria-hidden')
    const hadFocus = document.activeElement === nativeEffort
    nativeEffort.setAttribute('data-te-native-effort-hidden', 'true')
    nativeEffort.disabled = true
    nativeEffort.setAttribute('aria-hidden', 'true')
    if (hadFocus) {
      const target = !item.disabled
        ? item
        : menu.querySelector<HTMLButtonElement>('button[role="menuitem"]:not([disabled])')
      target?.focus({ preventScroll: true })
    }
    return () => {
      nativeEffort.removeAttribute('data-te-native-effort-hidden')
      nativeEffort.disabled = wasDisabled
      if (previousAriaHidden === null) nativeEffort.removeAttribute('aria-hidden')
      else nativeEffort.setAttribute('aria-hidden', previousAriaHidden)
    }
  }, [effortCount])

  if (view.efforts.length === 0) return null
  const title = t('seatReasoningLabel')
  return createElement(
    'button',
    {
      type: 'button',
      role: 'menuitem',
      ref: itemRef,
      className: css.menuItem,
      'data-seat-menu-item': 'true',
      'data-model-menu-pane': EFFORT_PANE_KEY,
      disabled: locked,
      onClick: () => { openPane({ key: EFFORT_PANE_KEY, title }) },
    },
    [
      createElement('span', { className: css.menuLabel, key: 'label' }, title),
      createElement('span', { className: css.menuValue, key: 'value' }, view.currentEffortLabel),
      createElement('span', { className: css.menuChevron, key: 'chevron', 'aria-hidden': true }),
    ],
  )
}

/**
 * Detail pane content. The native model menu owns the popup, escape handling,
 * lock state and focus return; this component only renders and changes effort.
 */
export function Slider({ directory, load, select, locked = false, t }: SliderProps): ReactNode {
  const state = useSyncExternalStore(
    (fn) => directory.subscribe(fn),
    () => directory.getSnapshot(),
  )
  const rootRef = useRef<HTMLDivElement | null>(null)
  const rangeRef = useRef<HTMLInputElement | null>(null)
  const submittedSelectionRef = useRef<ModelSelection | null>(null)
  const previousRangeBusyRef = useRef<boolean | null>(null)
  const view = effortViewOf(state, t)
  const {
    current, efforts, effortIndex, effectiveEffort, unknownEffort,
    offersModelDefault, followingModelDefault, currentEffortLabel,
  } = view
  const positions = [
    ...unknownEffort
      ? [{ key: 'unknown', label: effectiveEffort!, isDefault: false, isUnknown: true, reasoningEffort: effectiveEffort }]
      : [],
    ...offersModelDefault
      ? [{ key: 'default', label: t('seatDefaultTick'), isDefault: true, isUnknown: false, reasoningEffort: undefined }]
      : [],
    ...efforts.map(effort => ({
      key: effort.id, label: effort.name, isDefault: false, isUnknown: false, reasoningEffort: effort.id,
    })),
  ]
  const maxPosition = positions.length - 1
  const defaultOffset = unknownEffort ? 1 : 0
  const effortOffset = defaultOffset + (offersModelDefault ? 1 : 0)
  const rangeValue = unknownEffort
    ? 0
    : effortIndex >= 0
      ? effortIndex + effortOffset
      : 0
  const activePosition = unknownEffort
    ? 0
    : followingModelDefault && offersModelDefault
      ? defaultOffset
      : effortIndex >= 0
        ? effortIndex + effortOffset
        : -1
  const hasDirectoryError = state.status === 'error' && state.error !== null
  /**
   * The native menu computes its `locked` prop from `locked || pending !== null`
   * over this same directory. Its lock is therefore true during the slider's
   * own in-flight selection; disabling the range then would cut a drag after
   * its first step. The directory already generations selections and applies
   * only the newest answer, so ignore the host lock only while the pending
   * selection is the one this slider submitted.
   */
  const ownPending = sameSelection(state.pending, submittedSelectionRef.current)
  const externallyLocked = locked && !ownPending
  const rangeBusy = externallyLocked || select === undefined
  const rangeProgress = maxPosition > 0 && activePosition >= 0
    ? `${(activePosition / maxPosition) * 100}%`
    : '0%'

  useEffect(() => {
    load?.()
  }, [])

  useEffect(() => {
    if (state.pending == null) submittedSelectionRef.current = null
  }, [state.pending])

  // The native menu closes on Tab and owns focus return. If the host locks the
  // composer while the range is focused, keep keyboard events inside the pane
  // (the root is programmatically focusable, never a Tab stop) instead of
  // letting a disabled range drop focus to the document body. On release,
  // return focus to the range only if the pane root still owns it.
  useLayoutEffect(() => {
    const wasBusy = previousRangeBusyRef.current
    previousRangeBusyRef.current = rangeBusy
    if (wasBusy === null) return
    if (rangeBusy && !wasBusy) {
      const active = document.activeElement
      if (active === rangeRef.current || active === document.body) {
        rootRef.current?.focus({ preventScroll: true })
      }
    } else if (!rangeBusy && wasBusy && document.activeElement === rootRef.current) {
      rangeRef.current?.focus({ preventScroll: true })
    }
  }, [rangeBusy])

  const submit = (selection: ModelSelection): void => {
    if (externallyLocked || select === undefined) return
    submittedSelectionRef.current = selection
    const pending = select(selection)
    const settle = (): void => {
      if (submittedSelectionRef.current === selection && directory.getSnapshot().pending == null) {
        submittedSelectionRef.current = null
      }
    }
    void pending.then(settle, settle)
  }

  const onRangeKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    // The native root menu consumes ArrowUp/ArrowDown for row traversal. Range
    // keys must stay on the input; Escape and Tab still bubble to the menu.
    if (RANGE_KEYS.has(event.key)) event.stopPropagation()
  }

  const onRangeChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (current === null) return
    const position = positions[Number(event.currentTarget.value)]
    if (position === undefined) return
    if (position.isDefault) {
      submit({ provider: current.provider, model: current.model })
      return
    }
    if (position.reasoningEffort === undefined) return
    submit({ provider: current.provider, model: current.model, reasoningEffort: position.reasoningEffort })
  }

  if (efforts.length === 0) {
    return createElement(
      'div',
      { className: hasDirectoryError ? css.error : css.empty, 'data-seat-pane': 'true' },
      hasDirectoryError
        ? t('seatError', { message: state.error })
        : t('seatNoEfforts'),
    )
  }

  const header = createElement(
    'div',
    { className: css.header, 'data-seat-reasoning': 'true', key: 'header' },
    createElement('span', { className: css.headerLabel }, t('seatReasoningLabel')),
    createElement('span', { className: css.currentEffort }, currentEffortLabel),
  )

  const content = [
    createElement(
      'div',
      { className: css.rangeWrap, 'data-seat-range': 'true', key: 'range' },
      createElement(
        'div',
        { className: css.rangeTrack, style: { '--range-progress': rangeProgress } as CSSProperties, 'aria-hidden': true },
        createElement('span', { className: css.rangeFill }),
        createElement(
          'span',
          { className: css.rangePips },
          ...positions.map((position, index) => createElement('span', {
            className: index === activePosition ? `${css.rangePip} ${css.activePip}` : css.rangePip,
            key: position.key,
            style: { left: `${(index / Math.max(maxPosition, 1)) * 100}%` },
          })),
        ),
      ),
      createElement('input', {
        className: css.range,
        ref: rangeRef,
        'data-seat-input': 'true',
        ...followingModelDefault ? { 'data-seat-unset': 'true' } : {},
        type: 'range',
        min: 0,
        max: maxPosition,
        step: 1,
        value: rangeValue,
        disabled: rangeBusy,
        autoFocus: !rangeBusy,
        'aria-label': t('seatSliderLabel'),
        'aria-valuetext': currentEffortLabel,
        onChange: onRangeChange,
        onKeyDown: onRangeKeyDown,
      }),
    ),
    createElement(
      'div',
      { className: css.scale, 'data-seat-scale': 'true', key: 'scale' },
      ...positions.map((position, index) => createElement(
        'span',
        {
          className: index === activePosition ? `${css.tick} ${css.activeTick}` : css.tick,
          ...index === activePosition ? { 'data-seat-active': 'true' } : {},
          ...position.isDefault ? { 'data-seat-default-position': 'true' } : {},
          ...position.isUnknown ? { 'data-seat-unknown-position': 'true' } : {},
          key: position.key,
          // Same fraction the pips use, so a label sits under its own pip.
          style: { left: `${(index / Math.max(maxPosition, 1)) * 100}%` },
        },
        position.label,
      )),
    ),
    hasDirectoryError
      ? createElement('div', { className: css.error, 'data-seat-select-error': 'true', key: 'error' }, t('seatErrorAction', { message: state.error }))
      : null,
  ]

  return createElement(
    'div',
    {
      className: css.root,
      ref: rootRef,
      role: 'group',
      'aria-label': t('seatSliderLabel'),
      tabIndex: -1,
      'data-seat-pane': 'true',
    },
    header,
    ...content,
  )
}
