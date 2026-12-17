# Contributing to FormHarbor

Thanks for helping make self-hosted forms better.

## Ground rules

- **Zero dependencies is a feature.** The server and UI use only Node.js built-ins and vanilla
  browser JS. Please don't add npm packages; if something truly needs one, open an issue first.
- **English only** in code, comments, docs and commit messages.
- Keep the data file format backward compatible, or bump `version` in `src/store.js` with a migration.
- Every behavior change needs a test. The suite is fast; run it before pushing.

## Development

```bash
npm run demo     # seeded workspace at http://localhost:4330 (demo@formharbor.local / demo1234)
npm run lint     # syntax + secret scan
npm test         # node:test suite
```

## Pull requests

1. Fork, branch from `main`, make focused commits with clear messages.
2. `npm run lint && npm test` must pass (CI also runs Node 20/22/24 + Docker smoke).
3. Update `CHANGELOG.md` under an "Unreleased" heading.
4. Describe what changed and how you verified it. Screenshots for UI changes are appreciated.

## Reporting bugs

Include your FormHarbor version, how you run it (Docker/Node), and steps to reproduce.
For security issues, see [SECURITY.md](SECURITY.md) instead of opening a public issue.
