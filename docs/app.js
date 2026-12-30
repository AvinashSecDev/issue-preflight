import { readBackup, mergeBackup } from './backup.js'
import { types, headings, githubUrl, answer } from './templates.js'
import { ic } from './icons.js'
import {
  blank,
  keys,
  labels,
  prettyNames,
  rules,
  scan,
  formatReport,
  filled,
  stats,
  history,
  shortDate,
  stamp,
  checked,
  status,
  isIn,
  pairs,
  similar,
  pairId,
  storeReport,
  verify,
} from './engine.js'
import { samples, example } from './sample.js'
const $ = (id) => document.getElementById(id),
  app = $('app'),
  dialog = $('dialog')
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const set = (id, txt) => ($(id).textContent = txt)
const button = (action, txt, icon = '', style = 'btn', extra = '') =>
  `<button type="button" class="${style}" data-do="${action}" ${extra}>${icon ? ic(icon) : ''}${txt}</button>`
const iconButton = (action, icon, txt, extra = '') =>
  button(action, '', icon, 'icon-btn', `aria-label="${esc(txt)}" title="${esc(txt)}" ${extra}`)
const opt = (v, t, s) => `<option value="${esc(v)}" ${v === s ? 'selected' : ''}>${esc(t)}</option>`
const selector = (id, label, opts, sel) =>
  `<div class="select"><select id="${id}" aria-label="${label}">${opts.map(([v, t]) => opt(v, t, sel)).join('')}</select>${ic('ChevronDown', 15)}</div>`
const plain = (name, val) =>
  `<div class="detail"><strong>${name}</strong><div>${esc(val) || 'Not provided'}</div></div>`
const storeKey = 'ip-dashboard-demo-3',
  personalKey = 'ip-dashboard-user-3'
const statusName = { draft: 'Draft', completed: 'Completed', verified: 'Verified' }
const stateIcon = { draft: 'FilePenLine', completed: 'CircleCheck', verified: 'BadgeCheck' }
const filterNames = {
  all: 'All reports',
  draft: 'Drafts',
  completed: 'All completed',
  pending: 'Awaiting verification',
  verified: 'Verified fixes',
}
let canSave = true
function read(key, fallback) {
  try {
    const data = JSON.parse(localStorage.getItem(key))
    return Array.isArray(data?.rows) && data?.decisions ? data : fallback()
  } catch {
    return fallback()
  }
}
const meta = $('header').dataset
const local = meta.local === 'yes'
const project = 'https://github.com/AvinashSecDev/issue-preflight'
const spaces = {
  sample: read(storeKey, () => ({ rows: samples(), decisions: {} })),
  own: read(personalKey, () => ({ rows: [], decisions: {} })),
  database: { rows: [], decisions: {} },
}
let mode = local ? 'database' : 'own'
let rows = spaces[mode].rows,
  decisions = spaces[mode].decisions,
  revision = 0,
  account = '',
  snapshot = '',
  busy = false,
  databaseReady = false
const modeName = () =>
  mode === 'database' ? 'Local database' : mode === 'own' ? 'On this device' : 'Sample data'
const locationText = () => (mode === 'database' ? 'to your local database' : 'to this browser')
const repoLink = () =>
  `<a class="btn small project-link" href="${project}" target="_blank" rel="noopener noreferrer" aria-label="View project on GitHub">${ic('GitBranch', 16)} GitHub</a>`
async function loadDatabase() {
  const res = await fetch('/api/workspace', { cache: 'no-store', credentials: 'same-origin' })
  if (!res.ok) throw Error('Could not open the local database. Restart the server and try again.')
  const data = await res.json()
  if (!data.account || !data.workspace || !Array.isArray(data.workspace.rows))
    throw Error('Local database unavailable.')
  revision = data.revision
  account = data.account
  spaces.database = data.workspace
  databaseReady = true
  snapshot = JSON.stringify(data.workspace)
  if (mode === 'database') {
    rows = data.workspace.rows
    decisions = data.workspace.decisions
  }
}
async function persist() {
  if (mode !== 'database') {
    try {
      localStorage.setItem(
        mode === 'sample' ? storeKey : personalKey,
        JSON.stringify({ rows, decisions }),
      )
      canSave = true
    } catch {
      canSave = false
    }
    return true
  }
  if (!databaseReady || busy) return false
  const workspace = { rows, decisions }
  busy = true
  app.inert = true
  $('header').inert = true
  if (dialog.open) dialog.close()
  $('toast').textContent = 'Saving to your workspace…'
  $('toast').hidden = false
  try {
    const res = await fetch('/api/workspace', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Preflight-Request': 'save' },
      body: JSON.stringify({ account, revision, workspace }),
    })
    const data = await res.json()
    if (!res.ok || !Number.isInteger(data.revision))
      throw Error(data.error || 'Save failed. Check your connection.')
    revision = data.revision
    snapshot = JSON.stringify(workspace)
    canSave = true
    return true
  } catch (error) {
    spaces.database = JSON.parse(snapshot)
    rows = spaces.database.rows
    decisions = spaces.database.decisions
    if (editor?.r) editor.r = find(editor.r.id)
    if (editor) unsaved = true
    modal(
      'Changes were not saved',
      `<p>${esc(error.message)}</p><p>Keep a copy of any edits before reloading. We have kept your previous saved data.</p><div class="actions end">${button('close', 'Go back')}${button('reload', 'Reload page', 'RefreshCcw', 'btn primary')}</div>`,
    )
    return false
  } finally {
    busy = false
    app.inert = false
    $('header').inert = false
    $('toast').hidden = true
  }
}
async function boot() {
  let trouble = false
  if (local)
    try {
      await loadDatabase()
    } catch {
      trouble = true
      mode = 'own'
      rows = spaces.own.rows
      decisions = spaces.own.decisions
    }
  render()
  if (trouble) notify('Local database unavailable. Using browser storage.')
}
let page = 'home',
  filter = 'all',
  query = '',
  days = 7,
  offset = 0,
  showAllPairs = false,
  editor = null,
  toastTimer,
  unsaved = false,
  confirmFn = null,
  activeId = null
function notify(s) {
  $('toast').textContent = canSave ? s : s + ' · Session only. Browser storage unavailable.'
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4200)
}
function modal(title, body, wide = false) {
  dialog.className = wide ? 'wide' : ''
  dialog.innerHTML = `<div class="modal-top"><h2 id="dialogtitle">${esc(title)}</h2>${iconButton('close', 'X', 'Close')}</div><div class="modal-content">${body}</div>`
  dialog.setAttribute('aria-labelledby', 'dialogtitle')
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function confirmAction(title, message, action, fn, destructive = false) {
  confirmFn = fn
  modal(
    title,
    `<p>${esc(message)}</p><div class="actions end">${button('close', 'Cancel')}${button('confirm', action, '', destructive ? 'btn danger' : 'btn primary')}</div>`,
  )
}
function guard(fn) {
  if (editor && unsaved)
    confirmAction(
      'Leave this draft?',
      'Your latest changes have not been saved. You can stay and save the masked draft before leaving.',
      'Leave editor',
      () => {
        unsaved = false
        fn()
      },
      true,
    )
  else fn()
}
function nav(dest, fl = 'all') {
  editor = null
  unsaved = false
  page = dest
  query = ''
  filter = fl
  offset = 0
  showAllPairs = false
  if (dialog.open) dialog.close()
  render()
  window.scrollTo(0, 0)
}
function sorted() {
  return [...rows].sort((a, b) => b.updated - a.updated || b.id - a.id)
}
function ago(t) {
  const d = Math.max(0, Math.floor((Date.now() - t) / 60000))
  return d < 1
    ? 'Just now'
    : d < 60
      ? d + ' min ago'
      : d < 1440
        ? Math.floor(d / 60) + ' hr ago'
        : shortDate(t)
}
function header() {
  $('header').innerHTML =
    `<div class="topwrap"><button class="brand" data-do="home"><img width="35" height="35" src="./brand.svg" alt="">Issue Preflight</button>
 <nav aria-label="Main">${[
   ['home', 'Dashboard', 'LayoutDashboard'],
   ['reports', 'My reports', 'Files'],
   ['dupes', 'Duplicates', 'Copy'],
 ]
   .map(([v, t, i]) => button(v, t, i, 'nav-item', v === page ? 'aria-current="page"' : ''))
   .join('')}</nav>
 <div class="toolbar">${button('guide', '<span>Quick guide</span>', 'BookOpen', 'quiet help', 'aria-label="Quick guide"')}${repoLink()}<button class="avatar" aria-label="Workspace options" data-do="workspace">${ic('UserRound')}</button></div></div>`
}
const workspaceBtn = () =>
  button(
    'workspace',
    modeName() + ic('ChevronDown', 14),
    mode === 'sample' ? 'FlaskConical' : 'Database',
    'context',
  )
function title(t, extra = '') {
  return `<div class="page-head"><div class="page-label"><h1>${t}</h1>${workspaceBtn()}</div><div class="actions">${extra}${button('new', 'New report', 'Plus', 'btn primary')}</div></div>`
}
function metrics() {
  const [all, draft, done, verified] = stats(rows)
  const data = [
    ['Total reports', all, 'Files', 'blue', 'all', 'Across all projects'],
    ['Drafts', draft, 'FilePenLine', 'amber', 'draft', 'In progress'],
    ['Completed', done, 'CircleCheck', 'green', 'completed', 'Including verified fixes'],
    [
      'Verified fixes',
      verified,
      'BadgeCheck',
      'purple',
      'verified',
      done ? Math.round((100 * verified) / done) + '% of completed' : 'No completed reports',
    ],
  ]
  return `<div class="metrics">${data.map(([t, n, icon, c, k, sub]) => `<button class="stat" data-do="filter" data-filter="${k}"><div class="stat-head"><span class="tile ${c}">${ic(icon, 20)}</span>${t}</div><div class="stat-foot"><span class="big">${n}</span><span>${sub}</span></div></button>`).join('')}</div>`
}
function plotBox() {
  return `<section class="card plot-card"><div class="section-head"><h2>Report activity</h2>${selector(
    'range',
    'Activity period',
    [
      ['7', 'Last 7 days'],
      ['14', 'Last 14 days'],
      ['30', 'Last 30 days'],
    ],
    String(days),
  )}</div><div class="legend"><span><i></i>Completed</span><span><i></i>Verified fixes</span></div><div id="plot"></div></section>`
}
function drawPlot() {
  const area = $('plot')
  if (!area) return
  const data = history(rows, days),
    w = Math.max(200, area.clientWidth || 600),
    h = 191,
    x0 = 23,
    x1 = w - 16,
    y0 = 13,
    y1 = h - 30
  const interval = Math.max(
      1,
      Math.ceil(Math.max(...data.map((r) => Math.max(r.completed, r.verified))) / 4),
    ),
    max = interval * 4
  const dx = (x1 - x0) / (days - 1),
    px = (i) => x0 + i * dx,
    py = (v) => y1 - ((y1 - y0) * v) / max
  const layers = [
    ['completed', '#078469', 'g'],
    ['verified', '#8263d4', 'v'],
  ]
  const grid = Array.from(
    { length: 5 },
    (_, i) =>
      `<text x="1" y="${py(interval * i) + 4}">${i * interval}</text><line x1="${x0}" x2="${w - 3}" y1="${py(interval * i)}" y2="${py(interval * i)}" stroke="#e6eaea" stroke-dasharray="4 4" />`,
  ).join('')
  const tickCount = Math.min(days, Math.max(2, Math.min(8, Math.floor((w - 10) / 58))))
  const ticks = Array.from({ length: tickCount }, (_, k) => {
    const i = Math.round((k * (days - 1)) / (tickCount - 1))
    return `<text x="${k === 0 ? x0 - 10 : k === tickCount - 1 ? w - 2 : px(i)}" y="${h - 4}" text-anchor="${k === 0 ? 'start' : k === tickCount - 1 ? 'end' : 'middle'}">${shortDate(data[i].day)}</text>`
  }).join('')
  const series = layers
    .map(([key, c, id]) => {
      const pts = data.map((d, i) => [px(i), py(d[key])])
      const d = pts
        .map(([x, y], i) =>
          i === 0
            ? 'M' + x + ' ' + y
            : `C${x - dx * 0.58},${pts[i - 1][1]} ${x - dx * 0.42},${y} ${x},${y}`,
        )
        .join(' ')
      return `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${c}" stop-opacity="${id === 'g' ? 0.15 : 0.07}"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${x1} ${y1} H ${x0} Z" fill="url(#${id})"/><path d="${d}" stroke="${c}" stroke-width="2.6" stroke-linecap="round" fill="none"/>${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${days === 7 ? 4 : days === 14 ? 3 : 2}" fill="white" stroke="${c}" stroke-width="2"/>`).join('')}`
    })
    .join('')
  area.innerHTML = `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Daily completed reports and verified fixes">${grid}${ticks}${series}</svg><div id="tip" hidden></div><div class="hitdays">${data.map((d, i) => `<button data-date="${i}" aria-label="${shortDate(d.day)}, ${d.completed} completed, ${d.verified} verified" style="left:${Math.max(0, px(i) - dx * 0.5)}px;width:${Math.min(w, px(i) + dx * 0.5) - Math.max(0, px(i) - dx * 0.5)}px"></button>`).join('')}</div>`
  function showTip(e) {
    const i = Number(e.target.dataset.date)
    if (!Number.isFinite(i)) return
    const d = data[i]
    $('tip').innerHTML =
      `<b>${shortDate(d.day)}</b><div>${d.completed} completed</div><div>${d.verified} verified</div>`
    $('tip').hidden = false
    $('tip').style.left = Math.max(0, Math.min(px(i) - 66, w - 140)) + 'px'
  }
  area.onpointerover = area.onfocusin = area.onclick = showTip
  area.onpointerleave = area.onfocusout = () => {
    $('tip').hidden = true
  }
}
const resizePlot = new ResizeObserver((entries) => {
  if (entries[0].target === $('plot')) drawPlot()
})
function nextBox() {
  const [, draft, , , pending] = stats(rows),
    dupes = pairs(rows, decisions).filter((p) => !p.decision).length
  const tasks = [
    ['FilePenLine', 'amber', 'Finish drafts', draft, 'Complete missing details', 'filter', 'draft'],
    [
      'Copy',
      'blue',
      'Review duplicates',
      dupes,
      dupes === 1 ? 'Similar report pair' : 'Similar report pairs',
      'dupes',
      '',
    ],
    ['ListChecks', 'purple', 'Verify fixes', pending, 'Retest completed reports', 'filter', 'pending'],
  ]
  return `<section class="card tasks"><h2>Up next</h2>${tasks.map(([icon, c, t, n, sub, action, fl]) => `<button class="task" data-do="${action}" data-filter="${fl}"><span class="tile ${c}">${ic(icon, 19)}</span><span class="task-info"><strong>${t}</strong><small>${sub}</small></span><b>${n}</b>${ic('ChevronRight', 17)}</button>`).join('')}</section>`
}
const statusPill = (r) =>
  `<span class="pill ${status(r)}">${ic(stateIcon[status(r)], 15)}${statusName[status(r)]}</span>`
function reportTable(list) {
  if (!list.length)
    return `<div class="empty">${ic('Inbox', 31)}<h3>${rows.length ? 'No matching reports' : 'Ready for your first report?'}</h3><p>${rows.length ? 'Change the search or filter to see more reports.' : 'Create a report, or try a sample before starting your own.'}</p>${rows.length ? button('reports', 'Clear filters') : button('new', 'Create a report', 'Plus', 'btn primary')}</div>`
  return `<div class="report-table"><div class="table-top"><span>Report</span><span>Repository</span><span>Status</span><span>Updated</span><span></span></div>${list.map((r) => `<button class="report-row" data-do="open" data-id="${r.id}"><span class="report-name"><span class="small-icon">${ic(r.kind === 'web' ? 'AppWindow' : r.kind === 'cli' ? 'SquareTerminal' : 'Braces', 18)}</span><span class="row-title">${esc(r.summary)}<span class="mobile-meta">${esc(r.repo || 'No repository')} · ${ago(r.updated)}</span></span></span><span class="repo">${ic('GitBranch', 15)}<span>${esc(r.repo || '—')}</span></span><span>${statusPill(r)}</span><span class="date" title="${stamp(r.updated)}">${ago(r.updated)}</span>${ic('ChevronRight', 16)}</button>`).join('')}</div>`
}
function home() {
  app.innerHTML =
    title('Dashboard') +
    (rows.length
      ? ''
      : `<div class="intro card"><div><div class="welcome"><h2>Turn a problem into a clear issue.</h2><p>Choose a template, check for private details and prepare a report for GitHub.</p><div class="actions">${button('new', 'Start your first report', 'Plus', 'btn primary')}${button('switch', 'Explore sample data', 'FlaskConical', 'btn', 'data-mode="sample"')}</div></div></div><img src="./brand.svg" width="86" height="86" alt=""></div>`) +
    metrics() +
    `<div class="dashmid">${plotBox()}${nextBox()}</div><section class="card table-card"><div class="section-head"><h2>Recent reports</h2>${button('reports', 'View all reports', '', 'quiet accent')}</div>${reportTable(sorted().slice(0, 5))}</section>`
  drawPlot()
  resizePlot.observe($('plot'))
}
function reports() {
  app.innerHTML =
    title('My reports') +
    `<section class="card table-card"><div class="filters"><label class="search">${ic('Search', 18)}<input type="search" placeholder="Search title or repository" aria-label="Search reports" id="search" value="${esc(query)}"></label>${selector('filter', 'Report status', Object.entries(filterNames), filter)}</div><div id="results"></div></section>`
  results()
}
function results() {
  const list = sorted().filter(
    (r) =>
      isIn(r, filter) && (r.summary + ' ' + r.repo).toLowerCase().includes(query.toLowerCase().trim()),
  )
  $('results').innerHTML =
    reportTable(list.slice(offset, offset + 10)) +
    (list.length
      ? `<div class="pager"><span>${offset + 1}–${Math.min(offset + 10, list.length)} of ${list.length}</span><div class="actions">${button('older', 'Previous', '', 'btn small', offset === 0 ? 'disabled' : '')}${button('newer', 'Next', '', 'btn small', offset + 10 >= list.length ? 'disabled' : '')}</div></div>`
      : '')
}
function render() {
  resizePlot.disconnect()
  header()
  if (page === 'home') home()
  if (page === 'reports') reports()
  if (page === 'dupes') duplicates()
  if (page === 'edit') compose()
  const note = document.createElement('footer')
  note.innerHTML =
    ic('LockKeyhole', 14) +
    (mode === 'database' ? 'Local database' : canSave ? 'Saved on this device' : 'Session only') +
    ` · <a href="${project}" target="_blank" rel="noopener noreferrer">Source code</a> · ` +
    button('assistant', 'Ask the guide', 'CircleHelp', 'quiet accent')
  app.append(note)
}

function guide() {
  modal(
    'Your first bug report',
    `<div class="guide">
 ${[
   [
     'NotebookPen',
     'Describe the problem',
     'Choose New report. Start with an example or describe one action that fails. Save a draft at any time after naming it.',
   ],
   [
     'Copy',
     'Look for similar reports',
     'Similar titles appear as you type. Compare two reports before linking them as duplicates.',
   ],
   [
     'ShieldCheck',
     'Check private details',
     'Review the masked text. Add names or hostnames that the automatic rules missed. Use fictional details while testing.',
   ],
   [
     'ClipboardCheck',
     'Complete your report',
     'Review and export a formatted copy to share yourself. Completed means you finished writing and reviewing.',
   ],
   [
     'BadgeCheck',
     'Verify a fix',
     'When a fix is available, open the report and retest the original steps. Only passed checks count as verified.',
   ],
 ]
   .map(
     ([i, t, s]) =>
       `<div class="guide-item"><span class="tile green">${ic(i, 20)}</span><div><h3>${t}</h3><p>${s}</p></div></div>`,
   )
   .join('')}</div>
 <div class="note">${ic('Info')} <span>Open the workspace menu to explore samples or transfer reports using a backup. ${local ? 'Choose Local database to use SQLite.' : 'Your reports stay in this browser.'} Sign in on GitHub when you are ready to submit.</span></div>
 <div class="actions end">${button('close', 'Got it', '', 'btn primary')}</div>`,
  )
}
function workspace() {
  const opts = [
    ...(local
      ? [['database', 'Database', 'Local database', 'Save reports in SQLite on this computer.']]
      : []),
    ['own', 'Monitor', 'On this device', 'Save reports in this browser.'],
    ['sample', 'FlaskConical', 'Sample data', 'Explore editable examples separately.'],
  ]
  modal(
    'Choose workspace',
    `<div class="user-line"><span class="avatar">${ic('UserRound')}</span><div><h3>${modeName()}</h3><p>${local ? 'SQLite and browser storage are separate.' : 'Your reports stay in this browser profile.'}</p></div></div>
 ${opts.map(([v, i, t, d]) => `<button class="choice" data-do="switch" data-mode="${v}">${ic(i, 22)}<span><strong>${t}</strong><small>${d}</small></span>${v === mode ? ic('Check') : ''}</button>`).join('')}
 ${mode === 'sample' ? '<p>Switch to your own workspace to back up your reports.</p>' : `<div class="transfer"><h3>Move reports between devices</h3><p>Back up saved reports and verification history. The JSON file includes all saved text in this workspace. Keep it private.</p><div class="actions">${button('backup', 'Download backup', 'Download', 'btn small', rows.length ? '' : 'disabled')}${button('restore', 'Import backup', 'Files', 'btn small')}<input id="backup-file" type="file" accept=".json,application/json" hidden></div><p id="backup-feedback" role="status"></p></div>`}
 <div class="note">${ic('LockKeyhole')}<span>Only use trusted devices and files. Never include live credentials in your reports.</span></div>`,
  )
}
function backup() {
  if (mode === 'sample' || !rows.length) return
  const data = JSON.stringify({ format: 'issue-preflight-v1', workspace: { rows, decisions } })
  const file = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(file),
    a = document.createElement('a')
  a.href = url
  a.download = 'issue-preflight-' + new Date().toISOString().slice(0, 10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  set('backup-feedback', 'Backup prepared. Keep this file private.')
}
async function restore(file) {
  if (!file || mode === 'sample') return
  const context = mode,
    picker = $('backup-file')
  picker.value = ''
  try {
    if (file.size > 5000000) throw Error('Choose a backup under 5 MB.')
    const data = readBackup(await file.text())
    if (!dialog.open || mode !== context || picker !== $('backup-file')) return
    const merged = mergeBackup({ rows, decisions }, data)
    const count = merged.rows.length - rows.length
    if (!count) {
      set('backup-feedback', 'There are no new reports in this backup.')
      return
    }
    if (new Blob([JSON.stringify(merged)]).size > 4900000)
      throw Error('This backup would exceed the browser workspace limit.')
    if (mode === 'database' && new Blob([JSON.stringify(merged)]).size > 999800)
      throw Error('This backup would exceed the local database workspace limit.')
    confirmAction(
      'Import reports?',
      `Add ${count} report${count === 1 ? '' : 's'} to ${modeName()}? Existing reports will be kept. Only import files you trust. Unsaved editor changes will be discarded.`,
      'Import reports',
      async () => {
        if (mode !== context || busy) return
        const prior = spaces[mode]
        spaces[mode] = merged
        rows = merged.rows
        decisions = merged.decisions
        if (!(await persist())) return
        if (!canSave) {
          spaces[mode] = prior
          rows = prior.rows
          decisions = prior.decisions
          notify('Import canceled because this browser could not save the backup.')
          return
        }
        nav('home')
        notify('Reports imported.')
      },
    )
  } catch (error) {
    if ($('backup-feedback')) set('backup-feedback', error.message)
  }
}
function assistant() {
  modal(
    'Preflight Assistant',
    `<p>Built-in guidance based on the most common questions. No AI service or external chat.</p><div id="messages" aria-live="polite"><p class="reply">${esc(answer('next', editor?.data))}</p></div><div class="actions">${['Next step', 'Choose a template', 'Privacy', 'GitHub', 'Verify a fix'].map((t) => button('ask', t, '', 'btn small', 'data-topic="' + t + '"')).join('')}</div><form id="ask-form" class="row"><input id="question" type="text" maxlength="240" placeholder="Ask a question without private data" autocomplete="off" aria-label="Question" required><button class="btn primary" type="submit">Ask</button></form>${button('guide', 'Read the quick guide', 'BookOpen', 'quiet accent')}`,
  )
  $('ask-form').onsubmit = (e) => {
    e.preventDefault()
    ask($('question').value)
  }
}
function ask(q) {
  if (!q.trim()) return
  const node = $('messages')
  node.innerHTML += `<p class="question">${esc(q)}</p><p class="reply">${esc(answer(q, editor?.data, local))}</p>`
  node.scrollTop = node.scrollHeight
  $('question').value = ''
}
function handoff() {
  const data = masked().out,
    url = githubUrl(data.repo)
  if (!url || !editor.reviewed) return
  modal(
    'Prepare for GitHub',
    `<p>Copy this Markdown, open GitHub, sign in there if needed and paste the text into the appropriate issue form. You decide when to submit on GitHub.</p><textarea id="for-github" readonly rows="8" aria-label="GitHub Markdown">${esc(formatReport(data, 'md'))}</textarea><div class="note warn">For security vulnerabilities, follow the project’s private disclosure process. Keep sensitive details out of public issues.</div><div class="actions end">${button('ghCopy', 'Copy Markdown', 'ClipboardCopy')}<a href="${url}" target="_blank" rel="noopener noreferrer" class="btn primary">Open GitHub</a></div><p id="gh-status" role="status"></p>`,
  )
}
function find(id) {
  return rows.find((r) => r.id === Number(id))
}
function detail(id) {
  const r = find(id)
  if (!r) return
  activeId = r.id
  const outcome = r.test
    ? `<div class="note ${checked(r) ? 'success' : 'warn'}">${ic(checked(r) ? 'BadgeCheck' : 'TriangleAlert')}<span>${checked(r) ? 'Verified on' : 'Still happening on'} <b>${esc(r.test.version)}</b> · ${stamp(r.test.at)}</span></div>`
    : ''
  modal(
    'Report details',
    `<div class="row spread"><div class="row">${statusPill(r)}<small>Updated ${ago(r.updated)}</small></div>${iconButton('delete', 'Trash2', 'Delete report')}</div>
 <div class="detail-title"><h2>${esc(r.summary)}</h2><p>${esc(r.repo || 'No repository')} · ${esc(prettyNames[r.kind])}</p></div>${outcome}
 ${keys
   .slice(1)
   .map((k, i) => (r[k] || k !== 'logs' ? plain(headings(r.type)[i + 1], r[k]) : ''))
   .join('')}
 <div class="actions end">${r.completed ? button('edit', 'Edit', 'Pencil') + button('reexport', 'Export', 'Download') + button('retest', checked(r) ? 'Retest' : 'Verify fix', 'ListChecks', 'btn primary') : button('edit', 'Continue draft', 'FilePenLine', 'btn primary')}</div>`,
    true,
  )
}
function retest(id) {
  const r = find(id)
  if (!r || !r.completed) return
  activeId = r.id
  modal(
    'Verify a fix',
    `<div class="detail-title"><h2>${esc(r.summary)}</h2><p>Only verify a fix after checking the updated software.</p></div>
 <div class="inset">${plain('Repeat the original steps', r.steps)}${plain('Expected result', r.expected)}</div>
 <label class="field">Version or build tested<input type="text" maxlength="80" placeholder="For example, v2.5.0" id="build" autocomplete="off"></label>
 <div class="checkgroup">${['I retested the original steps on this version.', 'The reported error no longer occurs.', 'The result matches what I expected.'].map((txt, i) => `<label class="tick"><input type="checkbox" id="test${i}">${txt}</label>`).join('')}</div>
 <p id="test-note" class="hint" aria-live="polite">Enter a version and confirm all checks to verify the fix.</p>
 <div class="actions end">${button('details', 'Back')}${button('failed', 'Still happening', '', 'btn', 'disabled id="fail-btn"')}${button('passed', 'Mark verified', 'BadgeCheck', 'btn primary', 'id="verify-btn" disabled')}</div>`,
  )
}
const testValues = () => [0, 1, 2].map((i) => $('test' + i).checked)
function checkTest() {
  const hasVersion = !!$('build').value.trim(),
    all = testValues().every(Boolean)
  $('fail-btn').disabled = !hasVersion || !$('test0').checked || all
  $('verify-btn').disabled = !hasVersion || !all
  set(
    'test-note',
    !hasVersion
      ? 'Enter the version you tested.'
      : all
        ? 'All checks confirmed. You can now verify the fix.'
        : 'Confirm all checks to verify, or record that the bug still happens after retesting.',
  )
}
async function saveTest(passed) {
  const r = find(activeId),
    newR = verify(r, testValues(), $('build').value, passed)
  rows[rows.indexOf(r)] = newR
  if (!(await persist())) return
  dialog.close()
  offset = 0
  render()
  notify(
    passed
      ? 'Fix verified. Your dashboard has been updated.'
      : 'Retest recorded. The report still needs a fix.',
  )
}
function duplicates() {
  const all = pairs(rows, decisions),
    open = all.filter((p) => !p.decision),
    list = showAllPairs ? all.filter((p) => p.decision) : open
  app.innerHTML =
    title('Duplicates') +
    `<section class="card"><div class="section-head"><h2>Similar titles</h2><div class="segmented">${button('unresolved', 'To review (' + open.length + ')', '', !showAllPairs ? 'on' : '')}${button('resolved', 'Reviewed (' + (all.length - open.length) + ')', '', showAllPairs ? 'on' : '')}</div></div><p class="desc">Compare titles from this workspace. Matching words suggest a possible duplicate. You decide whether the reports describe the same bug.</p>
 ${list.map((p) => `<article class="pair-row"><div><div class="matchtag">${ic('Copy', 16)} ${p.decision === 'linked' ? 'Linked duplicates' : p.decision === 'different' ? 'Different issues' : 'Possible duplicate'}</div>${[p.a, p.b].map((r) => `<button class="pairtitle" data-do="open" data-id="${r.id}"><b>${esc(r.summary)}</b><small>${esc(r.repo || 'No repository')} · ${statusName[status(r)]}</small></button>`).join('')}</div>${button('compare', 'Compare', 'GitCompareArrows', 'btn', `data-key="${p.key}"`)}</article>`).join('') || `<div class="empty">${ic('CopyCheck', 30)}<h3>${showAllPairs ? 'No reviewed pairs yet' : 'No pairs to review'}</h3><p>${showAllPairs ? 'Linked and dismissed pairs will appear here.' : 'Saved reports with similar titles will appear here.'}</p></div>`}</section>`
}
function compare(key) {
  const p = pairs(rows, decisions).find((x) => x.key === key)
  if (!p) return
  modal(
    'Compare reports',
    `<div class="compare">${[p.a, p.b].map((r) => `<div class="inset">${statusPill(r)}<h3>${esc(r.summary)}</h3><small>${esc(r.repo || 'No repository')}</small>${plain('Steps', r.steps)}${plain('Actual result', r.actual)}${plain('Environment', r.environment)}</div>`).join('')}</div><p class="desc">Linking keeps both reports and their original counts. You can undo the decision in Reviewed.</p>
 <div class="actions end">${p.decision ? button('decision', 'Undo decision', 'Undo2', 'btn', `data-key="${key}" data-choice=""`) : ''}${button('decision', 'Different issues', '', 'btn', `data-key="${key}" data-choice="different"`)}${button('decision', 'Link duplicates', 'Link2', 'btn primary', `data-key="${key}" data-choice="linked"`)}</div>`,
    true,
  )
}
const templates = {
  web: [
    'Windows 11, Edge, app version',
    'Search results vanish after closing the keyboard',
    '1. Open Search\n2. Enter a project name\n3. Close the keyboard',
  ],
  cli: [
    'OS, terminal, tool version',
    'The CLI ignores a custom config file',
    '1. Create a sample config\n2. Run the command with the config path',
  ],
  api: [
    'Runtime, API version, client',
    'The final page of results is empty',
    '1. Request a list of records\n2. Use the last page token',
  ],
}
function startEditor(r = null, step = 0) {
  if (dialog.open) dialog.close()
  unsaved = false
  page = 'edit'
  editor = {
    r,
    data: r ? Object.fromEntries(Object.keys(blank()).map((k) => [k, r[k]])) : blank(),
    step,
    active: rules.map((r) => r[0]),
    custom: '',
    fmt: 'md',
    reviewed: false,
    raw: false,
    field: 'all',
  }
  render()
  window.scrollTo(0, 0)
}
const checkedAttr = (v) => (v ? 'checked' : '')
function editorStage(n) {
  editor.step = n
  render()
  window.scrollTo(0, 0)
}
function compose() {
  const e = editor,
    s = e.step
  app.innerHTML = `<div class="page-head"><div class="page-label"><h1>${e.r ? 'Edit report' : 'New report'}</h1>${workspaceBtn()}</div><div class="actions">${button('leave', 'Cancel', '', 'quiet')}${s !== 2 && !e.r?.completed ? button('saveDraft', 'Save draft', 'Save') : ''}</div></div>
 <nav class="wizard" aria-label="Report steps">${['Compose', 'Privacy review', 'Export'].map((v, i) => `<button data-do="stage" data-stage="${i}" class="${s === i ? 'current' : ''}" ${s === i ? 'aria-current="step"' : ''}><span>${i < s ? ic('Check', 16) : i + 1}</span>${v}</button>`).join('')}</nav>
 <div id="stage"></div>`
  if (s === 0) writeFields()
  if (s === 1) privacy()
  if (s === 2) exportPage()
}
function input(k, l, placeholder, lines = 0) {
  const attr = `id="in-${k}" data-field="${k}" placeholder="${esc(placeholder)}" spellcheck="${k !== 'logs'}" autocomplete="off"`
  return `<label class="field">${l}${lines ? `<textarea ${attr} rows="${lines}" maxlength="${k === 'logs' ? 100000 : 10000}">${esc(editor.data[k])}</textarea>` : `<input ${attr} maxlength="${k === 'summary' ? 300 : 500}" type="text" value="${esc(editor.data[k])}">`}</label>`
}
function writeFields() {
  const e = editor,
    d = e.data,
    t = types[d.type] || types.bug,
    [env, titleHint, stepsHint] = templates[d.kind]
  $('stage').innerHTML =
    `<div class="editor-grid"><div class="card form"><div class="section-head"><h2>Report details</h2>${button('example', 'Fill example', 'Lightbulb', 'quiet accent')}</div>
 <div class="twocol"><label class="field">Report type${selector(
   'type',
   'Report type',
   Object.entries(types).map(([k, v]) => [k, v[0]]),
   d.type || 'bug',
 )}</label><label class="field">Project type${selector('kind', 'Project type', Object.entries(prettyNames), d.kind)}</label></div>${input('repo', 'GitHub repository (optional)', 'owner/project')}
 ${input('summary', 'Short title', d.type === 'bug' ? titleHint : t[5])}<div id="matches" hidden></div>
 ${input('steps', t[1], d.type === 'bug' ? stepsHint : t[6], 3)}
 <div class="twocol">${input('expected', t[2], t[7], 3)}${input('actual', t[3], t[8], 3)}</div>
 ${input('environment', t[4], d.type === 'bug' ? env : t[9])}
 <details class="log-details" ${d.logs ? 'open' : ''}><summary>Logs or error messages (optional)</summary>
 ${input('logs', 'Relevant lines only', 'Paste a short example without real secrets.', 5)}
 <label class="field file-field">Import a .log, .txt or .json file up to 100 KB<input type="file" id="log-file" accept=".txt,.log,.json"></label></details>
 <div class="actions end">${button('review', 'Review privacy', 'ShieldCheck', 'btn primary')}</div></div>
 <div class="side"><section class="card"><div class="section-head"><h2>Report checklist</h2><b class="accent" id="score"></b></div><div class="progress"><div id="bar"></div></div><div id="checks"></div></section>
 <section class="card help-card"><h3>${ic('Lightbulb')} First report?</h3><p>Choose <b>Fill example</b> to try the steps with fictional data. Write one action per line and include the exact result you saw.</p><p>Review your text for anything the rules miss. Drafts save a masked copy ${locationText()}.</p>${button('assistant', 'Ask Preflight Assistant', 'CircleHelp', 'quiet accent')}</section></div></div>`
  updateFields()
}
function updateFields() {
  const d = editor.data,
    num = filled(d),
    labels = headings(d.type)
  set('score', num + ' / 5')
  $('bar').style.width = 20 * num + '%'
  $('checks').innerHTML = keys
    .slice(0, 5)
    .map(
      (k, i) =>
        `<button class="checklink ${d[k].trim() ? 'ok' : ''}" data-do="focus" data-k="${k}">${ic(d[k].trim() ? 'CircleCheck' : 'CircleDashed', 18)}${labels[i]}</button>`,
    )
    .join('')
  const matches = rows
    .filter((r) => r.id !== editor.r?.id)
    .map((r) => ({ r, n: similar(d, r) }))
    .filter((x) => x.n >= 0.52)
    .sort((a, b) => b.n - a.n)
  $('matches').hidden = matches.length === 0
  $('matches').innerHTML = `<h3>${ic('Copy', 17)} Similar saved reports</h3>${matches
    .slice(0, 3)
    .map(
      ({ r }) =>
        `<details><summary>${esc(r.summary)}</summary>${plain('Repository', r.repo)}${plain('Steps', r.steps)}${plain('Result', r.actual)}</details>`,
    )
    .join('')}`
}

const masked = () => scan(editor.data, editor.custom, editor.active)
function privacy() {
  const e = editor
  $('stage').innerHTML = `<div class="editor-grid"><section class="card form">
 <div class="section-head"><h2>Review private details</h2>${button('raw', e.raw ? 'Hide original' : 'Compare original', e.raw ? 'EyeOff' : 'Eye', 'btn small')}</div>
 <div class="row spread"><b id="mask-count" class="accent" aria-live="polite"></b>${selector('scope', 'Field to review', [['all', 'Entire report'], ['repo', 'Repository'], ...keys.map((k, i) => [k, headings(e.data.type)[i]])], e.field)}</div>
 <div id="comparison" class="${e.raw ? 'compare' : ''}"></div>
 <label class="field">Extra text to hide, one phrase per line<textarea rows="3" id="terms" maxlength="1200" placeholder="internal-demo.example" autocomplete="off" spellcheck="false">${esc(e.custom)}</textarea></label>
 <div class="actions spread">${button('compose', 'Edit details')}${button('export', 'Review export', 'FileCheck2', 'btn primary')}</div></section>
 <div class="side"><section class="card"><div class="section-head"><h2>Masking rules</h2>${button('allRules', 'Enable all', '', 'quiet accent')}</div>
 ${rules.map(([id, t]) => `<label class="tick rule"><input type="checkbox" data-rule="${id}" ${checkedAttr(e.active.includes(id))}>${t}<b id="count-${id}"></b></label>`).join('')}
 <div class="rule">Extra phrases<b id="count-custom"></b></div></section>
 <div class="note warn">${ic('TriangleAlert')}<span>Only enabled matches are hidden on export. Always check the entire report for missed details.</span></div></div></div>`
  updatePrivacy()
}
function updatePrivacy() {
  const { parts, hidden, counts } = masked(),
    labels = headings(editor.data.type)
  const fields = ['repo', ...keys].filter((k) => editor.field === 'all' || k === editor.field)
  function panel(raw) {
    return `<div class="inset report-block"><h3>${raw ? 'Original · Private' : 'Masked preview'}</h3>${fields.map((k) => `<div class="detail"><strong>${k === 'repo' ? 'Repository' : labels[keys.indexOf(k)]}</strong><div>${parts[k].map((p) => (p.masked ? `<mark class="${raw ? 'raw' : ''}">${raw ? esc(p.text) : '[MASKED]'}</mark>` : esc(p.text))).join('') || '—'}</div></div>`).join('')}</div>`
  }
  $('comparison').innerHTML = (editor.raw ? panel(true) : '') + panel(false)
  set('mask-count', hidden + ' masked across the report')
  for (const [id] of [...rules, ['custom']]) set('count-' + id, counts[id] || 0)
}
function exportPage() {
  const e = editor,
    report = masked(),
    n = filled(report.out),
    labels = headings(e.data.type)
  $('stage').innerHTML =
    `<div class="editor-grid"><section class="card form"><div class="section-head"><h2>Final preview</h2>${selector(
      'format',
      'Export format',
      [
        ['md', 'GitHub Markdown'],
        ['text', 'Plain text'],
        ['json', 'JSON'],
      ],
      e.fmt,
    )}</div>
 <textarea readonly class="output" id="output" spellcheck="false" aria-label="Report to export">${esc(formatReport(report.out, e.fmt))}</textarea>
 <div class="actions">${button('review', 'Privacy review')}${button('copy', 'Copy', 'ClipboardCopy', 'btn', 'id="copy"')}${button('download', 'Download', 'Download', 'btn', 'id="download"')}</div>
 <div class="github-box">${githubUrl(report.out.repo) ? button('gh', 'Prepare for GitHub', 'GitBranch', 'btn', 'id="gh"') : '<span class="hint">Enter owner/project in Compose to open a GitHub issue.</span>'}</div><p class="hint" id="clipboard-note"  aria-live="polite"></p></section>
 <section class="card form"><h2>Final checks</h2><div class="row spread">Required fields<b>${n} / 5</b></div><div class="row spread">Masked details<b>${report.hidden}</b></div>
 ${
   n < 5
     ? `<div class="note warn">${ic('Info')}<div>Fill in ${keys
         .slice(0, 5)
         .map((k, i) => (report.out[k].trim() ? '' : labels[i]))
         .filter(Boolean)
         .join(
           ', ',
         )} before completing the report.<br>${button('compose', 'Edit details', '', 'quiet accent')}</div></div>`
     : ''
 }
 ${e.active.length !== rules.length ? '<div class="note warn">Some rules are disabled. Check the preview carefully.</div>' : ''}
 <label class="tick review"><input id="reviewed" type="checkbox" ${checkedAttr(e.reviewed)}><span>I reviewed the full output and removed any remaining private details.</span></label>
 ${button('finish', e.r?.completed ? 'Save report' : 'Complete report', 'Check', 'btn primary', 'id="complete-report"')}
 <p class="hint">Completion saves the reviewed fields ${locationText()}, including any unmasked text. You can share it manually and verify a fix later. Editing a verified report’s contents resets verification.</p></section></div>`
  gate()
}
function gate() {
  const e = editor
  $('copy').disabled = $('download').disabled = !e.reviewed
  if ($('gh')) $('gh').disabled = !e.reviewed
  $('complete-report').disabled = !e.reviewed || filled(masked().out) < 5
}
async function save(complete) {
  const e = editor
  if (complete && !e.reviewed) return
  const data = complete ? masked().out : scan(e.data, e.custom).out
  if (!data.summary.trim()) {
    notify('Give your draft a short title first.')
    return
  }
  if (!e.r && rows.length >= 250) {
    notify('This workspace holds up to 250 reports. Back up your data and remove old reports first.')
    return
  }
  const old = e.r,
    id = old?.id ?? Math.max(0, ...rows.map((r) => r.id)) + 1
  const result = storeReport(e.data, old, id, complete, Date.now(), {
    custom: e.custom,
    active: e.active,
  })
  if (
    mode === 'own' &&
    new Blob([JSON.stringify([result, ...rows.filter((r) => r !== old)]), JSON.stringify(decisions)])
      .size > 4900000
  ) {
    notify('Workspace full. Shorten the logs or remove old reports after backing up.')
    return
  }
  if (old) {
    rows[rows.indexOf(old)] = result
    if (old.summary !== result.summary)
      for (const key of Object.keys(decisions))
        if (key.split('-').includes(String(id))) delete decisions[key]
  } else rows.unshift(result)
  if (!(await persist())) return
  nav('home')
  notify((complete ? 'Completed report' : 'Masked draft') + ' saved ' + locationText() + '.')
}
function openDraftSave() {
  if (!editor.data.summary.trim()) {
    notify('Add a short title first.')
    $('in-summary')?.focus()
    return
  }
  const { out } = scan(editor.data, editor.custom)
  modal(
    'Save a masked draft?',
    `<p>Review this copy before saving ${locationText()}. All automatic masking rules are on for drafts. Original masked values cannot be restored.</p><pre class="small-preview">${esc(formatReport(out, 'text'))}</pre><div class="actions end">${button('close', 'Go back')}${button('storeDraft', 'Save draft', 'Save', 'btn primary')}</div>`,
  )
}
function loadExample() {
  editor.data = { ...example }
  editor.custom = 'internal-demo.example'
  editor.reviewed = false
  unsaved = true
  writeFields()
}
function importLog(file) {
  const e = editor
  if (!file) return
  if (file.size > 100000 || !/[.](txt|log|json)$/i.test(file.name)) {
    notify('Choose a .txt, .json or .log file up to 100 KB.')
    return
  }
  file
    .text()
    .then((text) => {
      if (editor !== e || !$('in-logs')) return
      const apply = () => {
        e.data.logs = text
        $('in-logs').value = text
        e.reviewed = false
        unsaved = true
        notify('File loaded into this draft.')
      }
      if (e.data.logs)
        confirmAction(
          'Replace current logs?',
          'This will replace the text already in the logs field.',
          'Replace logs',
          apply,
        )
      else apply()
    })
    .catch(() => notify('Could not open that file.'))
}
function goToStage(n) {
  if (n === 2 && !editor.data.summary.trim()) {
    notify('Add a title before exporting.')
    return
  }
  editorStage(n)
}
document.addEventListener('click', async (event) => {
  const b = event.target.closest('button[data-do]')
  if (!b || b.disabled) return
  const { do: a, id, key, choice, stage, k, mode: which } = b.dataset
  if (a === 'close') {
    dialog.close()
    return
  }
  if (a === 'confirm') {
    dialog.close()
    const fn = confirmFn
    confirmFn = null
    await fn?.()
    return
  }
  if (a === 'guide') {
    guide()
    return
  }
  if (a === 'assistant') {
    assistant()
    return
  }
  if (a === 'ask') {
    ask(b.dataset.topic)
    return
  }
  if (a === 'reload') {
    window.location.reload()
    return
  }
  if (a === 'gh') {
    handoff()
    return
  }
  if (a === 'ghCopy') {
    try {
      await navigator.clipboard.writeText($('for-github').value)
      set('gh-status', 'Copied. Paste the report into GitHub.')
    } catch {
      $('for-github').select()
      set('gh-status', 'Use your device’s Copy command on the selected text.')
    }
    return
  }
  if (a === 'workspace') {
    workspace()
    return
  }
  if (a === 'backup') {
    backup()
    return
  }
  if (a === 'restore') {
    $('backup-file').click()
    return
  }
  if (a === 'switch') {
    if (which === mode) {
      dialog.close()
      return
    }
    if (which === 'database' && !databaseReady) {
      try {
        await loadDatabase()
      } catch {
        modal(
          'Database unavailable',
          '<p>Check that the local server is running and reload the page.</p>',
        )
        return
      }
    }
    guard(() => {
      mode = which
      rows = spaces[mode].rows
      decisions = spaces[mode].decisions
      canSave = true
      nav('home')
    })
    return
  }
  if (['home', 'reports', 'dupes'].includes(a)) {
    guard(() => nav(a))
    return
  }
  if (a === 'new') {
    startEditor()
    return
  }
  if (a === 'filter') {
    nav('reports', b.dataset.filter)
    return
  }
  if (a === 'open') {
    detail(id)
    return
  }
  if (a === 'details') {
    detail(activeId)
    return
  }
  if (a === 'edit' || a === 'reexport') {
    startEditor(find(activeId), a === 'edit' ? 0 : 2)
    return
  }
  if (a === 'retest') {
    retest(activeId)
    return
  }
  if (a === 'failed' || a === 'passed') {
    await saveTest(a === 'passed')
    return
  }
  if (a === 'delete') {
    const r = find(activeId)
    confirmAction(
      'Delete this report?',
      'This removes the saved report and its duplicate links from this workspace.',
      'Delete report',
      async () => {
        rows.splice(rows.indexOf(r), 1)
        for (const key of Object.keys(decisions))
          if (key.split('-').includes(String(r.id))) delete decisions[key]
        if (!(await persist())) return
        offset = 0
        render()
        notify('Report deleted.')
      },
      true,
    )
    return
  }
  if (a === 'newer' || a === 'older') {
    offset += a === 'newer' ? 10 : -10
    results()
    window.scrollTo(0, 0)
    return
  }
  if (a === 'compare') {
    compare(key)
    return
  }
  if (a === 'decision') {
    if (choice) decisions[key] = choice
    else delete decisions[key]
    if (!(await persist())) return
    dialog.close()
    render()
    notify(
      choice === 'linked'
        ? 'Duplicate reports linked.'
        : choice
          ? 'Pair marked as different.'
          : 'Decision undone.',
    )
    return
  }
  if (a === 'resolved' || a === 'unresolved') {
    showAllPairs = a === 'resolved'
    render()
    return
  }
  if (!editor) return
  const e = editor
  if (a === 'leave') {
    guard(() => nav('home'))
    return
  }
  if (a === 'stage') {
    goToStage(Number(stage))
    return
  }
  if (a === 'compose' || a === 'review' || a === 'export') {
    goToStage({ compose: 0, review: 1, export: 2 }[a])
    return
  }
  if (a === 'focus') {
    $('in-' + k).focus()
    return
  }
  if (a === 'example') {
    if (keys.concat('repo').some((k) => e.data[k]))
      confirmAction(
        'Replace these fields?',
        'This loads a fictional CSV export bug in the editor. Existing saved reports stay unchanged until you save.',
        'Fill example',
        loadExample,
      )
    else loadExample()
    return
  }
  if (a === 'saveDraft') {
    openDraftSave()
    return
  }
  if (a === 'storeDraft') {
    dialog.close()
    await save(false)
    return
  }
  if (a === 'finish') {
    await save(true)
    return
  }
  if (a === 'raw') {
    e.raw = !e.raw
    privacy()
    return
  }
  if (a === 'allRules') {
    e.active = rules.map((r) => r[0])
    e.reviewed = false
    unsaved = true
    privacy()
    return
  }
  if (a === 'copy' && e.reviewed) {
    const output = $('output')
    try {
      await navigator.clipboard.writeText(output.value)
      notify('Report copied.')
    } catch {
      output.focus()
      output.select()
      if ($('clipboard-note'))
        set('clipboard-note', 'Use your device’s Copy command on the selected text.')
    }
  }
  if (a === 'download' && e.reviewed) {
    const blob = new Blob([$('output').value], { type: 'text/plain;charset=utf-8' }),
      url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'issue-preflight.' + (e.fmt === 'text' ? 'txt' : e.fmt)
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }
})
document.addEventListener('input', (ev) => {
  const el = ev.target,
    k = el.dataset.field
  if (k) {
    editor.data[k] = el.value
    editor.reviewed = false
    unsaved = true
    updateFields()
  }
  if (el.id === 'search') {
    query = el.value
    offset = 0
    results()
  }
  if (el.id === 'build') checkTest()
  if (el.id === 'terms') {
    editor.custom = el.value
    editor.reviewed = false
    unsaved = true
    updatePrivacy()
  }
})
document.addEventListener('change', (ev) => {
  const el = ev.target,
    v = el.value
  if (el.id === 'backup-file') {
    restore(el.files[0])
    return
  }
  if (el.id === 'range') {
    days = Number(v)
    drawPlot()
  }
  if (el.id === 'filter') {
    filter = v
    offset = 0
    results()
  }
  if (el.id === 'type') {
    editor.data.type = v
    editor.reviewed = false
    unsaved = true
    writeFields()
  }
  if (el.id === 'kind') {
    editor.data.kind = v
    editor.reviewed = false
    unsaved = true
    if (editor.data.type !== 'bug') return
    const [env, summary, steps] = templates[v]
    $('in-environment').placeholder = env
    $('in-summary').placeholder = summary
    $('in-steps').placeholder = steps
  }
  if (el.id === 'log-file') importLog(el.files?.[0])
  if (el.id === 'reviewed') {
    editor.reviewed = el.checked
    gate()
  }
  if (el.id === 'format') {
    editor.fmt = v
    editor.reviewed = false
    exportPage()
  }
  if (el.id === 'scope') {
    editor.field = v
    updatePrivacy()
  }
  if (el.dataset.rule) {
    editor.active = [...app.querySelectorAll('input[data-rule]:checked')].map((n) => n.dataset.rule)
    editor.reviewed = false
    unsaved = true
    updatePrivacy()
  }
  if (el.id.startsWith('test')) checkTest()
})
window.addEventListener('beforeunload', (event) => {
  if (unsaved || busy) {
    event.preventDefault()
    event.returnValue = ''
  }
})
boot()
