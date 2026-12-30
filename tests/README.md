# Testing Issue Preflight

From the repository root, use Node.js 24 and run `npm test`. No dependencies or API credentials are needed.

- `engine.test.mjs` checks masking, exports, status counts, duplicate matches and Pages paths.
- `flow.test.mjs` exercises editor actions and save conflicts with a simulated document.
- `workspace.test.mjs` tests SQLite persistence, request validation, account isolation and backup merging.
- `sample.json` is a fictional input for `node cli.mjs tests/sample.json`.

For a browser check, use Fill example, review the masked preview, save, refresh, and verify the fix. Try importing a backup twice to check that reports are preserved without creating extra copies. Always use fictional data.
