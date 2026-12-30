import { validate } from './docs/validation.js'
export { validate }
// Only the hosting identity boundary supplies the owner. No visitor data selects an account.
const MAX = 1_000_000
const respond = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
    },
  })
const problem = (error, status) => respond({ error }, status)
export async function handle(req, owner, db) {
  if (!owner) return problem('No active workspace.', 401)
  if (!db) return problem('Database unavailable.', 503)
  try {
    if (req.method === 'GET') {
      const record = await db
        .prepare('SELECT revision,content FROM workspaces WHERE owner=?')
        .bind(owner)
        .first()
      return respond({
        account: owner,
        revision: record?.revision || 0,
        workspace: record ? JSON.parse(record.content) : { rows: [], decisions: {} },
      })
    }
    if (req.method !== 'PUT') return problem('Unsupported request.', 405)
    const origin = req.headers.get('Origin')
    if (
      (origin && origin !== new URL(req.url).origin) ||
      req.headers.get('X-Preflight-Request') !== 'save' ||
      !/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type') || '')
    )
      return problem('Request rejected.', 403)
    if (Number(req.headers.get('Content-Length')) > MAX) return problem('Workspace exceeds 1 MB.', 413)
    let data
    try {
      const reader = req.body?.getReader(),
        decoder = new TextDecoder()
      let size = 0,
        text = ''
      if (!reader) return problem('Missing data.', 400)
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > MAX) {
          await reader.cancel()
          return problem('Workspace exceeds 1 MB.', 413)
        }
        text += decoder.decode(value, { stream: true })
      }
      data = JSON.parse(text + decoder.decode())
    } catch {
      return problem('The workspace could not be read.', 400)
    }
    if (data?.account !== owner) return problem('Your workspace changed. Reload before saving.', 409)
    const revision = data.revision
    const clean = validate(data.workspace)
    if (!clean || !Number.isSafeInteger(revision) || revision < 0)
      return problem('Invalid workspace or more than 250 reports.', 422)
    const body = JSON.stringify(clean)
    const result =
      revision === 0
        ? await db
            .prepare(
              'INSERT INTO workspaces(owner,revision,content,updated_at) VALUES (?,1,?,?) ON CONFLICT(owner) DO NOTHING',
            )
            .bind(owner, body, Date.now())
            .run()
        : await db
            .prepare(
              'UPDATE workspaces SET revision=revision+1,content=?,updated_at=? WHERE owner=? AND revision=?',
            )
            .bind(body, Date.now(), owner, revision)
            .run()
    if (result.meta.changes !== 1)
      return problem('This workspace changed elsewhere. Reload the latest version before saving.', 409)
    return respond({ revision: revision + 1 })
  } catch {
    return problem('Storage is temporarily unavailable. Please retry.', 503)
  }
}
