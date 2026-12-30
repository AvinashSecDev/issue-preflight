# Issue Preflight

**[Open the app](https://avinashsecdev.github.io/issue-preflight/)** · [Report a bug](https://github.com/AvinashSecDev/issue-preflight/issues/new) · [Contribute](CONTRIBUTING.md)

Issue Preflight helps contributors write reproducible GitHub issues without accidentally sharing private log data. It also helps maintainers distinguish finished reports from fixes they have actually retested.

## Try it in one minute

1. Choose **New report** and **Fill example** to load a fictional CSV export bug.
2. Select **Review privacy**. Compare the original with the masked preview, then add any private phrases the checks missed.
3. Open **Review export**, read the output and confirm the review. Choose **Complete report** to update your dashboard.
4. Reopen the saved report and select **Verify fix** when you have a build to retest.

For a real issue, enter a repository such as `owner/project`. Choose **Prepare for GitHub**, copy the reviewed Markdown and open the repository's issue form. Sign in on GitHub and submit there. No GitHub token or API key is needed in this app.

## What it does

- Guides you through bug, feature request, performance, design and usability, documentation, API, test failure and accessibility reports.
- Masks common private values such as authorization headers, email addresses and local usernames. Add your own phrases to hide.
- Compares report titles in the current workspace and lets you review suspected duplicates.
- Tracks drafts, completed reports and verified fixes. Editing a verified report resets verification when the contents change.
- Exports Markdown, plain text and JSON. A rule-based guide answers common questions locally.

## Choose your workspace

| Option | Where your reports stay | Getting started |
| --- | --- | --- |
| [GitHub Pages](https://avinashsecdev.github.io/issue-preflight/) | Local storage in this browser profile | Open the link and start writing |
| Sample data | A separate set of fictional records in your browser | Choose **Explore sample data** |
| Local server | SQLite on your own computer | Run the commands below |

**Move between devices** using the workspace menu next to the Dashboard heading. Choose **Download backup**, move the private JSON file to your other device and select **Import backup**. The importer preserves existing reports, skips exact copies and remaps duplicate links. Updates from other devices are manual. Back up before clearing site data or changing browsers.

## Run locally

Use Node.js 24 or later with npm. There are no third-party runtime dependencies or build steps. In PowerShell or a terminal, run

```sh
git clone https://github.com/AvinashSecDev/issue-preflight.git
cd issue-preflight
npm test
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The local server creates `data/preflight.sqlite` on first launch. Keep it on a trusted machine. Press Ctrl+C to stop.

### Command-line example

```sh
node cli.mjs tests/sample.json
node cli.mjs tests/sample.json --out report.md
```

Use [the sample](tests/sample.json) as a starting point. The CLI prints the number of masked matches and refuses to overwrite an existing output file.

## Privacy and limits

Review every export. Pattern matching can miss secrets or hide harmless text. Never paste live credentials. The app does not post reports automatically. GitHub Pages serves the app files, while the report contents remain in your browser unless you export or share them. See [SECURITY.md](SECURITY.md) for details.

Workspaces hold up to 250 reports, subject to browser storage quotas and a 1 MB request limit for SQLite saves. Browser backups are limited to 5 MB. Duplicate suggestions use saved titles in this workspace. Search the destination repository before submitting a new issue.

## Project layout

| Path | Purpose |
| --- | --- |
| `docs/` | GitHub Pages frontend, report engine, templates, privacy checks and backups |
| `server.mjs`, `workspace.mjs`, `schema.sql` | Optional local HTTP server, revision checks and SQLite schema |
| `cli.mjs` | Command-line report generator using the same masking engine |
| `tests/` | Automated tests and a synthetic sample |

Pages serves `docs/` directly from the main branch. Local development uses the same frontend. Run `npm test` before submitting changes.

## License

[MIT](LICENSE). The bundled [DM Sans fonts](docs/OFL.txt) and [Lucide icons](docs/lucide-license.txt) retain their own licenses.
