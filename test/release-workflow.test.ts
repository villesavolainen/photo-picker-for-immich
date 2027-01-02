import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const read = (name: string): string => readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8')
const workflow = read('release.yml')
const build = read('build.yml')

function step(name: string, from = workflow): string {
  const marker = `      - name: ${name}\n`
  const start = from.indexOf(marker)
  assert.notEqual(start, -1, `missing step: ${name}`)
  const end = from.indexOf('\n      - ', start + marker.length)
  return from.slice(start, end < 0 ? undefined : end)
}

function commands(text: string): string {
  return text
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#') && !line.trimStart().startsWith("trap 'echo"))
    .join('\n')
}

describe('release workflow credential boundaries', () => {
  it('publishes downloaded data without checking out or executing the tag', () => {
    const publishAt = workflow.indexOf('      - name: Publish release\n')
    const jobAt = workflow.indexOf('  publish:\n')
    assert.ok(jobAt >= 0 && publishAt > jobAt)
    assert.doesNotMatch(workflow.slice(jobAt, publishAt), /actions\/checkout/)
    const publish = step('Publish release')
    assert.doesNotMatch(commands(publish), /\bnode\s|\bgit\s|scripts\//)
    assert.match(publish, /dist\/changes\.md/)
    assert.match(publish, /dist\/release-notes\.md/)
    assert.ok(build.indexOf('      - name: Prepare release metadata\n') < build.indexOf('      - name: Keep the files\n'))
  })

  it('runs the changelog script only from verified main and separates push credentials', () => {
    const checkout = step('Check out main for the changelog')
    assert.match(checkout, /ref: main/)
    assert.match(checkout, /persist-credentials: false/)
    const verify = step('Verify main still matches the release')
    assert.match(verify, /released=.*rev-parse/)
    assert.match(verify, /tip=.*rev-parse/)
    assert.match(verify, /\[ "\$released" = "\$tip" \]/)
    const roll = step('Move released changes in CHANGELOG.md')
    assert.match(roll, /steps\.verify-main\.outputs\.eligible == 'true'/)
    assert.match(roll, /GH_TOKEN: ''/)
    assert.match(roll, /node scripts\/changelog\.mjs roll/)
    const push = step('Push the changelog update')
    assert.match(push, /steps\.roll-changelog\.outputs\.changed == 'true'/)
    assert.match(push, /GH_TOKEN: \$\{\{ github\.token \}\}/)
    assert.doesNotMatch(commands(push), /\bnode\s|scripts\//)
    assert.ok(workflow.indexOf('      - name: Verify main still matches the release\n') < workflow.indexOf('      - name: Move released changes in CHANGELOG.md\n'))
    assert.ok(workflow.indexOf('      - name: Move released changes in CHANGELOG.md\n') < workflow.indexOf('      - name: Push the changelog update\n'))
  })
})

describe('release workflow build checks', () => {
  it('starts the packaged app of both systems before anything is uploaded', () => {
    const start = step('Check that the packaged app starts', build)
    assert.match(start, /win-unpacked/)
    assert.match(start, /mac-universal/)
    const at = build.indexOf('      - name: Check that the packaged app starts\n')
    assert.ok(build.indexOf('      - name: Build\n') < at && at < build.indexOf('      - name: Keep the files\n'))
  })

  it('builds a release the same way as a pull request', () => {
    assert.match(workflow, /uses: \.\/\.github\/workflows\/build\.yml/)
    assert.match(build, /^  pull_request:$/m)
  })
})

describe('what a pull request can do', () => {
  it('gets a read-only token and no secrets', () => {
    assert.match(build, /^permissions:\n  contents: read\n/m)
    assert.doesNotMatch(commands(build), /: write|secrets|github\.token|pull_request_target/)
    assert.doesNotMatch(commands(workflow), /pull_request/)
  })

  it('leaves no files to download', () => {
    assert.match(step('Keep the files', build), /if: github\.event_name != 'pull_request'/)
  })
})

describe('publishing with the button', () => {
  it('publishes only when a version was given, and only from main', () => {
    const version = step('Decide the version')
    assert.match(version, /"\$GITHUB_REF" != refs\/heads\/main/)
    assert.match(workflow, /^  publish:\n    needs: \[version, build\]\n(    #.*\n)*    if: needs\.version\.outputs\.version != ''\n/m)
  })

  it('never puts an expression into a script', () => {
    for (const text of [workflow, build]) {
      for (const [script] of text.matchAll(/^ +run: \|\n(?: {10}.*\n|\n)+/gm)) assert.doesNotMatch(script, /\$\{\{/)
    }
  })
})

describe('the page of the app window', () => {
  const page = readFileSync(new URL('../src/renderer/index.html', import.meta.url), 'utf8')
  const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(page)?.[1] ?? ''
  const rules = new Map(policy.split(';').map((rule) => rule.trim().split(/\s+/)).map(([name, ...values]) => [name, values.join(' ')]))

  it('runs only its own scripts and loads nothing from elsewhere', () => {
    assert.equal(rules.get('default-src'), "'self'")
    assert.equal(rules.get('script-src'), "'self'")
  })

  it('allows no plugins, no base address and no form targets', () => {
    assert.equal(rules.get('object-src'), "'none'")
    assert.equal(rules.get('base-uri'), "'none'")
    assert.equal(rules.get('form-action'), "'none'")
  })
})

