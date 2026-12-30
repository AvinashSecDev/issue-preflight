import { types, headings } from './templates.js'
export const rules = [
  ['auth', 'Authorization headers', /\b(Authorization\s*:\s*(?:Bearer|Basic)\s+)([^\s,;]+)/gi, 2],
  [
    'credential',
    'Credential assignments',
    /\b((?:password|passwd|api[_-]?key|access[_-]?token|client[_-]?secret)\s*["']?\s*[:=]\s*)("[^"\n]*"|'[^'\n]*'|[^\s,;&}"']+)/gi,
    2,
  ],
  ['email', 'Email addresses', /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, 0],
  ['path', 'Local usernames', /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)([^/\\\r\n]+)/g, 1],
  ['github', 'GitHub tokens', /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, 0],
  ['cookie', 'Cookie headers', /\b((?:Set-Cookie|Cookie)\s*:\s*)([^\r\n]+)/gi, 2],
  [
    'private',
    'Private key blocks',
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    0,
  ],
  ['aws', 'Cloud key IDs', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, 0],
  ['jwt', 'JWT-like tokens', /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g, 0],
  ['url', 'URL credentials', /\b[a-z][a-z0-9+.-]*:\/\/([^\s\/@:]+:[^\s\/@]+)@/gi, 1],
]
export const keys = ['summary', 'steps', 'expected', 'actual', 'environment', 'logs']
export const labels = [
  'Summary',
  'Steps to reproduce',
  'Expected behavior',
  'Actual behavior',
  'Environment',
  'Logs',
]
export const blank = () => ({
  kind: 'web',
  type: 'bug',
  repo: '',
  ...Object.fromEntries(keys.map((k) => [k, ''])),
})
export const prettyNames = { web: 'Web app', api: 'API', cli: 'Command line' }
export const today = (ago = 0, now = Date.now()) => {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ago)
  return d.getTime()
}
export const shortDate = (t) =>
  new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const stamp = (t) =>
  new Date(t).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
export const filled = (r) => keys.slice(0, 5).filter((k) => r[k]?.trim()).length
export const checked = (r) => Boolean(r.test?.passed && r.completed)
export const status = (r) => (checked(r) ? 'verified' : r.completed ? 'completed' : 'draft')
export const isIn = (r, f) =>
  f === 'all' ||
  (f === 'completed'
    ? Boolean(r.completed)
    : f === 'pending'
      ? Boolean(r.completed) && !checked(r)
      : f === status(r))
export function stats(rows) {
  return ['all', 'draft', 'completed', 'verified', 'pending'].map(
    (k) => rows.filter((r) => isIn(r, k)).length,
  )
}
export function history(rows, n, now = Date.now()) {
  return Array.from({ length: n }, (_, i) => {
    const day = today(n - i - 1, now)
    const count = (times) => times.filter((t) => t && today(0, t) === day).length
    return {
      day,
      created: count(rows.map((r) => r.created)),
      completed: count(rows.map((r) => r.completed)),
      verified: count(rows.map((r) => r.test?.passed)),
    }
  })
}
function tokens(s) {
  const skip = new Set(
    'the for and with after when every from into cannot that not app some your while open only this users user page'.split(
      ' ',
    ),
  )
  return new Set(
    (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
      .filter((k) => !skip.has(k) && k.length > 1)
      .map((k) => (k.length > 4 ? k.replace(/s$/, '') : k)),
  )
}
export function similar(a, b) {
  if (!a.summary.trim() || !b.summary.trim()) return 0
  if (a.summary.toLowerCase().trim() === b.summary.toLowerCase().trim()) return 1
  const x = tokens(a.summary),
    y = tokens(b.summary)
  const overlap = [...x].filter((k) => y.has(k)).length
  return overlap < 2 ? 0 : (2 * overlap) / (x.size + y.size)
}
export const pairId = (a, b) => [a.id, b.id].sort((x, y) => x - y).join('-')
export function pairs(rows, decisions = {}) {
  const result = []
  for (let i = 0; i < rows.length; i++)
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i],
        b = rows[j],
        score = similar(a, b),
        key = pairId(a, b)
      if (score >= 0.52) result.push({ a, b, score, key, decision: decisions[key] || '' })
    }
  return result.sort((a, b) => b.score - a.score)
}
const fieldNames = ['repo', ...keys]
export function scan(data, custom = '', active = rules.map((r) => r[0])) {
  const out = { kind: data.kind, type: data.type || 'bug' },
    hits = {},
    parts = {},
    counts = {}
  let hidden = 0
  const extras = [
    ...new Set(
      custom
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ]
  for (const key of fieldNames) {
    const text = data[key] || '',
      found = []
    for (const [id, , regexp, group] of rules) {
      for (const m of text.matchAll(regexp)) {
        const value = m[group]
        if (!value || value === '[MASKED]') continue
        const pos = m.index + (group === 0 ? 0 : m[0].lastIndexOf(value))
        found.push({ id, start: pos, end: pos + value.length })
      }
    }
    for (const word of extras) {
      let i = 0
      while ((i = text.indexOf(word, i)) !== -1) {
        found.push({ id: 'custom', start: i, end: i + word.length })
        i += word.length
      }
    }
    const spans = []
    for (const hit of found.sort((a, b) => a.start - b.start || b.end - a.end)) {
      counts[hit.id] = (counts[hit.id] || 0) + 1
      if (hit.id !== 'custom' && !active.includes(hit.id)) continue
      const prev = spans.at(-1)
      if (prev && hit.start < prev.end) prev.end = Math.max(prev.end, hit.end)
      else spans.push({ ...hit })
    }
    let offset = 0
    parts[key] = []
    for (const { start, end } of spans) {
      parts[key].push(
        { text: text.slice(offset, start) },
        { text: text.slice(start, end), masked: true },
      )
      offset = end
    }
    parts[key].push({ text: text.slice(offset) })
    out[key] = parts[key].map((p) => (p.masked ? '[MASKED]' : p.text)).join('')
    hits[key] = spans.length
    hidden += spans.length
  }
  return { out, parts, counts, hits, hidden }
}
export function formatReport(r, fmt) {
  const labels = headings(r.type)
  const obj = {
    kind: r.kind,
    type: r.type || 'bug',
    repo: r.repo,
    ...Object.fromEntries(keys.map((k) => [k, r[k]])),
  }
  if (fmt === 'json') return JSON.stringify(obj, null, 2)
  const lines = keys.map((k, i) => {
    let text = r[k]?.trim() || 'Not provided'
    if (k === 'logs' && !r[k].trim()) return ''
    if (k === 'logs' && fmt === 'md') {
      let m = 2
      for (const hits of text.matchAll(/`+/g)) m = Math.max(m, hits[0].length)
      const marker = '`'.repeat(m + 1)
      text = marker + 'text\n' + text + '\n' + marker
    }
    if (fmt === 'text') return labels[i].toUpperCase() + '\n' + text
    return (i ? '## ' + labels[i] + '\n\n' : '# ') + text
  })
  if (r.type && r.type !== 'bug') lines.splice(1, 0, 'Report type · ' + types[r.type][0])
  if (r.repo) lines.splice(1, 0, 'Repository · ' + r.repo)
  return lines.filter(Boolean).join('\n\n')
}
export function storeReport(data, prior, id, complete, now = Date.now(), options = {}) {
  const final = scan(data, options.custom, complete ? options.active : undefined).out
  if (!final.summary.trim()) throw Error('Add a short summary first.')
  if (complete && filled(final) !== 5) throw Error('Complete all five required fields.')
  const same =
    prior &&
    fieldNames.every((k) => prior[k] === final[k]) &&
    prior.kind === final.kind &&
    (prior.type || 'bug') === final.type
  return {
    ...final,
    id,
    created: prior?.created || now,
    updated: now,
    completed: complete ? prior?.completed || now : null,
    test: complete && same ? prior.test || null : null,
  }
}
export function verify(record, checks, version, passed, now = Date.now()) {
  if (!record.completed) throw Error('Complete the report first.')
  if (!version.trim()) throw Error('Enter the version or build you tested.')
  if (checks.length !== 3 || !checks[0] || (passed && !checks.every(Boolean)))
    throw Error('Confirm each check before verifying.')
  return {
    ...record,
    updated: now,
    test: {
      version: scan({ ...blank(), summary: version }).out.summary,
      checks,
      passed: passed ? now : null,
      at: now,
    },
  }
}
