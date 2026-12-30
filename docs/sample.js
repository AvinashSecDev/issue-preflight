import { blank, today } from './engine.js'
export const example = {
  ...blank(),
  repo: 'atlas/reports',
  summary: 'CSV export fails with spaces in the filename',
  steps: '1. Open Reports and select Export.\n2. Name the file “monthly report”.\n3. Select Export CSV.',
  expected: 'The browser downloads monthly report.csv.',
  actual: 'Export returns HTTP 500 and no file is downloaded.',
  environment: 'Windows 11 · Edge · Atlas 2.4.1',
  logs: '[demo] Export failed, HTTP 500\nAuthorization: Bearer DEMO_ONLY_TOKEN\nuser=demo@example.test\npath=C:\\Users\\Demo\\monthly.csv\nhost=internal-demo.example',
}
const data = [
  [
    'CSV export fails with spaces in the filename',
    'atlas/reports',
    'Export the monthly report as “monthly report.csv”.',
    'A CSV file downloads.',
    'HTTP 500 appears.',
  ],
  [
    'Dark mode resets after page refresh',
    'orbit/ui',
    'Switch to dark mode and reload the page.',
    'The page stays dark.',
    'The theme returns to light.',
  ],
  [
    'Search results disappear on mobile',
    'atlas/search',
    'Search for a project, then close the keyboard.',
    'Results stay visible.',
    'The result list clears.',
  ],
  [
    'Login redirects to a blank page',
    'orbit/auth',
    'Sign in and open the dashboard.',
    'The dashboard loads.',
    'An empty page opens.',
  ],
  [
    'CLI ignores custom config path',
    'forge/cli',
    'Run the CLI with a config file in a subfolder.',
    'It uses the provided config.',
    'It reads the default settings.',
  ],
  [
    'Duplicate entries in activity feed',
    'atlas/core',
    'Refresh the activity tab twice.',
    'Each event appears once.',
    'The first item appears twice.',
  ],
  [
    'CSV export fails for filename with spaces',
    'atlas/reports',
    'Set a CSV file name with spaces and export.',
    'The file saves.',
    'Export fails with a server error.',
  ],
  [
    'Image upload stalls at 90%',
    'orbit/ui',
    'Upload a 2 MB PNG.',
    'The upload completes.',
    'Progress stops at 90%.',
  ],
  [
    'Markdown tables overflow the editor',
    'leaf/editor',
    'Paste a wide Markdown table.',
    'Content stays inside the panel.',
    'A horizontal scrollbar appears on the whole page.',
  ],
  [
    'Password reset link expires immediately',
    'orbit/auth',
    'Open a fresh reset email and follow the link.',
    'The form opens.',
    'The link appears expired.',
  ],
  [
    'Windows installer skips desktop shortcut',
    'forge/cli',
    'Enable shortcut creation and run the installer.',
    'A shortcut is added.',
    'No shortcut appears.',
  ],
  [
    'Notifications show an incorrect timestamp',
    'atlas/core',
    'Set a non-UTC time zone and open a notification.',
    'The local time appears.',
    'It shows UTC.',
  ],
  [
    'Dark mode resets on refresh',
    'orbit/ui',
    'Enable the dark theme and refresh.',
    'The theme persists.',
    'Light mode returns.',
  ],
  [
    'File picker loses selection on resize',
    'leaf/editor',
    'Select a PDF and resize the window.',
    'Selection persists.',
    'The selection clears.',
  ],
  [
    'Missing results for accented characters',
    'atlas/search',
    'Search for “café”.',
    'The matching record appears.',
    'No matches appear.',
  ],
  [
    'Cannot dismiss the welcome dialog',
    'orbit/ui',
    'Open onboarding and press Escape.',
    'The dialog closes.',
    'The dialog stays open.',
  ],
  [
    'API drops the last page of records',
    'atlas/core',
    'Request the final page with a limit of ten.',
    'Remaining records appear.',
    'An empty list is returned.',
  ],
  [
    'Copy button strips code indentation',
    'leaf/editor',
    'Copy an indented code block and paste it.',
    'Leading spaces are preserved.',
    'Indentation disappears.',
  ],
  [
    'Report sorting reverses numeric values',
    'atlas/reports',
    'Sort amounts from low to high.',
    'Smaller numbers appear first.',
    'The order is descending.',
  ],
  [
    'Terminal colors persist in plain output',
    'forge/cli',
    'Save the plain output in a file.',
    'The file contains readable text.',
    'Color codes are visible.',
  ],
  [
    'Empty folder crashes the project browser',
    'atlas/core',
    'Open a folder without files.',
    'An empty state appears.',
    'The view stops responding.',
  ],
  [
    'Escape key clears unsaved changes',
    'leaf/editor',
    'Write a sentence and press Escape.',
    'The text remains.',
    'The last edits disappear.',
  ],
  [
    'Session timeout shows wrong message',
    'orbit/auth',
    'Let a session expire and open the profile.',
    'A sign-in prompt appears.',
    'A connection error appears.',
  ],
  [
    'Calendar excludes the end date',
    'atlas/reports',
    'Filter a report from Monday to Wednesday.',
    'Three days are included.',
    'Wednesday is missing.',
  ],
  [
    'Menu items overlap at high zoom',
    'orbit/ui',
    'Set zoom to 200% and open the menu.',
    'Each option is readable.',
    'Options overlap.',
  ],
  [
    'Progress spinner remains after cancellation',
    'orbit/ui',
    'Cancel an upload while it is running.',
    'The spinner stops.',
    'It continues indefinitely.',
  ],
  [
    'Offline edits are lost on reconnect',
    'leaf/editor',
    'Type a sentence offline, then reconnect.',
    'The edits merge.',
    'Local text disappears.',
  ],
  [
    'Sidebar focus skips the first link',
    'orbit/ui',
    'Tab from the logo into navigation.',
    'The first link receives focus.',
    'Focus jumps to the second link.',
  ],
  [
    'Long branch names break the prompt',
    'forge/cli',
    'Open a project with an 80-character branch name.',
    'The prompt wraps.',
    'The branch name overlaps the input.',
  ],
  [
    'Search suggestions ignore the current project',
    'atlas/search',
    'Switch projects and start typing a search.',
    'Only this project is suggested.',
    'Older projects appear.',
  ],
  [
    'Webhook events arrive out of order',
    'atlas/core',
    'Change the same item twice in quick succession.',
    'Updates arrive in order.',
    'The last update arrives first.',
  ],
  [
    'PDF preview shows an extra blank page',
    'atlas/reports',
    'Preview a one-page invoice.',
    'The document has one page.',
    'A second blank page appears.',
  ],
  [
    'Navigation breadcrumb links to the wrong folder',
    'leaf/editor',
    'Open a nested folder and choose its parent.',
    'The parent opens.',
    'The root opens.',
  ],
  [
    'Access settings fail to save',
    'orbit/auth',
    'Change the sample permissions and save.',
    'The change is applied.',
    'The settings revert.',
  ],
  [
    'Date picker highlights yesterday',
    'orbit/ui',
    'Open the picker just after midnight.',
    'Today is selected.',
    'Yesterday is highlighted.',
  ],
  [
    'Config migration removes comments',
    'forge/cli',
    'Migrate a configuration with comments.',
    'Comments are preserved.',
    'All comments are removed.',
  ],
  [
    'Long titles cover the download button',
    'atlas/reports',
    'Use a long report title on a small screen.',
    'The button remains accessible.',
    'The title covers the button.',
  ],
  [
    'Unsaved filters persist between teams',
    'atlas/search',
    'Apply a filter and switch teams.',
    'The default filters load.',
    'The previous filter remains.',
  ],
]
export function samples(now = Date.now()) {
  const series = (counts) =>
    counts.flatMap((n, i) =>
      Array.from(
        { length: n },
        (_, j) => today(i, now) + ((n - j) / (n + 1)) * (i === 0 ? now - today(0, now) : 20 * 3600000),
      ),
    )
  const complete = series([7, 5, 4, 6, 3, 4, 2]),
    pass = series([5, 4, 2, 3, 1, 2, 1])
  const drafts = [0, 4, 9, 16, 20, 27, 35],
    fixed = [2, 5, 7, 8, 11, 13, 15, 17, 18, 21, 22, 24, 26, 28, 29, 32, 34, 37]
  let ci = 0,
    vi = 0
  return data.map(([summary, repo, steps, expected, actual], i) => {
    const draft = drafts.includes(i),
      verified = fixed.includes(i),
      id = 38 - i
    const passed = verified ? pass[vi++] : null
    let completed = draft ? null : complete[ci++]
    if (passed) completed = Math.min(completed, passed - 60000)
    let updated = draft ? now - (i ? i * 2 * 60 : 8) * 60000 : passed || completed
    const created = (completed || updated) - (30 + i * 3) * 60000
    return {
      id,
      kind: repo.includes('cli') ? 'cli' : summary.includes('API') ? 'api' : 'web',
      summary,
      repo,
      steps,
      expected,
      actual,
      environment: draft
        ? ''
        : repo.includes('cli')
          ? 'Windows 11 · Forge 1.8.0'
          : 'Windows 11 · Edge · Demo 2.4',
      logs: '',
      created,
      updated,
      completed,
      test: verified
        ? { version: '2.5.' + (i % 9), passed, at: passed, checks: [true, true, true] }
        : null,
    }
  })
}
