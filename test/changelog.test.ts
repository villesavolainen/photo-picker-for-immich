import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { parseReleases, releaseNotes, rollChangelog } from '../scripts/changelog.mjs'

const SAMPLE = `# Changelog

Intro text.

## Unreleased

### Changed

- Sharper icon.

## 1.0.2 - 2026-11-30

### Added

- New logo.
`

describe('changelog', () => {
  it('takes the notes from Unreleased when the version has no section yet', () => {
    const r = releaseNotes(SAMPLE, 'v1.0.3')
    assert.equal(r.source, 'unreleased')
    assert.equal(r.notes, '### Changed\n\n- Sharper icon.')
  })

  it("takes the notes from the version's own section when it exists", () => {
    const r = releaseNotes(SAMPLE, '1.0.2')
    assert.equal(r.source, 'version')
    assert.equal(r.notes, '### Added\n\n- New logo.')
  })

  it('reports no notes when Unreleased is empty', () => {
    const empty = SAMPLE.replace('### Changed\n\n- Sharper icon.\n', '')
    assert.deepEqual(releaseNotes(empty, '1.0.3'), { notes: '', source: 'none' })
  })

  it('moves Unreleased under the new version and leaves it empty', () => {
    const next = rollChangelog(SAMPLE, 'v1.0.3', '2026-12-01')
    assert.ok(next)
    assert.match(next, /## Unreleased\n\n## 1\.0\.3 - 2026-12-01\n\n### Changed\n\n- Sharper icon\.\n\n## 1\.0\.2 - 2026-11-30/)
    assert.ok(next.startsWith('# Changelog\n\nIntro text.\n\n## Unreleased'))
    assert.ok(next.endsWith('- New logo.\n'))
    // After rolling, the new version's notes come from its own section.
    assert.deepEqual(releaseNotes(next, '1.0.3'), { notes: '### Changed\n\n- Sharper icon.', source: 'version' })
    assert.equal(releaseNotes(next, '1.0.4').source, 'none')
  })

  it('does not roll twice or roll an empty Unreleased', () => {
    const once = rollChangelog(SAMPLE, '1.0.3', '2026-12-01') as string
    assert.equal(rollChangelog(once, '1.0.3', '2026-12-01'), null)
    assert.equal(rollChangelog(once, '1.0.4', '2026-12-02'), null)
  })

  it('handles Windows line endings', () => {
    const r = releaseNotes(SAMPLE.replace(/\n/g, '\r\n'), '1.0.3')
    assert.equal(r.notes, '### Changed\n\n- Sharper icon.')
  })

  it('lists the releases newest first and leaves out empty sections', () => {
    assert.deepEqual(parseReleases(SAMPLE), [
      { version: null, date: null, notes: '### Changed\n\n- Sharper icon.' },
      { version: '1.0.2', date: '2026-11-30', notes: '### Added\n\n- New logo.' }
    ])
    const rolled = rollChangelog(SAMPLE, '1.0.3', '2026-12-01') as string
    assert.deepEqual(parseReleases(rolled).map((r) => r.version), ['1.0.3', '1.0.2'])
  })

  it('the repository changelog has an Unreleased section', () => {
    const text = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
    assert.match(text, /^## Unreleased$/m)
  })
})
