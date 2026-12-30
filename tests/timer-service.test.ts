import { describe, expect, it } from 'vitest'
import { withTimerService } from '../packages/kit/src/compat/timer-service.js'

function ctxWith(get: (name: string, strict?: boolean) => unknown, inject: (deps: string[], cb: (scope: unknown) => void) => unknown) {
  return { get, inject } as never
}

describe('withTimerService', () => {
  it('runs body for the first key whose dynamic inject resolves', () => {
    const seen: string[] = []
    let started = 0
    const ctx = ctxWith(
      () => undefined,
      (deps, cb) => { if (deps[0] === 'std:timer') cb({ timeout: () => undefined }); return { deps } },
    )
    withTimerService(ctx, () => { started += 1; seen.push('body') })
    expect(started).toBe(1)
    expect(seen).toEqual(['body'])
  })

  it('falls back to the body on a host without inject and without a timer key', () => {
    let started = 0
    withTimerService({ get: () => undefined } as never, () => { started += 1 })
    expect(started).toBe(1)
  })

  it('runs the body at most once when both keys eventually resolve', () => {
    const callbacks: Array<() => void> = []
    const ctx = ctxWith(
      () => undefined,
      (_deps, cb) => { callbacks.push(() => cb({ timeout: () => undefined })); return {} },
    )
    let started = 0
    withTimerService(ctx, () => { started += 1 })
    expect(callbacks).toHaveLength(2)
    for (const run of callbacks) run()
    expect(started).toBe(1)
  })
})
