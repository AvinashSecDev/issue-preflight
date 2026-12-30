import { test } from 'node:test'
import assert from 'node:assert/strict'
const elements = new Map(),
  events = {},
  cache = new Map()
class NodeStub {
  constructor(id) {
    this.id = id
    this.open = false
    this.style = {}
    this.dataset = {}
    this.checked = false
    this.value = ''
    if (id) elements.set(id, this)
  }
  set innerHTML(s) {
    this.html = s
    for (const m of s.matchAll(/<[^>]*? id="([^"]+)"[^>]*>/g)) {
      const e = new NodeStub(m[1])
      e.checked = /\schecked/.test(m[0])
      e.disabled = /\sdisabled/.test(m[0])
    }
  }
  get innerHTML() {
    return this.html
  }
  append() {}
  setAttribute() {}
  focus() {}
  showModal() {
    this.open = true
  }
  close() {
    this.open = false
  }
}
for (const id of ['app', 'dialog', 'header', 'toast']) new NodeStub(id)
globalThis.localStorage = { getItem: (k) => cache.get(k) || null, setItem: (k, v) => cache.set(k, v) }
globalThis.document = {
  getElementById: (id) => elements.get(id) || null,
  createElement: () => new NodeStub(),
  addEventListener: (ev, f) => (events[ev] = f),
}
globalThis.window = { scrollTo() {}, addEventListener() {} }
globalThis.ResizeObserver = class {
  disconnect() {}
  observe() {}
}
const el = (id) => elements.get(id)
const click = (a, args = {}) =>
  events.click({ target: { closest: () => ({ dataset: { do: a, ...args } }) } })
const change = (id, opts = {}) => events.change({ target: Object.assign(el(id), opts) })
const html = (id) => el(id).html
test('app events through a simulated document', async () => {
  const timer = globalThis.setTimeout
  globalThis.setTimeout = () => 0
  try {
    await import('../docs/app.js')
    await click('switch', { mode: 'sample' })
    assert.match(html('app'), /Total reports/)
    assert.match(html('plot'), /linearGradient/)
    change('range', { value: '14' })
    assert.equal([...html('plot').matchAll(/data-date="/g)].length, 14)
    await click('guide')
    assert.match(html('dialog'), /Your first bug report/)
    await click('close')
    await click('dupes')
    await click('compare', { key: '32-38' })
    assert.match(html('dialog'), /Link duplicates/)
    await click('decision', { key: '32-38', choice: 'linked' })
    assert.match(html('app'), /Reviewed \(1\)/)
    await click('resolved')
    await click('compare', { key: '32-38' })
    await click('decision', { key: '32-38', choice: '' })
    await click('workspace')
    await click('switch', { mode: 'own' })
    assert.match(html('app'), /Start your first report/)
    await click('new')
    await click('example')
    assert.equal(el('score').textContent, '5 / 5')
    await click('saveDraft')
    assert.ok(!html('dialog').includes('DEMO_ONLY_TOKEN'))
    await click('storeDraft')
    await click('filter', { filter: 'draft' })
    assert.match(html('results'), /CSV export/)
    await click('open', { id: '1' })
    await click('edit')
    await click('review')
    assert.match(html('comparison'), /MASKED/)
    await click('raw')
    assert.match(html('comparison'), /Original/)
    await click('export')
    assert.equal(el('complete-report').disabled, true)
    change('reviewed', { checked: true })
    assert.equal(el('complete-report').disabled, false)
    await click('finish')
    await click('open', { id: 1 })
    await click('retest')
    events.input({ target: Object.assign(el('build'), { value: 'v2.6.0' }) })
    for (let i = 0; i < 3; i++) change('test' + i, { checked: true })
    assert.equal(el('verify-btn').disabled, false)
    await click('passed')
    assert.match(html('app'), /100% of completed/)
    await click('open', { id: 1 })
    await click('retest')
    events.input({ target: Object.assign(el('build'), { value: 'v2.6.1' }) })
    change('test0', { checked: true })
    await click('failed')
    assert.match(html('app'), />0% of completed/)
    await click('switch', { mode: 'sample' })
    assert.match(html('app'), />38<\//)
    assert.ok(!JSON.stringify([...cache]).includes('DEMO_ONLY_TOKEN'))
  } finally {
    globalThis.setTimeout = timer
  }
})

test('database flow loads, saves masked data, reloads the report and keeps unsynced edits on conflict', async () => {
  const timer = globalThis.setTimeout,
    originalFetch = globalThis.fetch
  globalThis.setTimeout = () => 0
  let remote = { account: 'sample-user', revision: 0, workspace: { rows: [], decisions: {} } }
  let lastBody
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/workspace')
    if (options.method !== 'PUT') return Response.json(remote)
    lastBody = options.body
    const data = JSON.parse(lastBody)
    if (remote.revision !== data.revision) return Response.json({ error: 'Stale copy' }, { status: 409 })
    remote = { ...data, revision: remote.revision + 1 }
    return Response.json({ revision: remote.revision })
  }
  try {
    el('header').dataset = { local: 'yes', initials: 'IP' }
    await import('../docs/app.js?session=a')
    await new Promise((resolve) => setImmediate(resolve))
    assert.match(html('app'), /Local database/)
    assert.match(html('app'), /Start your first report/)
    await click('new')
    await click('example')
    await click('saveDraft')
    await click('storeDraft')
    assert.equal(remote.revision, 1)
    assert.ok(!lastBody.includes('DEMO_ONLY_TOKEN') && !lastBody.includes('internal-demo.example'))
    assert.match(lastBody, /MASKED/)
    await import('../docs/app.js?session=b')
    await new Promise((resolve) => setImmediate(resolve))
    assert.match(html('app'), /CSV export/)
    remote.revision++
    await click('new')
    await click('example')
    await click('saveDraft')
    await click('storeDraft')
    assert.match(html('dialog'), /Stale copy/)
    assert.match(html('stage'), /CSV export/)
    assert.equal(remote.workspace.rows.length, 1)
  } finally {
    globalThis.fetch = originalFetch
    globalThis.setTimeout = timer
  }
})
