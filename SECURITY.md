# Security and privacy

## Reporting a problem

Use GitHub private vulnerability reporting if it is available. Otherwise ask the maintainer for a private contact channel without including exploit details or sensitive data. Use fictional examples for public issues.

## What is stored

The Pages app processes report contents and guidance questions in the browser. Anyone with access to the same browser profile can read saved reports. Browser storage is scoped to the origin, so other projects on the same GitHub Pages origin may share access. Avoid sensitive work on shared or untrusted machines.

The optional local server binds to 127.0.0.1 and stores one user's workspace in data/preflight.sqlite. Anyone with sufficient local access may read it. Do not expose the local server to a network. Keep personal databases, exports and backup files out of Git.

## Before sharing

- Remove private details before pasting logs. Masking is best effort and can produce false positives and false negatives.
- Review Markdown for unintended links, images and mentions. Use private disclosure channels for security issues.
- Backup files are plain JSON with all saved report text, including any unmasked fields. Transfer them privately. Only import files you trust.
- Deleting a report does not remove copies on the clipboard, in exports, in backups or on GitHub.
- If a real credential is disclosed, revoke or rotate it immediately.
