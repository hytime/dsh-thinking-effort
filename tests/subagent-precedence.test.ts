import { describe, expect, it, vi } from 'vitest'

import { handleAgentCreated, handleAgentRequest } from '@hytime/dsh-feature-subagent'

const PARENT_SESSION = 'parent-session'

const pluginSection = (user: Record<string, unknown>) => ({
  ns: 'thinking-effort',
  user,
  value: user,
})

/**
 * A model double that behaves like DSH's `AgentModel`: `current()` reports the
 * last `select()`, initialised from the selection the child was created with.
 */
function recordingModel(initial: Record<string, unknown>) {
  const selectionOf = (source: Record<string, unknown>) => ({
    provider: source.provider,
    model: source.model,
    ...typeof source.reasoningEffort === 'string' ? { reasoningEffort: source.reasoningEffort } : {},
  })
  let selection: Record<string, unknown> | undefined = selectionOf(initial)
  const select = vi.fn((next: Record<string, unknown>) => {
    selection = next
  })
  return {
    model: { current: () => selection, select },
    select,
  }
}

function setup(options: {
  plugin?: Record<string, unknown>
  parentSelection?: Record<string, unknown>
  childOptions?: Record<string, unknown>
  /** Omit `get('agents')` to model a host or moment where the parent is unreachable. */
  withParent?: boolean
}) {
  const parent = options.parentSelection === undefined
    ? undefined
    : { model: { current: () => options.parentSelection } }
  const registry = {
    get: (id: string) => id === PARENT_SESSION ? parent : undefined,
  }
  const ctx = {
    settings: {
      writable: false,
      describe: () => [pluginSection(options.plugin ?? {})],
      update: vi.fn(),
    },
    fiber: { entry: { options: { id: 'thinking-effort' } } },
    ...options.withParent === false ? {} : { get: (name: string) => name === 'agents' ? registry : undefined },
  }
  const childOptions = options.childOptions ?? {
    provider: 'parent',
    model: 'parent-model',
    reasoningEffort: 'max',
    subagentDepth: 1,
  }
  const { model, select } = recordingModel(childOptions)
  const agent = {
    session: { header: { origin: 'subagent', parentSession: PARENT_SESSION } },
    options: childOptions,
    model,
  }
  return { ctx, agent, select }
}

const pluginDefaults = {
  subagentModel: { provider: 'plugin-route', model: 'plugin-model' },
  subagentEffort: 'high',
}

describe('DSH explicit subagent selection precedence', () => {
  it('keeps an explicit delegated route and reasoning_effort instead of applying plugin defaults', async () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model', reasoningEffort: 'max' },
      childOptions: { provider: 'chosen', model: 'chosen-model', reasoningEffort: 'low', subagentDepth: 1 },
    })
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    try {
      handleAgentCreated(ctx, { agent })
      expect(select).not.toHaveBeenCalled()

      const config = { provider: 'chosen', model: 'chosen-model', reasoningEffort: 'low' }
      const result = await handleAgentRequest(ctx, { agent }, async () => config)
      expect(result).toBe(config)
      const lines = log.mock.calls.map((call) => call.join(' '))
      expect(lines.some((line) => line.includes('configured subagent model was not applied'))).toBe(false)
    } finally {
      log.mockRestore()
    }
  })

  it('keeps an explicit delegated route whose omitted effort leaves the model default', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model', reasoningEffort: 'max' },
      // DSH deletes the inherited effort when an explicit route changes and no
      // `reasoning_effort` was requested: the new model's default applies.
      childOptions: { provider: 'chosen', model: 'chosen-model', subagentDepth: 1 },
    })

    handleAgentCreated(ctx, { agent })

    expect(select).not.toHaveBeenCalled()
  })

  it('keeps an explicit parent route selection that leaves effort undefined', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model', reasoningEffort: 'max' },
      // tool-subagent writes the route's `reasoningEffort: undefined` marker
      // even when the explicit route equals the parent's route.
      childOptions: {
        provider: 'parent',
        model: 'parent-model',
        reasoningEffort: undefined,
        subagentDepth: 1,
      },
    })
    expect(Object.prototype.hasOwnProperty.call(agent.options, 'reasoningEffort')).toBe(true)

    handleAgentCreated(ctx, { agent })

    expect(select).not.toHaveBeenCalled()
  })

  it('keeps a native defaultModel route produced into agent.options', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model', reasoningEffort: 'high' },
      // subagentModelSelection.defaultModel replaces parent inheritance and
      // clears effort so the chosen model's default applies.
      childOptions: {
        provider: 'native-route',
        model: 'native-model',
        reasoningEffort: undefined,
        subagentDepth: 1,
      },
    })

    handleAgentCreated(ctx, { agent })

    expect(select).not.toHaveBeenCalled()
  })

  it('keeps a native defaultModel route even when it equals the parent route', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model' },
      childOptions: {
        provider: 'parent',
        model: 'parent-model',
        reasoningEffort: undefined,
        subagentDepth: 1,
      },
    })

    handleAgentCreated(ctx, { agent })

    expect(select).not.toHaveBeenCalled()
  })

  it('keeps an explicit reasoning_effort on the parent route', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model', reasoningEffort: 'max' },
      childOptions: {
        provider: 'parent',
        model: 'parent-model',
        reasoningEffort: 'low',
        subagentDepth: 1,
      },
    })

    handleAgentCreated(ctx, { agent })

    expect(select).not.toHaveBeenCalled()
  })

  it('still recognizes the model-default marker when the parent cannot be resolved', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      withParent: false,
      childOptions: {
        provider: 'parent',
        model: 'parent-model',
        reasoningEffort: undefined,
        subagentDepth: 1,
      },
    })

    handleAgentCreated(ctx, { agent })

    expect(select).not.toHaveBeenCalled()
  })
})

describe('plugin defaults for inherited subagents', () => {
  it('applies the configured route and effort when the child simply inherits the parent selection', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model', reasoningEffort: 'max' },
      childOptions: {
        provider: 'parent',
        model: 'parent-model',
        reasoningEffort: 'max',
        maxTokens: 512,
        subagentDepth: 1,
      },
    })

    handleAgentCreated(ctx, { agent })

    expect(select).toHaveBeenCalledTimes(2)
    expect(select.mock.calls[0]?.[0]).toEqual({ provider: 'plugin-route', model: 'plugin-model' })
    expect(select.mock.calls[1]?.[0]).toEqual({
      provider: 'plugin-route',
      model: 'plugin-model',
      reasoningEffort: 'high',
    })
  })

  it('applies plugin defaults when the inherited child relies on the parent model default', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      parentSelection: { provider: 'parent', model: 'parent-model' },
      childOptions: { provider: 'parent', model: 'parent-model', maxTokens: 512, subagentDepth: 1 },
    })
    expect(Object.prototype.hasOwnProperty.call(agent.options, 'reasoningEffort')).toBe(false)

    handleAgentCreated(ctx, { agent })

    expect(select).toHaveBeenCalledTimes(2)
    expect(select.mock.calls[1]?.[0]).toEqual({
      provider: 'plugin-route',
      model: 'plugin-model',
      reasoningEffort: 'high',
    })
  })

  it('applies plugin defaults when the parent cannot be resolved and the child has no explicit marker', () => {
    const { ctx, agent, select } = setup({
      plugin: pluginDefaults,
      withParent: false,
      childOptions: {
        provider: 'parent',
        model: 'parent-model',
        reasoningEffort: 'max',
        subagentDepth: 1,
      },
    })

    handleAgentCreated(ctx, { agent })

    expect(select).toHaveBeenCalledTimes(2)
    expect(select.mock.calls[0]?.[0]).toEqual({ provider: 'plugin-route', model: 'plugin-model' })
  })

  it('keeps the legacy agent/request effort fallback on hosts without agent.model', async () => {
    const ctx = {
      settings: {
        writable: false,
        describe: () => [pluginSection({ subagentEffort: 'high' })],
        update: vi.fn(),
      },
      fiber: { entry: { options: { id: 'thinking-effort' } } },
    }
    const agent = { session: { header: { origin: 'subagent' } } }
    const config = { provider: 'parent', model: 'parent-model', reasoningEffort: 'max' }

    const result = await handleAgentRequest(ctx, { agent }, async () => config)

    expect(result).toEqual({ provider: 'parent', model: 'parent-model', reasoningEffort: 'high' })
  })
})
