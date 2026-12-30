import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import {
  stats,
  pairs,
  scan,
  storeReport,
  verify,
  blank,
  history,
  checked,
  filled,
  isIn,
  formatReport,
  similar,
} from '../docs/engine.js'
import { samples, example } from '../docs/sample.js'
const now = new Date(2026, 11, 29, 16, 18, 40).getTime()
const rows = samples(now)
const first = storeReport(example, null, 1, true, now)
const ok = verify(first, [true, true, true], 'v2.5.0', true, now)
test('status counts and workspace filters agree', () => {
  assert.deepEqual(stats(rows), [38, 7, 31, 18, 13])
  assert.deepEqual(stats([]), [0, 0, 0, 0, 0])
  for (const [j, status] of ['all', 'draft', 'completed', 'verified', 'pending'].entries()) {
    assert.equal(rows.filter((r) => isIn(r, status)).length, stats(rows)[j])
  }
})
test('activity totals and dates reflect the sample records', () => {
  for (const n of [7, 14, 30]) {
    const d = history(rows, n, now)
    assert.equal(d.length, n)
    assert.equal(
      d.reduce((sum, t) => sum + t.completed, 0),
      31,
    )
    assert.equal(
      d.reduce((sum, t) => sum + t.verified, 0),
      18,
    )
  }
  for (const r of rows) {
    assert.ok(r.updated <= now)
    if (checked(r)) assert.ok(r.completed <= r.test.passed)
  }
})
test('duplicate pairs and reversible decisions', () => {
  const matches = pairs(rows)
  assert.equal(matches.length, 2)
  const key = matches[0].key
  assert.equal(pairs(rows, { [key]: 'linked' }).filter((p) => p.decision === 'linked').length, 1)
  assert.equal(pairs(rows, { [key]: 'different' }).filter((p) => !p.decision).length, 1)
  assert.equal(pairs(rows, {}).filter((p) => !p.decision).length, 2)
  assert.equal(similar({ summary: 'UI bug' }, { summary: 'ui BUG' }), 1)
  assert.equal(similar({ summary: 'Issue A' }, { summary: 'Problem B' }), 0)
})
test('missing information prevents completion but allows drafting', () => {
  assert.throws(() => storeReport(blank(), null, 1, false, now))
  const draft = storeReport({ ...blank(), summary: 'Example bug' }, null, 1, false, now)
  assert.equal(filled(draft), 1)
  assert.deepEqual(stats([draft]), [1, 1, 0, 0, 0])
  assert.throws(() => storeReport(draft, draft, 1, true, now))
  const done = storeReport(example, draft, 1, true, now + 10)
  assert.equal(done.created, now)
  assert.deepEqual(stats([done]), [1, 0, 1, 0, 1])
})
test('checklist cannot verify drafts, partial checks or missing versions', () => {
  for (const checks of [[true, false, true], [], [true, true]])
    assert.throws(() => verify(first, checks, '1.0', true, now))
  assert.throws(() => verify(first, [true, true, true], ' ', true, now))
  assert.throws(() => verify({ ...first, completed: null }, [true, true, true], '1.0', true, now))
})
test('successful retest increments only the verified subset, failed retest reverses it', () => {
  assert.deepEqual(stats([ok]), [1, 0, 1, 1, 0])
  const failed = verify(ok, [true, false, false], 'v2.6', false, now + 2000)
  assert.deepEqual(stats([failed]), [1, 0, 1, 0, 1])
  assert.equal(failed.test.version, 'v2.6')
})
test('edits invalidate verification while unchanged saves retain it', () => {
  assert.ok(checked(storeReport(ok, ok, 1, true, now + 1)))
  assert.ok(!checked(storeReport({ ...ok, actual: 'Different failure' }, ok, 1, true, now + 1)))
})
test('masking works on every field and protects saved drafts', () => {
  const draft = storeReport({ ...example, repo: 'demo@example.test' }, null, 1, false, now, {
    active: [],
    custom: 'internal-demo.example',
  })
  const text = JSON.stringify(draft)
  for (const v of ['demo@example.test', 'DEMO_ONLY_TOKEN', 'internal-demo.example', '\\Demo\\'])
    assert.ok(!text.includes(v))
  assert.equal(scan(example, 'internal-demo.example').hidden, 4)
  assert.ok(scan(example, '', []).out.logs.includes('DEMO_ONLY_TOKEN'))
})
test('formats contain the same reviewed fields and omit state and raw values', () => {
  for (const fmt of ['md', 'json', 'text']) {
    const s = formatReport(first, fmt)
    assert.ok(!s.includes('DEMO_ONLY_TOKEN'))
    assert.ok(s.includes('[MASKED]'))
    assert.ok(s.includes(first.summary))
  }
  assert.equal('test' in JSON.parse(formatReport(ok, 'json')), false)
  assert.ok(formatReport({ ...first, logs: 'a\n```\nb' }, 'md').includes('````text'))
})
test('client assets, font files and basic stylesheet structure', () => {
  const s = readFileSync('docs/style.css', 'utf8')
  assert.equal(s.split('{').length, s.split('}').length)
  for (const m of s.matchAll(/url\(([^)]+)\)/g)) assert.ok(existsSync('docs/' + m[1]))
  assert.ok(existsSync('docs/app.js') && existsSync('docs/index.html'))
})

test('Pages uses a subdirectory-safe entry point and browser storage by default', () => {
  const html = readFileSync('docs/index.html', 'utf8')
  assert.match(html, /data-local="no"/)
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(path.startsWith('./'))
    assert.ok(existsSync('docs/' + path))
  }
})
