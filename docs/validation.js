const validInteger = (n) => Number.isSafeInteger(n) && n > 0
const time = (n) => validInteger(n) && n < 8640000000000000
const string = (s, max) => typeof s === 'string' && s.length <= max
const lengths = {
  summary: 1000,
  repo: 1000,
  steps: 40000,
  expected: 40000,
  actual: 40000,
  environment: 2000,
  logs: 220000,
}
const types = ['bug', 'feature', 'performance', 'ui', 'docs', 'api', 'tests', 'accessibility']
const fields = Object.keys(lengths)
export function validate(value) {
  const { rows, decisions } = value ?? {}
  if (
    !Array.isArray(rows) ||
    rows.length > 250 ||
    !decisions ||
    typeof decisions !== 'object' ||
    Array.isArray(decisions)
  )
    return null
  const ids = new Set(),
    saved = []
  for (const r of rows) {
    if (
      !r ||
      !validInteger(r.id) ||
      r.id > 1e9 ||
      ids.has(r.id) ||
      !time(r.created) ||
      !time(r.updated) ||
      !(r.completed === null || time(r.completed))
    )
      return null
    if (!['web', 'api', 'cli'].includes(r.kind) || !types.includes(r.type ?? 'bug')) return null
    if (fields.some((k) => !string(r[k], lengths[k])) || !r.summary.trim()) return null
    if (r.completed && ['steps', 'expected', 'actual', 'environment'].some((k) => !r[k].trim()))
      return null
    let test = null
    if (r.test) {
      const { version, at, passed, checks } = r.test
      if (
        !r.completed ||
        !time(at) ||
        !string(version, 500) ||
        !version.trim() ||
        !Array.isArray(checks) ||
        checks.length !== 3 ||
        !checks[0] ||
        !checks.every((v) => typeof v === 'boolean')
      )
        return null
      if (passed !== null && (!time(passed) || !checks.every(Boolean))) return null
      test = { version, at, passed, checks }
    }
    ids.add(r.id)
    saved.push({
      id: r.id,
      kind: r.kind,
      type: r.type ?? 'bug',
      created: r.created,
      updated: r.updated,
      completed: r.completed,
      test,
      ...Object.fromEntries(fields.map((k) => [k, r[k]])),
    })
  }
  const votes = {}
  for (const [id, v] of Object.entries(decisions)) {
    if (!/^[1-9][0-9]*-[1-9][0-9]*$/.test(id) || !['different', 'linked'].includes(v)) return null
    const [x, y] = id.split('-').map(Number)
    if (!ids.has(x) || !ids.has(y) || x >= y) return null
    votes[id] = v
  }
  return { rows: saved, decisions: votes }
}
