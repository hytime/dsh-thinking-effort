import { hasNativeOpenCodeSessionHeader } from './version-map.js'

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

/** Read the DSH release version the web shell injects as `__DSH_BOOT__.release`. */
export function readDshBootReleaseVersion(source: unknown = globalThis): string | undefined {
  const boot = record(source)?.__DSH_BOOT__
  const release = record(record(boot)?.release)
  const version = release?.version
  return typeof version === 'string' ? version : undefined
}

/**
 * Whether the active browser Host already owns OpenCode session Header support.
 *
 * Hosts that predate `__DSH_BOOT__.release` cannot tell us their version, so
 * they keep the plugin switch rather than silently losing the capability.
 */
export function hasNativeOpenCodeSessionHeaderFromBoot(source: unknown = globalThis): boolean {
  return hasNativeOpenCodeSessionHeader(readDshBootReleaseVersion(source))
}
