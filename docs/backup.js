import { validate } from './validation.js'

export function readBackup(text) {
  let file
  try {
    file = JSON.parse(text)
  } catch {
    throw Error('This is not a valid JSON file.')
  }
  const data = file?.format === 'issue-preflight-v1' && validate(file.workspace)
  if (!data) throw Error('Choose an Issue Preflight backup that contains up to 250 reports.')
  return data
}

// Assign fresh IDs so a backup cannot overwrite unrelated reports or links.
export function mergeBackup(current, incoming) {
  const clean = validate(current),
    data = validate(incoming)
  if (!clean || !data) throw Error('Check the workspace and backup format.')
  const { rows, decisions } = clean
  let nextId = Math.max(0, ...rows.map((row) => row.id)) + 1
  const fingerprint = ({ id, ...fields }) => JSON.stringify(fields)
  const existing = new Map(rows.map((row) => [fingerprint(row), row.id]))
  const mapping = new Map()
  for (const item of data.rows) {
    const key = fingerprint(item)
    if (!existing.has(key)) {
      if (rows.length >= 250 || nextId > 1e9)
        throw Error('This import would exceed the workspace limit.')
      existing.set(key, nextId)
      rows.push({ ...item, id: nextId++ })
    }
    mapping.set(item.id, existing.get(key))
  }
  for (const [pair, value] of Object.entries(data.decisions)) {
    const ids = pair
      .split('-')
      .map((id) => mapping.get(Number(id)))
      .sort((a, b) => a - b)
    if (ids[0] !== ids[1]) decisions[ids.join('-')] ??= value
  }
  return { rows, decisions }
}
