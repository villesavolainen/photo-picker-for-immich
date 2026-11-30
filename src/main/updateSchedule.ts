// Scheduling of the automatic update check. No Electron dependency, so it can be tested.

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000
/** How often to see whether a check is due (the app may stay open for days). */
export const POLL_INTERVAL_MS = 60 * 60 * 1000
/** Delay from startup to the check made at every start, so startup is not slowed down. */
export const STARTUP_DELAY_MS = 5 * 1000

/** Whether an automatic check is due. A last-check time in the future (clock changed) counts as due. */
/**
 * Whether version `a` ("1.2.10", "v1.3.0") is newer than `b`. Pre-release suffixes are ignored;
 * only full releases are offered.
 */
export function isNewerVersion(a: string, b: string): boolean {
  const parse = (v: string): number[] => v.replace(/^v/, '').split('-')[0].split('.').map((n) => Number.parseInt(n, 10) || 0)
  const x = parse(a)
  const y = parse(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d !== 0) return d > 0
  }
  return false
}

export function isCheckDue(lastCheck: number | null | undefined, now: number): boolean {
  if (!lastCheck) return true
  if (lastCheck > now) return true
  return now - lastCheck >= CHECK_INTERVAL_MS
}
