// Release notes from CHANGELOG.md.
//
//   node scripts/changelog.mjs notes <version>         prints the notes for <version>
//   node scripts/changelog.mjs roll <version> <date>   moves Unreleased under "## <version> - <date>"
//
// The notes for a version come from its own section ("## 1.2.0 - ...") if the changelog already
// has one, otherwise from "## Unreleased". `roll` rewrites CHANGELOG.md in place and prints
// "rolled" or "unchanged" (nothing under Unreleased, or the version already has a section).
//
// The app also imports parseReleases() to show the release notes in the "What's new" view.

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const UNRELEASED = /^## +\[?Unreleased\]?\s*$/i

/** Splits the changelog into the text before the first "## " heading and the sections. */
function parse(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const sections = []
  const head = []
  let current = null
  for (const line of lines) {
    if (line.startsWith('## ')) {
      current = { heading: line, body: [] }
      sections.push(current)
    } else if (current) {
      current.body.push(line)
    } else {
      head.push(line)
    }
  }
  return { head, sections }
}

/** The version a "## " heading names: "## 1.2.0 - 2026-12-01" and "## [1.2.0]" give "1.2.0". */
function headingVersion(heading) {
  const m = heading.match(/^## +\[?v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]?/)
  return m ? m[1] : null
}

/** Section body without leading and trailing blank lines. */
function trimBody(body) {
  const lines = [...body]
  while (lines.length && !lines[0].trim()) lines.shift()
  while (lines.length && !lines.at(-1).trim()) lines.pop()
  return lines.join('\n')
}

/**
 * All sections with entries, newest first: { version, date, notes }. The Unreleased section has
 * version null; empty sections are left out.
 */
export function parseReleases(text) {
  const releases = []
  for (const s of parse(text).sections) {
    const notes = trimBody(s.body)
    if (!notes) continue
    if (UNRELEASED.test(s.heading)) {
      releases.push({ version: null, date: null, notes })
      continue
    }
    const version = headingVersion(s.heading)
    if (!version) continue
    const date = s.heading.match(/(\d{4}-\d{2}-\d{2})/)
    releases.push({ version, date: date ? date[1] : null, notes })
  }
  return releases
}

/** Returns { notes, source } where source is 'version', 'unreleased' or 'none'. */
export function releaseNotes(text, version) {
  const v = version.replace(/^v/, '')
  const { sections } = parse(text)
  const own = sections.find((s) => headingVersion(s.heading) === v)
  if (own) {
    const notes = trimBody(own.body)
    if (notes) return { notes, source: 'version' }
  }
  const unreleased = sections.find((s) => UNRELEASED.test(s.heading))
  if (unreleased) {
    const notes = trimBody(unreleased.body)
    if (notes) return { notes, source: 'unreleased' }
  }
  return { notes: '', source: 'none' }
}

/**
 * Moves the Unreleased entries under a new "## <version> - <date>" heading and leaves an empty
 * Unreleased section. Returns the new text, or null when there is nothing to move.
 */
export function rollChangelog(text, version, date) {
  const v = version.replace(/^v/, '')
  const { head, sections } = parse(text)
  if (sections.some((s) => headingVersion(s.heading) === v)) return null
  const idx = sections.findIndex((s) => UNRELEASED.test(s.heading))
  if (idx < 0) return null
  const body = trimBody(sections[idx].body)
  if (!body) return null
  const rolled = [
    { heading: '## Unreleased', body: [''] },
    { heading: `## ${v} - ${date}`, body: ['', body, ''] }
  ]
  sections.splice(idx, 1, ...rolled)
  const out = [...head]
  for (const s of sections) out.push(s.heading, ...s.body)
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n')
}

function main(argv) {
  const [cmd, version, date] = argv
  const file = new URL('../CHANGELOG.md', import.meta.url)
  const text = readFileSync(file, 'utf8')
  if (cmd === 'notes' && version) {
    process.stdout.write(releaseNotes(text, version).notes)
    return 0
  }
  if (cmd === 'roll' && version && date) {
    const next = rollChangelog(text, version, date)
    if (next === null) {
      console.log('unchanged')
    } else {
      writeFileSync(file, next)
      console.log('rolled')
    }
    return 0
  }
  console.error('usage: changelog.mjs notes <version> | roll <version> <YYYY-MM-DD>')
  return 2
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = main(process.argv.slice(2))
}
