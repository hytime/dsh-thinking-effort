import { describe, expect, it } from 'vitest'
import { Context, Service } from '@deepseek-ai/cordis'
import { apply, inject } from '../src/index.js'

/** A cordis 4.3-style timer: the service key is `std:timer`, not `timer`. */
class StdTimer extends Service {
  constructor(ctx: Context) {
    super(ctx, 'std:timer')
    // The installed cordis 4.0.x typings predate the std namespace; the service
    // itself accepts any string key at runtime, which is what this test proves.
    ctx.mixin('std:timer' as never, ['timeout', 'interval', 'throttle', 'debounce', 'setTimeout', 'setInterval'] as never)
  }
  timeout(): () => void { return () => undefined }
}

/** A pre-4.3 timer: the plain `timer` key. */
class LegacyTimer extends Service {
  constructor(ctx: Context) {
    super(ctx, 'timer')
    ctx.mixin('timer' as never, ['timeout', 'interval', 'throttle', 'debounce', 'setTimeout', 'setInterval'] as never)
  }
  timeout(): () => void { return () => undefined }
}

describe('the host entries on both timer service keys', () => {
  it('declares no static timer dependency', () => {
    expect(inject).toEqual(['settings'])
  })

  it.each([
    ['std:timer (cordis 4.3)', StdTimer],
    ['timer (cordis <= 4.2)', LegacyTimer],
  ])('activates on a host that provides %s', async (_label, Timer) => {
    const root = new Context()
    root.provide('settings', {
      update: async () => undefined,
      describe: () => [],
    })
    await root.plugin(Timer).await()
    const fiber = await root.plugin({ inject, apply: apply as never }).await() as { uid?: number }
    expect(fiber).toBeTruthy()
    // The apply now runs inside a dynamic inject for the host's timer key, which
    // is what gives it the mixed-in ctx.timeout it schedules fills with.
  })
})
