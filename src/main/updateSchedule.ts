// Scheduling of the automatic update check. No Electron dependency, so it can be tested.

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000
/** How often to see whether a check is due (the app may stay open for days). */
export const POLL_INTERVAL_MS = 60 * 60 * 1000
/** Delay from startup to the check made at every start, so startup is not slowed down. */
export const STARTUP_DELAY_MS = 5 * 1000

/** Whether an automatic check is due. A last-check time in the future (clock changed) counts as due. */
export function isCheckDue(lastCheck: number | null | undefined, now: number): boolean {
  if (!lastCheck) return true
  if (lastCheck > now) return true
  return now - lastCheck >= CHECK_INTERVAL_MS
}
