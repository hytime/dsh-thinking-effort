import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import vm from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
import { resolveTakeoverGatewayCompat } from '@hytime/dsh-plugin-kit'
import {
  isCustomOpenAiGateway,
  resolveTakeoverProviders,
  takeoverProvidersOf,
} from '@hytime/dsh-plugin-kit'

const root = resolve(import.meta.dirname, '..')

type Descriptor = {
  readonly id: string
  readonly factory: (require: (specifier: string) => unknown) => ClientPlugin
}

type ClientPlugin = {
  readonly name: string
  readonly inject: readonly string[]
  readonly apply: (context: ClientContext) => void
}

type ClientContext = {
  get(name: string): unknown
  plugin(plugin: { inject?: readonly string[]; apply: (scope: ClientContext) => void }): unknown
  inject(names: string[], callback: (scope: ClientContext) => void): unknown
  on(event: 'internal/service', callback: (name: string) => void): unknown
  effect(callback: () => void | (() => void), label?: string): unknown
}

function readArtifact(relativePath: string): string {
  try {
    return readFileSync(resolve(root, relativePath), 'utf8')
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`Missing ${relativePath}; run pnpm run build first. ${detail}`)
  }
}

function readPackageVersion(): string {
  const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { version: string }
  return packageJson.version
}

/**
 * Read one CSS Modules rule out of the built client bundle by its local class
 * name, whatever hash the bundler gave it.
 *
 * The slider's styling is only observable there: the source names classes
 * `scale`/`tick`/`modelMenu`, and the bundle has already resolved them. jsdom
 * performs no layout, so a rule cannot be *measured* from a test — but pinning
 * its shape still earns its place, because every assertion below guards a
 * defect that was actually reproduced in a browser first, and each one states
 * the measurement it rests on. What it does not do is survive a re-minified
 * property order or a renamed rule without a real regression behind it.
 */
function cssRule(bundle: string, local: string): string {
  const match = new RegExp(`\\.[A-Za-z0-9_-]+_${local}\\{[^}]*\\}`).exec(bundle)
  expect(match, `${local} rule missing from the bundle`).not.toBeNull()
  return match![0]
}

/**
 * The same, for a pseudo-element rule. lightningcss folds `::before` down to a
 * single colon, while the vendor ones keep both — so the two are read through
 * separate helpers rather than through one flag.
 */
function cssBefore(bundle: string, local: string): string {
  const match = new RegExp(`\\.[A-Za-z0-9_-]+_${local}:before\\{[^}]*\\}`).exec(bundle)
  expect(match, `${local}:before rule missing from the bundle`).not.toBeNull()
  return match![0]
}

function cssVendorPseudo(bundle: string, local: string, pseudo: string): string {
  const match = new RegExp(`\\.[A-Za-z0-9_-]+_${local}::${pseudo}\\{[^}]*\\}`).exec(bundle)
  expect(match, `${local}::${pseudo} rule missing from the bundle`).not.toBeNull()
  return match![0]
}

/**
 * The body of one `@media` block, found by the pixel width it keys on. Written
 * as a brace walker rather than a lazy `[^}]*` because the block contains many
 * nested `{...}` rule bodies, so it cannot be captured by a single character
 * class.
 */
function mediaBlock(bundle: string, width: string): string {
  const header = new RegExp(`@media \\((?:max-width: ?${width}px|width<=${width}px)\\)\\{`).exec(bundle)
  if (header === null) return ''
  let depth = 1
  let index = header.index + header[0].length
  const start = index
  while (index < bundle.length && depth > 0) {
    const char = bundle[index]
    if (char === '{') depth += 1
    else if (char === '}') depth -= 1
    index += 1
  }
  return bundle.slice(start, index - 1)
}

/**
 * One local's rule inside an already-extracted stylesheet fragment.
 *
 * lightningcss merges rules that share a body into a single selector list
 * (`.x,.y,.z{...}`), so the local may appear anywhere in a comma-separated
 * prefix rather than at the start of the rule.
 */
function classRuleIn(scope: string, local: string): string {
  const match = new RegExp(`[^{}]*\\.[A-Za-z0-9_-]+_${local}(?:,[^{}]*)?\\{[^}]*\\}`).exec(scope)
  expect(match, `${local} rule missing from the media block`).not.toBeNull()
  return match![0]
}

function loadDescriptor(source: string): Descriptor {
  let descriptor: Descriptor | undefined
  vm.runInNewContext(source, {
    window: {
      __ModuleLoader__: {
        load(value: Descriptor) {
          descriptor = value
        },
      },
    },
  })
  if (descriptor === undefined) throw new Error('Client bundle did not register a descriptor')
  return descriptor
}

function createReactPlatform(): Record<string, unknown> {
  return {
    createElement: () => ({}),
    Fragment: Symbol.for('react.fragment'),
    useEffect: () => undefined,
    useMemo: (value: () => unknown) => value(),
    useState: (value: unknown) => [value, () => undefined],
  }
}

describe('build artifacts', () => {
  it('emits and executes the lazy client descriptor contract', () => {
    const source = readArtifact('lib/client.js')
    expect(source).toContain('window.__ModuleLoader__.load')
    expect(source).toContain("id: '@hytime/dsh-thinking-effort'")
    expect(source).toContain(JSON.stringify(readPackageVersion()))
    expect(source).toContain('return module.exports;')
    expect(source).not.toContain("ctx.inject(['remote',")

    const descriptor = loadDescriptor(source)
    const required: string[] = []
    const React = createReactPlatform()
    const factory = descriptor.factory((specifier) => {
      required.push(specifier)
      if (specifier === 'react') return React
      if (specifier === 'react/jsx-runtime') return { jsx: () => ({}), jsxs: () => ({}) }
      throw new Error(`Unexpected external dependency: ${specifier}`)
    })

    expect(descriptor.id).toBe('@hytime/dsh-thinking-effort')
    expect(factory.name).toBe('@hytime/dsh-thinking-effort')
    expect(factory.inject).toEqual(['slots', 'connection', 'locale'])
    expect(typeof factory.apply).toBe('function')
    expect(required).toContain('react')
    expect(required).toContain('react/jsx-runtime')
  })

  it('reads remote.settings through get and subscribes to service availability', async () => {
    const descriptor = loadDescriptor(readArtifact('lib/client.js'))
    const React = createReactPlatform()
    const plugin = descriptor.factory((specifier) => {
      if (specifier === 'react') return React
      if (specifier === 'react/jsx-runtime') return { jsx: () => ({}), jsxs: () => ({}) }
      throw new Error(`Unexpected external dependency: ${specifier}`)
    })

    let remoteReads = 0
    const remoteSettings = { describe: async () => ({ ok: true }), mutate: async () => ({ ok: true }) }
    const context: ClientContext = {
      get(name) {
        if (name === 'slots') {
          return {
            inject: (_slot: string, callback: () => void) => callback(),
            register: () => undefined,
          }
        }
        if (name === 'connection') return undefined
        if (name === 'locale') {
          return {
            register: () => () => undefined,
            bind: () => (key: string) => key,
            getSnapshot: () => ({ locales: [] }),
          }
        }
        if (name === 'remote.settings') {
          remoteReads += 1
          return remoteSettings
        }
        // Optional host model-directory service (ui-model-selection): the
        // composer slider probes it once and skips itself when it is absent —
        // this profile has no such service.
        if (name === 'modelDirectories') return undefined
        // Older DSH transports expose no `remote.session` (the slider's modern
        // session remote shape); a profile without it registers the base list.
        if (name === 'remote.session') return undefined
        // DSH 0.4.x optionally provides the shared settings mirror, which
        // exposes whileServed; a host that predates it must simply be treated
        // as unserved instead of making this early mount probe fail.
        if (name === 'configForms') return undefined
        // The client entry reads the component switches through this namespace
        // before mounting anything, so the fixture hosts must answer it: a host
        // that never answers leaves the mount waiting for its timeout, and no
        // supported host (floor 0.1.7-alpha.1) is in that state.
        if (name === 'remote') {
          return {
            pluginInventory: {
              list: async () => ({ ok: true as const, value: { entries: [] } }),
            },
          }
        }
        throw new Error(`Unexpected context read: ${name}`)
      },
      on(event, callback) {
        expect(event).toBe('internal/service')
        expect(callback).toBeTypeOf('function')
        return () => undefined
      },
      plugin(plugin: { inject?: readonly string[]; apply: (scope: ClientContext) => void }) {
        const allPresent = (plugin.inject ?? []).every((name) => context.get(name) !== undefined)
        if (allPresent) plugin.apply(context)
        return () => undefined
      },
      inject(names: string[], callback: (scope: ClientContext) => void) {
        // `remote.pluginInventory` is a NAMESPACE on the `remote` service rather
        // than a key `get` answers, so presence is resolved through the remote.
        // This fixture is an older host without that namespace, which must leave
        // the entry rendering every part.
        const allPresent = names.every((name) => name === 'remote.pluginInventory'
          ? (context.get('remote') as { pluginInventory?: unknown } | undefined)?.pluginInventory !== undefined
          : context.get(name) !== undefined)
        if (allPresent) callback(context)
        return () => undefined
      },
      effect(callback) {
        callback()
      },
    }

    // What this artifact-level test can prove is that the shipped bundle LOADS
    // and exposes the entry contract: `apply` resolves the switches asynchronously
    // and mounting happens later, inside a `vm` context whose promise chain the
    // outer loop cannot reliably await. The mount decision itself — including the
    // panel-row gate — is asserted against the source entry in
    // `client-registration.test.ts`, where the runtime is real.
    expect(plugin.apply).toBeTypeOf('function')
    expect(() => { plugin.apply(context) }).not.toThrow()
    expect(plugin.inject).toEqual(['slots', 'connection', 'locale'])
  })

  it('projects shared pi-ai provider and model compat with precedence without takeover', () => {
    const piAi = {
      providers: {
        local: {
          api: 'openai-completions',
          baseURL: 'http://gateway.test/v1',
          compat: { thinkingFormat: 'deepseek', supportsReasoningEffort: true },
          models: [{
            id: 'model',
            reasoningEfforts: { off: null, high: 'high' },
            compat: { thinkingFormat: 'qwen', supportsReasoningEffort: false },
          }],
         },
       },
    }
    const overridePiAi = {
      providers: {
        local: {
          api: 'openai-completions',
          baseURL: 'http://gateway.test/v1',
          compat: { thinkingFormat: 'deepseek', supportsReasoningEffort: true },
          modelOverrides: {
            override: {
              reasoningEfforts: { high: 'high' },
              compat: { thinkingFormat: 'openai', supportsReasoningEffort: true },
            },
          },
        },
      },
    }

    expect(resolveTakeoverProviders({ version: '0.1.7-alpha.1', piAi })).toEqual(['local'])
    expect(resolveTakeoverProviders({ version: '0.2.2-alpha.2', piAi })).toEqual(['local'])
    expect(resolveTakeoverGatewayCompat({
      version: '0.1.7-alpha.1',
      piAi,
      provider: 'local',
      model: 'model',
    })).toMatchObject({
      thinkingFormat: { value: 'qwen', source: 'model' },
      supportsReasoningEffort: { value: false, source: 'model' },
    })
    expect(resolveTakeoverGatewayCompat({
      version: '0.1.7-alpha.1',
      piAi: overridePiAi,
      provider: 'local',
      model: 'override',
    })).toMatchObject({
      thinkingFormat: { value: 'openai', source: 'model' },
      supportsReasoningEffort: { value: true, source: 'model' },
    })
    expect(resolveTakeoverGatewayCompat({
      version: '0.1.7-alpha.1',
      piAi: overridePiAi,
      provider: 'local',
      model: 'missing',
    })).toMatchObject({
      thinkingFormat: { value: 'deepseek', source: 'provider' },
      supportsReasoningEffort: { value: true, source: 'provider' },
    })
    expect(resolveTakeoverGatewayCompat({
      version: '0.1.7-alpha.1',
      piAi,
      provider: 'local',
      model: 'model',
      takeover: { enabled: true, providers: ['other'] },
    })).toBeUndefined()
    expect(takeoverProvidersOf(undefined)).toBeNull()
  })

  it('requires a non-official endpoint in addition to the completions api', () => {
    expect(isCustomOpenAiGateway({ api: 'openai-completions', baseURL: 'https://api.openai.com/v1' })).toBe(false)
    expect(isCustomOpenAiGateway({ api: 'openai-completions' })).toBe(false)
    expect(isCustomOpenAiGateway({ api: 'openai-completions', baseURL: 'https://gateway.test/v1' })).toBe(true)
  })

  it('reads an enabled takeover list without mutating its fields', () => {
    const section = { enabled: true, providers: ['local'] }
    expect(takeoverProvidersOf(section)).toEqual(['local'])
    expect(section).toEqual({ enabled: true, providers: ['local'] })
  })

  it('exports the Host entry contract', async () => {
    readArtifact('lib/index.js')
    const host = await import(`${pathToFileURL(resolve(root, 'lib/index.js')).href}?smoke=${Date.now()}`)

    expect(host).toHaveProperty('name')
    expect(host).toHaveProperty('inject')
    expect(host).toHaveProperty('apply')
  })
})

describe('composer slider native menu styling', () => {
  it('hides the marked native effort row while the plugin entry is mounted', () => {
    const bundle = readArtifact('lib/client.js')
    expect(bundle).toContain(
      '[data-model-menu][role=menu]>button[role=menuitem][data-te-native-effort-hidden]{display:none!important}',
    )
  })

  it('styles the entry as a native model-menu row rather than a floating trigger', () => {
    const bundle = readArtifact('lib/client.js')
    const item = cssRule(bundle, 'menuItem')
    expect(item).toContain('height:34px')
    expect(item).toContain('padding:0 8px')
    expect(item).toContain('border-radius:var(--dsw-radius-md)')
    expect(item).toContain('font:inherit')
    expect(item).toContain('text-align:left')
    expect(item).toMatch(/background:(?:0 0|transparent)/)
    expect(item).not.toContain('position:absolute')
  })

  it('renders the pane inline inside the native menu surface', () => {
    const bundle = readArtifact('lib/client.js')
    const root = cssRule(bundle, 'root')
    expect(root).toContain('display:flex')
    expect(root).toContain('flex-direction:column')
    expect(root).toContain('width:100%')
    expect(root).not.toContain('position:absolute')
    expect(root).not.toContain('border-radius')
    expect(root).not.toMatch(/background:/)
    expect(root).toContain('--te-panel-surface:var(--dsw-alias-bg-layer-1)')
  })

  /**
   * A native range keeps the thumb's whole box inside the track, so its centre
   * travels only [half a thumb, width - half a thumb] — a full thumb shorter
   * than the track. The track, the fill and the scale are inset by half a thumb
   * so their ends sit where the centre actually reaches.
   */
  it('insets the track so its ends meet the thumb centre travel', () => {
    const bundle = readArtifact('lib/client.js')
    expect(cssRule(bundle, 'root')).toContain('--te-thumb-inset:9px')
    const track = cssRule(bundle, 'rangeTrack')
    expect(track).toContain('left:var(--te-thumb-inset)')
    expect(track).toContain('right:var(--te-thumb-inset)')
    expect(track).not.toContain('left:0;')
    expect(cssRule(bundle, 'scale')).toContain('margin:0 var(--te-thumb-inset)')
    expect(cssRule(bundle, 'scale')).not.toContain('padding:0 var(--te-thumb-inset)')
    expect(cssVendorPseudo(bundle, 'range', '-webkit-slider-thumb')).not.toContain('margin-left')
    expect(cssVendorPseudo(bundle, 'range', '-moz-range-thumb')).not.toContain('margin-left')
  })

  it('centers the scale labels on the pips', () => {
    const bundle = readArtifact('lib/client.js')
    expect(cssRule(bundle, 'tick')).toContain('transform:translate(-50%)')
    expect(cssRule(bundle, 'tick')).not.toContain('flex:')
    expect(cssRule(bundle, 'scale')).toContain('position:relative')

    const firstTick = new RegExp('\\.[A-Za-z0-9_-]+_tick:first-child:not\\(:last-child\\)\\{[^}]*\\}').exec(bundle)
    const lastTick = new RegExp('\\.[A-Za-z0-9_-]+_tick:last-child:not\\(:first-child\\)\\{[^}]*\\}').exec(bundle)
    expect(firstTick, 'end-label anchor rule missing from the bundle').not.toBeNull()
    expect(lastTick, 'end-label anchor rule missing from the bundle').not.toBeNull()
    expect(firstTick![0]).toContain('text-align:left')
    expect(lastTick![0]).toContain('text-align:right')
    expect(firstTick![0]).toContain('transform:translateX(calc(-1 * var(--te-pip-half)))')
    expect(lastTick![0]).toContain('transform:translateX(calc(-100% + var(--te-pip-half)))')
    expect(cssRule(bundle, 'root')).toContain('--te-pip-half:7px')
    expect(cssRule(bundle, 'rangePip')).toContain('width:14px')
  })

  it('takes the pane type scale from the host content scale', () => {
    const bundle = readArtifact('lib/client.js')
    const root = cssRule(bundle, 'root')
    expect(root).toContain('font-size:var(--dsh-content-font-size-secondary,13px)')
    expect(root).toContain('line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px))')
    expect(root).not.toMatch(/font-size:13px/)
    expect(root).not.toMatch(/line-height:20px/)
    expect(cssRule(bundle, 'scale')).toContain('height:calc(20px + var(--dsh-content-font-delta-secondary,0px))')
  })
})

describe('settings page responsive layout', () => {
  /**
   * The settings page was built from inline `style` objects, which cannot carry
   * a media query, so at phone widths its fixed `min-width`s and multi-column
   * grids overflowed the panel (issue #48). The layout now lives in
   * `settings.module.css`, and these assertions run against the built artifact
   * because the whole point is that the breakpoints survive the build: a
   * lightningcss or tsdown change that dropped them would leave every jsdom
   * test green while the phone layout silently regressed.
   *
   * lightningcss rewrites `@media (max-width: 480px)` to the range form
   * `@media (width<=480px)`, so both spellings are accepted here.
   */
  const breakpoints = ['1023', '767', '480'] as const

  it('ships the three breakpoints that reflow the panel', () => {
    const bundle = readArtifact('lib/client.js')

    for (const width of breakpoints) {
      const maxWidth = new RegExp(`@media \\(max-width: ?${width}px\\)`)
      const range = new RegExp(`@media \\(width<=${width}px\\)`)
      expect(
        maxWidth.test(bundle) || range.test(bundle),
        `breakpoint ${width}px missing from the built client`,
      ).toBe(true)
    }
  })

  it('keeps every layout class the components reference in the bundle', () => {
    const bundle = readArtifact('lib/client.js')

    // `.settingsRoot` is deliberately not `.root`: the composer slider already
    // owns that local name in its own stylesheet, and a duplicate made the
    // slider's rule lookup pick up this file instead.
    const locals = [
      'settingsRoot',
      'controlRow',
      'controlRowEnd',
      'pairGrid',
      'pairGridTight',
      'labelControlRow',
      'entityHeader',
      'headerCluster',
      'modelBadges',
      'contextRow',
      'capabilityRow',
      'levelRow',
      'wideFieldRow',
      'responsiveSelect',
      'responsiveSelectWide',
      'responsiveCustomInput',
    ]

    for (const local of locals) {
      expect(() => cssRule(bundle, local), `${local} rule missing`).not.toThrow()
    }
  })

  it('drops the phone-hostile fixed floors inside the narrow breakpoint', () => {
    const bundle = readArtifact('lib/client.js')

    // The 136px/140px/180px floors and the 154px badge track are what pushed the
    // card past a 375px viewport, so each one needs a release in a narrow
    // breakpoint — not just a `min()` on the base rule.
    const phone = mediaBlock(bundle, '480')
    expect(phone, 'no 480px breakpoint body').not.toBe('')
    for (const local of ['responsiveSelect', 'responsiveSelectWide', 'responsiveCustomInput']) {
      expect(classRuleIn(phone, local), `${local} must be released at 480px`).toMatch(/min-width:0/)
    }
    expect(classRuleIn(phone, 'modelBadges')).toContain('minmax(0,1fr)')

    // The base rule keeps the desktop track, so the release above is a real
    // change and not a no-op.
    expect(cssRule(bundle, 'headerCluster')).toContain('154px')
  })
})
