import { describe, expect, it } from 'vitest'
import {
  COMPONENT_ROWS,
  allComponentsOn,
  componentEnabled,
  componentSwitchesFrom,
} from '@hytime/dsh-plugin-kit'
import type { ComponentKey, ComponentSwitchState } from '@hytime/dsh-plugin-kit'

/**
 * The bundle's seven rows share one browser artifact, so the client cannot tell
 * a disabled component from an enabled one by looking at what mounted. These
 * tests pin the mapping it uses instead, including the two cases that decide
 * whether a user sees their controls at all: a row the profile never mounts, and
 * a Host that cannot answer.
 */
describe('component switches', () => {
  const entry = (moduleName: string, enabled: boolean) => ({ moduleName, enabled })

  it('names the same rows cordis.patch.yml declares', () => {
    // A row id that drifts from the composition would make its switch read the
    // wrong row, and the card would never hide.
    expect(Object.values(COMPONENT_ROWS).map((row) => row.rowId)).toEqual([
      'thinking-effort',
      'thinking-effort-settings',
      'thinking-effort-opencode',
      'thinking-effort-compaction',
      'thinking-effort-subagent',
      'thinking-effort-migration',
      'thinking-effort-composer',
    ])
  })

  it('reports each row from the inventory by module name', () => {
    const switches = componentSwitchesFrom({
      entries: [
        entry('@hytime/dsh-thinking-effort', true),
        entry('@hytime/dsh-thinking-effort/opencode', false),
        entry('@hytime/dsh-thinking-effort/composer', true),
      ],
    })
    expect(switches.levels).toBe('on')
    expect(switches.opencode).toBe('off')
    expect(switches.composer).toBe('on')
    // A row the profile does not mount is indistinguishable from disabled.
    expect(switches.subagent).toBe('off')
  })

  it('matches on the module name, not the Loader entry id', () => {
    // Entry ids are Loader-internal and can change across a reload; the module
    // specifier is what the composition declares. The root and panel rows are
    // included because compaction depends on them: without them this would be
    // 'off' through the cascade, which is the behaviour the next describe covers.
    const switches = componentSwitchesFrom({
      entries: [
        { entryId: 'root', moduleName: '@hytime/dsh-thinking-effort', enabled: true },
        { entryId: 'panel', moduleName: '@hytime/dsh-thinking-effort/settings', enabled: true },
        { entryId: 'anything-at-all', moduleName: '@hytime/dsh-thinking-effort/compaction', enabled: true },
      ],
    })
    expect(switches.compaction).toBe('on')
  })

  it('treats an unreadable inventory as unknown, which still renders', () => {
    const switches = componentSwitchesFrom(undefined)
    expect(switches.opencode).toBe('unknown')
    // Hiding a working surface because the Host could not answer would be worse
    // than showing one whose switch may be stale.
    expect(componentEnabled(switches.opencode)).toBe(true)
    expect(allComponentsOn(switches)).toBe(true)
  })

  it('counts only an explicit off as hidden', () => {
    expect(componentEnabled('on')).toBe(true)
    expect(componentEnabled('unknown')).toBe(true)
    expect(componentEnabled('off')).toBe(false)
  })

  it('reports whether anything is switched off', () => {
    const all = componentSwitchesFrom({
      entries: Object.values(COMPONENT_ROWS).map((row) => entry(row.moduleName, true)),
    })
    expect(allComponentsOn(all)).toBe(true)
    expect(allComponentsOn({ ...all, migration: 'off' })).toBe(false)
  })
})

/**
 * The seven rows are not peers: every feature reads the settings section the
 * root row publishes, and every card is rendered by the panel the `settings` row
 * owns. A profile can leave a child row on while its parent is off, so the
 * cascade has to be resolved here rather than left to each surface.
 */
describe('component dependency cascade', () => {
  const entry = (moduleName: string, enabled: boolean) => ({ moduleName, enabled })
  const all = (overrides: Record<string, boolean> = {}) => componentSwitchesFrom({
    entries: Object.values(COMPONENT_ROWS).map((row) => entry(row.moduleName, overrides[row.moduleName] ?? true)),
  })

  it('takes every dependant down when the root row is off', () => {
    const switches = all({ '@hytime/dsh-thinking-effort': false })
    expect(switches.levels).toBe('off')
    for (const key of ['settings', 'opencode', 'compaction', 'subagent', 'migration'] as const) {
      expect(switches[key], `${key} depends on the root row`).toBe('off')
    }
    // DSH attaches the package's one browser bundle to the bare root row, so
    // switching that row off also unloads the slider's client surface.
    expect(switches.composer).toBe('off')
  })

  it('takes the configured features down when the panel row is off', () => {
    const switches = all({ '@hytime/dsh-thinking-effort/settings': false })
    expect(switches.settings).toBe('off')
    for (const key of ['opencode', 'compaction', 'subagent', 'migration'] as const) {
      expect(switches[key], `${key} has no surface without the panel`).toBe('off')
    }
    // The root row still fills default levels on the host plane.
    expect(switches.levels).toBe('on')
    // The root row still carries the browser bundle, so the slider survives
    // switching only the settings panel off.
    expect(switches.composer).toBe('on')
  })

  it('settles a chain regardless of table order', () => {
    // root → settings → opencode is two hops; one pass over the table would
    // miss the tail if the root were visited last.
    const switches = all({ '@hytime/dsh-thinking-effort': false })
    expect(switches.opencode).toBe('off')
  })

  it('leaves siblings alone', () => {
    const switches = all({ '@hytime/dsh-thinking-effort/opencode': false })
    expect(switches.opencode).toBe('off')
    expect(switches.compaction).toBe('on')
    expect(switches.subagent).toBe('on')
    expect(switches.levels).toBe('on')
    expect(switches.settings).toBe('on')
  })

  it('does not cascade from a host that could not answer', () => {
    // `unknown` was not reported as disabled, so hiding dependants on it would
    // blank the panel on a host that merely lacks the inventory remote.
    const switches = componentSwitchesFrom(undefined)
    expect(switches.levels).toBe('unknown')
    expect(switches.opencode).toBe('unknown')
    expect(componentEnabled(switches.opencode)).toBe(true)
  })
})
