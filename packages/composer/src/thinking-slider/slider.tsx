/**
 * Composer model seat (`conversation.input.model`) renders the host-provided
 * model directory and submits discrete reasoning-effort changes through the
 * injected session-selection callback.
 */
import {
  createElement, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore,
} from 'react'
import type { ChangeEvent, CSSProperties, KeyboardEvent, ReactNode } from 'react'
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

/** Seat component props provided by the optional model-directory service. */
/**
 * Child-slot dispatch for the menu this seat owns.
 *
 * `conversation.input.model` admits ONE occupant, so whoever wins it also owns the
 * children the shipped selector used to render. Without forwarding them, every
 * entry appended to the options list stays registered with nowhere to appear.
 */
export interface SliderSlotBridge {
  /** Render the session options plugins appended to the model menu. */
  options(): ReactNode
  /** Render a keyed detail pane by its key. */
  pane(key: string): ReactNode
}

export interface SliderProps {
  readonly directory: SliderDirectory
  readonly load?: () => void
  readonly select?: (selection: ModelSelection) => Promise<boolean>
  readonly locked?: boolean
  readonly t: Translation
  /**
   * Child-slot forwarding for this menu.
   *
   * Absent when a host predates the child declarations, in which case the menu
   * simply carries no plugin options — what it did before this existed.
   */
  readonly slots?: SliderSlotBridge
}

const EMPTY_EFFORTS: readonly ModelReasoningEffort[] = []

interface ModelChoice {
  readonly key: string
  readonly provider: string
  readonly model: ModelCatalogModel
}

/**
 * The label to show for one provider group.
 *
 * The catalog's `name` is the provider's registered `displayName`, which is
 * English for every built-in route (`DeepSeek Account`), so rendering it
 * verbatim leaves a Chinese UI showing an English heading. DSH's own model menu
 * localizes the signed-in account route by id, and this mirrors that rule so
 * both menus read the same. Every other route keeps its registered name, which
 * is the user's own text for a hand-declared gateway and must not be replaced.
 */
function providerGroupLabel(group: ModelProviderGroup, t: Translation): string {
  return group.id === 'deepseek-account' ? t('providerAccount') : group.name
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

/** Build opaque option keys without treating provider/model ids as a wire format. */
function modelChoicesOf(state: ModelDirectoryState): readonly ModelChoice[] {
  const choices: ModelChoice[] = []
  state.groups.forEach((group, groupIndex) => {
    group.models.forEach((model, modelIndex) => {
      choices.push({ key: `choice:${groupIndex}:${modelIndex}`, provider: group.id, model })
    })
  })
  return choices
}

/**
 * Render the composer model seat. The expanded panel presents reasoning before
 * the model row; the compact trigger preserves both model and effort labels.
 */
export function Slider({ directory, load, select, locked = false, t, slots }: SliderProps): ReactNode {
  const state = useSyncExternalStore(
    (fn: () => void) => directory.subscribe(fn),
    () => directory.getSnapshot(),
  )
  const [open, setOpen] = useState(false)
  const [panelLeft, setPanelLeft] = useState(0)
  const [modelOpen, setModelOpen] = useState(false)
  const [modelQuery, setModelQuery] = useState('')
  const [expandedModelGroup, setExpandedModelGroup] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const current = state.current
  const model = currentModelOf(state)
  const modelLabel = current === null
    ? state.status === 'loading' ? t('seatModelLoading') : t('seatNoModel')
    : model?.name ?? `${current.provider}/${current.model}`
  const reasoning = model?.reasoning
  const efforts = reasoning?.efforts ?? EMPTY_EFFORTS
  const choices = modelChoicesOf(state)
  const selectedChoice = choices.find(choice => (
    choice.provider === current?.provider && choice.model.id === current?.model
  ))
  const selectedProvider = selectedChoice?.provider
  const normalizedModelQuery = modelQuery.trim().toLocaleLowerCase()
  const visibleModelGroups = state.groups.map((group) => ({
    group,
    models: group.models.filter((option) => normalizedModelQuery.length === 0
      || `${option.name} ${option.id}`.toLocaleLowerCase().includes(normalizedModelQuery)),
  })).filter(({ models }) => models.length > 0)
  // `pending` is the selection the host has already accepted, so it is the
  // honest position of a drag in progress; `current` only catches up once the
  // host answers. A directory without it falls through to `current`.
  const effectiveEffort = (state.pending ?? current)?.reasoningEffort ?? reasoning?.defaultEffort
  const effortIndex = efforts.findIndex(({ id }) => id === effectiveEffort)
  const rangeValue = effortIndex < 0 ? 0 : effortIndex
  const rangeEffort = efforts[rangeValue]
  const followingModelDefault = current !== null
    && current.reasoningEffort === undefined
    && reasoning?.defaultEffort === undefined
  const currentEffortLabel = followingModelDefault
    ? t('seatFollowDefault')
    : rangeEffort?.name ?? t('seatNoEfforts')
  const hasDirectoryError = state.status === 'error' && state.error !== null
  const busy = locked || state.status === 'selecting' || select === undefined
  /**
   * The range is a continuous control, so an in-flight selection must not
   * disable it. The official directory sets `selecting` synchronously at the
   * top of its async `select()`, before the first await, so `busy` would cut
   * every drag after its first step. The directory is built for this: each
   * `select()` takes a generation and only the newest answer is applied.
   */
  const rangeBusy = locked || select === undefined
  const rangeProgress = !followingModelDefault && efforts.length > 1 && effortIndex >= 0
    ? `${(effortIndex / (efforts.length - 1)) * 100}%`
    : '0%'

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: MouseEvent): void => {
      if (rootRef.current?.contains(event.target as Node)) return
      setModelOpen(false)
      setModelQuery('')
      setOpen(false)
    }
    document.addEventListener('mousedown', closeOutside)
    return () => { document.removeEventListener('mousedown', closeOutside) }
  }, [open])

  // The panel is 336px wide (or `100vw - 32px` on narrow screens) and is
  // anchored to the trigger, so the CSS can bound its width but not its
  // starting position. On phones the chip sits near the screen edge and the
  // panel overflows the viewport. Keep the original right-aligned anchor
  // whenever it fits; only clamp the panel into the viewport when it would
  // overflow. Recompute while open if the page scrolls or the window resizes.
  // 面板会用绝对定位元素替换原本参与布局的触发器，首次打开时根节点会先收缩并移动。
  // 在浏览器绘制前完成测量并写入补偿偏移，否则初始 `left: 0` 帧会在触发器原来的右侧短暂闪现。
  useLayoutEffect(() => {
    if (!open) return
    const compute = (): void => {
      const root = rootRef.current
      if (root === null) return
      const rect = root.getBoundingClientRect()
      const panelWidth = Math.min(336, window.innerWidth - 32)
      const margin = 16
      // Original anchor: the panel's right edge aligns with the trigger's
      // right edge.
      const originalLeft = rect.width - panelWidth
      const viewportLeft = rect.left + originalLeft
      const clamped = Math.min(Math.max(viewportLeft, margin), window.innerWidth - panelWidth - margin)
      setPanelLeft(clamped - rect.left)
    }
    compute()
    window.addEventListener('resize', compute)
    window.addEventListener('scroll', compute, true)
    return () => {
      window.removeEventListener('resize', compute)
      window.removeEventListener('scroll', compute, true)
    }
  }, [open])

  useEffect(() => {
    if (modelOpen) setExpandedModelGroup(selectedProvider ?? state.groups[0]?.id ?? null)
  }, [modelOpen, selectedProvider, state.groups])

  const closeWithFocus = (): void => {
    setModelOpen(false)
    setModelQuery('')
    setOpen(false)
    queueMicrotask(() => { triggerRef.current?.focus() })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape' || !open) return
    event.preventDefault()
    closeWithFocus()
  }

  const submit = (selection: ModelSelection): void => {
    if (locked || select === undefined) return
    const pending = select(selection)
    void pending.then(() => {}, () => {})
  }

  const onRangeChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (current === null) return
    const effort = efforts[Number(event.currentTarget.value)]
    if (effort === undefined) return
    submit({ provider: current.provider, model: current.model, reasoningEffort: effort.id })
  }

  const submitModel = (choice: ModelChoice): void => {
    const sameModel = choice.provider === current?.provider && choice.model.id === current?.model
    const reasoningEffort = sameModel
      ? current?.reasoningEffort ?? choice.model.reasoning?.defaultEffort
      : choice.model.reasoning?.defaultEffort
    submit({
      provider: choice.provider,
      model: choice.model.id,
      ...reasoningEffort === undefined ? {} : { reasoningEffort },
    })
    setModelOpen(false)
    setModelQuery('')
  }

  const onModelChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const choice = choices.find(item => item.key === event.currentTarget.value)
    if (choice !== undefined) submitModel(choice)
  }

  const modelTrigger = () => createElement(
    'button',
    {
      className: css.chip,
      'data-seat-trigger': 'true',
      ref: triggerRef,
      type: 'button',
      disabled: locked,
      'aria-expanded': open,
      'aria-label': `${modelLabel}: ${currentEffortLabel}`,
      onClick: () => {
        setOpen(true)
        load?.()
      },
    },
    [
      createElement('span', { className: css.chipModel, key: 'model', title: modelLabel }, modelLabel),
      createElement('span', { className: css.chipEffort, key: 'effort' }, currentEffortLabel),
      createElement('span', { className: css.chevron, key: 'chevron', 'aria-hidden': true }),
    ],
  )

  const modelSelect = createElement(
    'div',
    { className: css.modelRow, 'data-seat-model-row': 'true' },
    createElement(
      'button',
      {
        className: css.modelRowButton,
        type: 'button',
        disabled: busy,
        'aria-haspopup': 'listbox',
        'aria-expanded': modelOpen,
        onClick: () => { setModelOpen(value => { if (value) setModelQuery(''); return !value }) },
      },
      createElement('span', { className: css.modelLabel }, t('seatModelLabel')),
      createElement('span', { className: css.modelName, title: modelLabel }, modelLabel),
      createElement('span', {
        className: modelOpen ? `${css.chevron} ${css.chevronOpen}` : css.chevron,
        'data-seat-model-chevron': 'true',
        'aria-hidden': true,
      }),
    ),
    createElement(
      'select',
      {
        className: css.modelSelect,
        'data-seat-model-select': 'true',
        'aria-label': t('seatModelLabel'),
        tabIndex: -1,
        'aria-hidden': true,
        value: selectedChoice?.key ?? '',
        disabled: busy,
        onChange: onModelChange,
      },
      createElement('option', { value: '', disabled: true }, t('seatNoModel')),
      ...state.groups.map((group, groupIndex) => createElement(
        'optgroup',
        { label: providerGroupLabel(group, t), key: group.id },
        ...group.models.map((option, modelIndex) => createElement(
          'option',
          { value: `choice:${groupIndex}:${modelIndex}`, key: option.id },
          option.name,
        )),
      )),
    ),
  )

  const modelMenu = modelOpen
    ? createElement(
      'div',
      { className: css.modelMenu, role: 'listbox', 'data-seat-model-menu': 'true', 'aria-label': t('seatModelLabel') },
      createElement('input', {
        className: css.modelSearch,
        'data-seat-model-search': 'true',
        type: 'search',
        value: modelQuery,
        placeholder: t('seatSearchModels'),
        'aria-label': t('seatSearchModels'),
        onChange: (event: ChangeEvent<HTMLInputElement>) => { setModelQuery(event.currentTarget.value) },
      }),
      visibleModelGroups.length === 0
        ? createElement('div', { className: css.modelNoResults }, t('seatNoModelResults'))
        : visibleModelGroups.map(({ group, models }) => {
          const expanded = modelQuery.trim().length > 0 || group.id === expandedModelGroup
          return createElement(
            'div',
            { className: css.modelGroup, key: group.id },
            createElement('button', {
              className: css.modelGroupToggle,
              type: 'button',
              'aria-expanded': expanded,
              onClick: () => { setExpandedModelGroup(value => value === group.id ? null : group.id) },
            },
            createElement('span', { className: css.modelGroupLabel }, providerGroupLabel(group, t)),
            createElement('span', { className: expanded ? `${css.modelGroupChevron} ${css.modelGroupChevronOpen}` : css.modelGroupChevron, 'aria-hidden': true }),
            ),
            expanded
              ? models.map((option) => {
                const choice = choices.find(item => item.provider === group.id && item.model.id === option.id)
                if (choice === undefined) return null
                const selected = choice.key === selectedChoice?.key
                return createElement('button', {
                  className: selected ? `${css.modelOption} ${css.modelOptionSelected}` : css.modelOption,
                  type: 'button',
                  role: 'option',
                  'aria-selected': selected,
                  disabled: busy,
                  onClick: () => { submitModel(choice) },
                  key: choice.key,
                }, option.name)
              })
              : null,
          )
        }),
        // Child-slot forwarding: this seat wins the single slot, so the options
        // other plugins append to the model menu are rendered here. Without it
        // they stay registered and simply never appear.
        slots === undefined ? null : slots.options(),
    )
    : null

  const content = efforts.length === 0
    ? hasDirectoryError
      ? createElement('div', { className: css.error }, t('seatError', { message: state.error }))
      : createElement('div', { className: css.empty }, t('seatNoEfforts'))
    : [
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
              ...efforts.map((effort, index) => createElement('span', {
                className: !followingModelDefault && index === effortIndex ? `${css.rangePip} ${css.activePip}` : css.rangePip,
                key: effort.id,
                style: { left: `${(index / Math.max(efforts.length - 1, 1)) * 100}%` },
              })),
            ),
          ),
          createElement('input', {
            className: css.range,
            'data-seat-input': 'true',
            ...followingModelDefault ? { 'data-seat-unset': 'true' } : {},
            type: 'range',
            min: 0,
            max: efforts.length - 1,
            step: 1,
            value: rangeValue,
            disabled: rangeBusy,
            'aria-label': t('seatSliderLabel'),
            'aria-valuetext': currentEffortLabel,
            onChange: onRangeChange,
          }),
        ),
        createElement(
          'div',
          { className: css.scale, 'data-seat-scale': 'true', key: 'scale' },
          ...efforts.map((effort, index) => createElement(
            'span',
            {
              className: !followingModelDefault && index === effortIndex ? `${css.tick} ${css.activeTick}` : css.tick,
              ...!followingModelDefault && index === effortIndex ? { 'data-seat-active': 'true' } : {},
              key: effort.id,
              // Same fraction the pips use, so a label sits under its own pip.
              style: { left: `${(index / Math.max(efforts.length - 1, 1)) * 100}%` },
            },
            effort.name,
          )),
        ),
        reasoning?.defaultEffort === undefined && current !== null
          ? createElement('button', {
            className: followingModelDefault ? `${css.followDefault} ${css.followDefaultActive}` : css.followDefault,
            'data-seat-default': 'true',
            'aria-pressed': followingModelDefault,
            type: 'button',
            disabled: busy,
            onClick: () => { submit({ provider: current.provider, model: current.model }) },
            key: 'default',
          }, t('seatFollowDefault'))
          : null,
        hasDirectoryError
          ? createElement('div', { className: css.error, 'data-seat-select-error': 'true', key: 'error' }, t('seatErrorAction', { message: state.error }))
          : null,
      ]

  const panel = open
    ? createElement(
      'div',
      { className: css.panel, 'data-seat-panel': 'true', style: { left: `${panelLeft}px` } },
      createElement(
        'div',
        { className: css.reasoning, 'data-seat-reasoning': 'true' },
        createElement('span', { className: css.reasoningLabel }, t('seatReasoningLabel')),
        createElement('span', { className: css.currentEffort }, currentEffortLabel),
      ),
      content,
      modelSelect,
      modelMenu,
    )
    : modelTrigger()

  return createElement(
    'div',
    { className: css.root, ref: rootRef, onKeyDown, 'data-seat-root': 'true' },
    panel,
  )
}
