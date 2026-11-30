export interface Release {
  /** null for the Unreleased section. */
  version: string | null
  /** YYYY-MM-DD, or null. */
  date: string | null
  /** Markdown body of the section. */
  notes: string
}
export function parseReleases(text: string): Release[]
export function releaseNotes(text: string, version: string): { notes: string; source: 'version' | 'unreleased' | 'none' }
export function rollChangelog(text: string, version: string, date: string): string | null
