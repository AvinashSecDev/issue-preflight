export const types = {
  bug: [
    'Bug report',
    'Steps to reproduce',
    'Expected behavior',
    'Actual behavior',
    'Environment',
    'CSV export fails with spaces in the filename',
    'Open Reports, give a file a name with spaces, then export it.',
    'The CSV file downloads.',
    'The server returns an error.',
    'Windows 11, Edge, app version',
  ],
  feature: [
    'Feature request',
    'User problem',
    'Proposed change',
    'Current workaround',
    'Who would benefit',
    'Add a keyboard shortcut for search',
    'Describe a task that takes too many steps.',
    'What would make it easier?',
    'How do you do it today?',
    'Which users or devices would this help?',
  ],
  performance: [
    'Performance',
    'Steps to measure',
    'Target result',
    'Observed result',
    'Test environment',
    'Slow results for large folders',
    'Specify dataset size and repeatable steps.',
    'How fast should it run?',
    'Include actual timings and run count.',
    'OS, CPU, application version',
  ],
  ui: [
    'Design & usability',
    'Steps to the screen',
    'Expected layout',
    'Observed layout',
    'Device and viewport',
    'Settings button overlaps the title',
    'Open Settings and resize the window.',
    'Where should each item appear?',
    'Describe the overlap or missing text.',
    'Browser, zoom, screen width',
  ],
  docs: [
    'Documentation',
    'Page and section',
    'Suggested correction',
    'Current text or gap',
    'Documentation version',
    'Setup guide omits the build step',
    'Include a public page and heading.',
    'Write the corrected example.',
    'What instruction is missing or wrong?',
    'Language, release or branch',
  ],
  api: [
    'API issue',
    'Request to reproduce',
    'Expected response',
    'Observed response',
    'API environment',
    'Pagination drops the last item',
    'Provide a method and path without secrets.',
    'Expected status and response shape.',
    'Actual status and a sanitized response.',
    'API version and client',
  ],
  tests: [
    'Test failure',
    'Test command',
    'Expected result',
    'Failure details',
    'Runtime and version',
    'Date formatting test fails in CI',
    'List the suite and command.',
    'What should the assertion return?',
    'What did the assertion return?',
    'CI runner, OS, runtime and version',
  ],
  accessibility: [
    'Accessibility',
    'Steps to reproduce',
    'Expected interaction',
    'Observed barrier',
    'Assistive technology',
    'Keyboard focus skips the save button',
    'Describe key presses or navigation steps.',
    'What should be reachable or announced?',
    'Where does navigation break?',
    'Browser, OS and assistive tools',
  ],
}
export const headings = (type) => ['Summary', ...(types[type] || types.bug).slice(1, 5), 'Logs']
export function githubUrl(value) {
  const repo = value
    .trim()
    .replace(/^https:\/\/github\.com\//i, '')
    .replace(/\/$/, '')
    .replace(/\.git$/, '')
  if (
    !/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(repo) ||
    ['.', '..'].includes(repo.split('/')[1])
  )
    return ''
  return 'https://github.com/' + repo + '/issues/new/choose'
}
export function answer(question, data, local = false) {
  const q = question.toLowerCase()
  if (/vulnerab|security flaw|exploit/.test(q))
    return 'Keep vulnerability details private. Follow the project’s SECURITY.md or its private reporting option on GitHub.'
  if (/privacy|mask|log|personal|secret|token|secure/.test(q))
    return 'Remove passwords and private identifiers first. In Privacy review, enter a private phrase on each line, then check the entire output. Patterns can miss details.'
  if (/sync|save|account|sign in|cloud|where/.test(q))
    return local
      ? 'Choose Local database for SQLite or On this device for browser storage. Sample reports are kept separately.'
      : 'Reports stay in this browser. Open the workspace menu to download a backup and import it on another device. GitHub handles sign-in when you submit an issue.'
  if (/github|publish|upload|submit/.test(q))
    return 'Enter the repository as owner/project, review the Markdown, then choose Prepare for GitHub. Copy the text, open GitHub, choose the right template and submit it there.'
  if (/duplicat|similar/.test(q))
    return 'Duplicates compares saved titles in this workspace. Compare both reports before linking. Search the project on GitHub as well.'
  if (/verify|verified|success|fix/.test(q))
    return 'Open a completed report, choose Verify fix, record the tested build and repeat the steps. Confirm all checks if the issue is fixed.'
  if (/type|template|category|choose/.test(q))
    return 'Use Bug report for broken behavior, Feature request for a new capability, or a specific template for speed, layout, docs, APIs, tests or accessibility.'
  if (data) {
    const fields = ['summary', 'steps', 'expected', 'actual', 'environment'],
      i = fields.findIndex((k) => !data[k]?.trim()),
      t = types[data.type] || types.bug
    return i < 0
      ? 'Your five fields are filled. Read each step as if you were seeing the problem for the first time, then review private details.'
      : 'Next, fill in “' +
          headings(data.type)[i] +
          '”. ' +
          (i === 0 ? 'Try a short title such as “' + t[5] + '”.' : t[i + 5])
  }
  return 'Choose New report to start. Ask me about templates, privacy, duplicates, saving, GitHub, or verifying a fix.'
}
