/**
 * The core entry: the default-levels fill, plus the plugin's settings section.
 *
 * This entry keeps the `thinking-effort` id its bundle row always had. Existing
 * profiles carry `- id: thinking-effort` with their whole `config` under it, so
 * renaming the id would strand that configuration on upgrade.
 *
 * The other six features are their own entries — see `src/entries/`. Nothing
 * else is installed here: a feature mounted twice would register its listeners
 * twice, and the point of splitting the bundle is that each row owns exactly
 * one thing.
 */
import { mark } from '@hytime/dsh-plugin-kit/host'
import { installSettingsWatcher } from '@hytime/dsh-feature-levels'
import { withTimerService } from '@hytime/dsh-plugin-kit'
import type { HostContext } from '@hytime/dsh-plugin-kit'

export const name = '@hytime/dsh-thinking-effort'
// `timer` is deliberately NOT in the static list: cordis 4.3.0 moved the
// built-in timer to `std:timer`, and a static `inject: ['timer']` parks this
// whole entry on those hosts. `apply` resolves the key the host actually has.
export const inject = ['settings'] as const

/**
 * The Loader entry's config schema. DSH 0.1.7 derives the settings form from
 * it, so it must stay exported from the package entry.
 */
export { Config } from '@hytime/dsh-feature-levels'

export function apply(ctx: HostContext): void {
  mark('apply')
  withTimerService(ctx, (scope) => installSettingsWatcher(scope))
}
