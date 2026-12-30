import type { HostContext } from '../host/types.js'

/**
 * The Cordis timer service keys the built-in timer has lived under.
 *
 * Cordis 4.3.0 moved the timer into its `std` namespace: the key is
 * `std:timer`, `ctx.std.timer` / `ctx.get('std:timer')` reads it, and the
 * mixed-in `ctx.timeout()` helpers require a fiber that injected `std:timer`.
 * Releases up to cordis 4.2.x expose the plain `timer` key instead. Both
 * spellings are live inside the supported DSH range, and one static `inject`
 * array cannot name both: Cordis activates a fiber only when EVERY declared
 * service exists, and these two keys are alternatives — never a pair.
 */
export type TimerServiceKey = 'std:timer' | 'timer'

/** Both spellings, newest first. */
export const TIMER_SERVICE_KEYS: readonly TimerServiceKey[] = ['std:timer', 'timer']

/**
 * Run `body` once, with the timer service whichever key this host provides.
 *
 * A static `inject: ['timer']` survives through cordis 4.2.x and parks the
 * whole fiber on 4.3.0, where the key is `std:timer` — every feature of this
 * plugin would silently never activate. A probe made at `apply` time is not
 * enough either: the timer service may still be loading when this entry's
 * fiber starts, and a strict `ctx.get` answers `undefined` for a service whose
 * provider is not yet active. So the helper asks Cordis to inject EACH key and
 * runs the body for whichever one resolves; `started` makes the second a
 * no-op. Cordis wakes a pending dynamic `ctx.inject` when its service arrives,
 * in either spelling, which is what makes this sequence safe regardless of
 * load order.
 *
 * A host that provides neither key (a trimmed profile or a minimal test
 * context without an `inject` function) passes through unchanged: with no
 * `inject` available the body runs against the context it was given, and with
 * `inject` but no timer this entry waits exactly as a static `inject` would
 * have.
 *
 * @param ctx - Host context the entry was applied with.
 * @param body - The plugin's work, run with the host's timer service in scope.
 * @returns The dynamic fibers Cordis created, so a test can observe them.
 */
export function withTimerService(ctx: HostContext, body: (scope: HostContext) => void): readonly unknown[] {
  if (typeof ctx.inject !== 'function') {
    // A minimal host context without `inject` already hands the entry a ready
    // `timeout` on the context itself (the fixtures and the Loader both do).
    body(ctx)
    return []
  }
  let started = false
  const start = (scope: HostContext): void => {
    if (started) return
    started = true
    body(scope)
  }
  return TIMER_SERVICE_KEYS.map((key) =>
    ctx.inject!([key], (scope) => start(scope as unknown as HostContext)))
}
