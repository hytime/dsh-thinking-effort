/** The compaction-policy entry: the plugin's own threshold-based compaction. */
import { installCompactionPolicy } from '@hytime/dsh-feature-compaction'
import { withTimerService } from '@hytime/dsh-plugin-kit'
import type { HostContext } from '@hytime/dsh-plugin-kit'

export const name = '@hytime/dsh-thinking-effort/compaction'
// `timer` is resolved in `apply`: cordis 4.3.0 moved the service to
// `std:timer`, and a static `inject: ['timer']` parks the entry there.
export const inject = ['settings', 'llm'] as const

export function apply(ctx: HostContext): void {
  withTimerService(ctx, (scope) => installCompactionPolicy(scope))
}
