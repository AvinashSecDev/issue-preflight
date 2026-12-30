import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { handle, validate } from '../workspace.mjs'
import { example } from '../docs/sample.js'
import { storeReport, formatReport, verify } from '../docs/engine.js'
import { types, githubUrl, answer } from '../docs/templates.js'

function database(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync('schema.sql', 'utf8'))
  return {
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
        bind(...args) {
          return { first: () => stmt.get(...args), run: () => ({ meta: stmt.run(...args) }) }
        },
      }
    },
  }
}
const addr = 'https://preflight.test/api/workspace'
const report = storeReport(example, null, 1, true)
const workspace = { rows: [report], decisions: {} }
const load = (db, user) => handle(new Request(addr), user, db)
const save = (db, user, revision, data = workspace, account = user, origin = 'https://preflight.test') =>
  handle(
    new Request(addr, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Preflight-Request': 'save', origin },
      body: JSON.stringify({ revision, account, workspace: data }),
    }),
    user,
    db,
  )
test('requires an identity, same origin and a matching session', async (t) => {
  const db = database(t)
  assert.equal((await load(db, null)).status, 401)
  assert.equal((await save(db, null, 0)).status, 401)
  assert.equal((await save(db, 'a', 0, workspace, 'b')).status, 409)
  assert.equal((await save(db, 'a', 0, workspace, 'a', 'https://other.test')).status, 403)
  assert.equal((await load(null, 'a')).status, 503)
})
test('workspace saves are isolated, never cached and reload across sessions', async (t) => {
  const db = database(t)
  assert.equal((await save(db, 'a', 0)).status, 200)
  const other = await (await load(db, 'b')).json()
  assert.deepEqual(other.workspace, { rows: [], decisions: {} })
  assert.equal(other.revision, 0)
  const res = await load(db, 'a')
  assert.match(res.headers.get('Cache-Control'), /no-store/)
  const a = await res.json()
  assert.deepEqual(a.workspace, workspace)
  assert.equal(a.revision, 1)
  assert.ok(!JSON.stringify(a).includes('DEMO_ONLY_TOKEN'))
})
test('a stale tab cannot overwrite a newer update or restore deleted reports', async (t) => {
  const db = database(t)
  assert.equal((await save(db, 'a', 0)).status, 200)
  assert.equal((await save(db, 'a', 0)).status, 409)
  const checked = { rows: [verify(report, [true, true, true], '3.0', true)], decisions: {} }
  assert.equal((await save(db, 'a', 1, checked)).status, 200)
  assert.equal((await save(db, 'a', 1)).status, 409)
  assert.deepEqual((await (await load(db, 'a')).json()).workspace, checked)
  assert.equal((await save(db, 'a', 2, { rows: [], decisions: {} })).status, 200)
  assert.equal((await save(db, 'a', 2)).status, 409)
  assert.equal((await (await load(db, 'a')).json()).workspace.rows.length, 0)
})
test('invalid data, excess size, duplicate IDs and dangling links are rejected', async (t) => {
  const db = database(t)
  assert.equal((await save(db, 'a', 0, { rows: [report, report], decisions: {} })).status, 422)
  assert.equal((await save(db, 'a', 0, { rows: [report], decisions: { '1-2': 'linked' } })).status, 422)
  assert.equal((await save(db, 'a', 0, { junk: 'x'.repeat(1000000) })).status, 413)
  assert.equal(validate({ rows: [{ ...report, type: 'unknown' }], decisions: {} }), null)
  assert.equal(validate({ rows: [{ ...report, raw: 'private' }], decisions: {} }).rows[0].raw, undefined)
})
test('each report template has an export and can be saved', () => {
  assert.equal(Object.keys(types).length, 8)
  for (const type of Object.keys(types)) {
    const data = storeReport({ ...example, type }, null, 1, true)
    assert.equal(validate({ rows: [data], decisions: {} }).rows[0].type, type)
    assert.ok(formatReport(data, 'md').includes(types[type][1]))
  }
})
test('GitHub handoff carries only an allowed repository and the guide keeps security reports private', () => {
  assert.equal(
    githubUrl('https://github.com/owner/repo.git'),
    'https://github.com/owner/repo/issues/new/choose',
  )
  for (const v of [
    'owner/..',
    'owner/repo#text',
    'url://elsewhere/owner/project',
    'owner/repo?body=demo',
  ])
    assert.equal(githubUrl(v), '')
  assert.match(answer('security flaw'), /private/i)
})

import { readBackup, mergeBackup } from '../docs/backup.js'
test('backup imports remap links, preserve existing rows and skip identical copies', () => {
  const a = { ...report, summary: 'Another bug' },
    b = { ...report, id: 2, summary: 'Third bug' }
  const incoming = { rows: [a, b], decisions: { '1-2': 'linked' } }
  const data = readBackup(JSON.stringify({ format: 'issue-preflight-v1', workspace: incoming }))
  const merged = mergeBackup(workspace, data)
  assert.equal(merged.rows.length, 3)
  assert.deepEqual(merged.decisions, { '2-3': 'linked' })
  assert.equal(workspace.rows.length, 1)
  assert.deepEqual(mergeBackup(merged, data), merged)
})
test('backup importer rejects unknown formats and incomplete reports', () => {
  assert.throws(() => readBackup('not json'))
  assert.throws(() => readBackup(JSON.stringify({ workspace })))
  assert.throws(() =>
    readBackup(
      JSON.stringify({ format: 'issue-preflight-v1', workspace: { rows: [{}], decisions: {} } }),
    ),
  )
})
