<div align="center">

<img src="docs/assets/banner.png" alt="FormHarbor — self-hosted forms and surveys" width="100%">

# FormHarbor

**Your forms. Your server. No response caps.**

A self-hosted form & survey platform — visual builder, conditional logic, response inbox,
analytics, webhooks and exports — in one zero-dependency Node.js app.

[![CI](https://github.com/rafixbo/formharbor/actions/workflows/ci.yml/badge.svg)](https://github.com/rafixbo/formharbor/actions/workflows/ci.yml)
[![Pages demo](https://github.com/rafixbo/formharbor/actions/workflows/pages.yml/badge.svg)](https://github.com/rafixbo/formharbor/actions/workflows/pages.yml)
[![Release](https://img.shields.io/github/v/release/rafixbo/formharbor)](https://github.com/rafixbo/formharbor/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-teal.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-339933.svg)](package.json)
[![Dependencies](https://img.shields.io/badge/dependencies-0-blue.svg)](package.json)

**[Live demo](https://rafixbo.github.io/formharbor/)** · demo login `demo@formharbor.local` / `demo1234` (data stays in your browser)

</div>

## Why FormHarbor exists

Teams, teachers, student organizations and small businesses collect registrations, feedback and
applications every day. Hosted form tools cap free plans at as few as **10 responses a month**
(Typeform's free plan, checked December 2026 — see [docs/RESEARCH.md](docs/RESEARCH.md)) and charge
per response or per seat after that, while your respondents' data lives on someone else's cloud.

FormHarbor is the self-hosted alternative: **unlimited forms, unlimited responses, every feature
included**, running as a single small process on a $5 VPS, a home server, or your laptop. Your data
is one JSON file you own and can back up.

## Screenshots

> Demo renders of the shipped UI (same layout, colors and seed data as the live demo).

| Dashboard | Public form | Analytics |
|---|---|---|
| ![Dashboard](docs/assets/screenshot-dashboard.png) | ![Public form](docs/assets/screenshot-public-form.png) | ![Analytics](docs/assets/screenshot-analytics.png) |

## Features

| Area | What you get |
|---|---|
| **Visual builder** | 15 field types — short/long text, email, phone, number, single/multi choice, dropdown, rating, date, yes/no, URL, file name/reference, section, statement. Add, reorder, duplicate, delete. |
| **Conditional logic** | Show or hide any field based on an earlier answer (`equals`, `not equals`, `contains`, `is answered`). |
| **Multi-page forms** | Assign fields to pages; respondents get Back/Continue navigation and a progress bar. |
| **Validation** | Required, min/max value, min/max length, regex pattern — enforced in the browser and again on the server. |
| **Public forms** | Clean slug links (`#/f/event-registration`), iframe embed and one-line script embed, 6 themes, dark mode. |
| **Spam protection** | Honeypot field, submission-timing check, link-flood scoring and per-IP rate limits. No captchas. |
| **Response inbox** | Search, star, archive, delete; full answer detail per response. |
| **Analytics** | Views, starts, completions, conversion, start/completion rates, 14-day chart, per-field breakdowns (choice counts, rating averages). |
| **Exports** | One-click CSV (spreadsheet-ready, properly escaped) and JSON. |
| **Webhooks** | POST every submission to your endpoint, per form or all forms, with test ping and a delivery log. |
| **Form settings** | Close date, response cap, thank-you message, redirect URL, collect email, one-response-per-email. |
| **Templates** | Event registration, customer feedback, job/volunteer application, research survey, contact form, order/booking request. |
| **Team roles** | Owner / editor / viewer accounts, scrypt-hashed passwords, 7-day sessions. |
| **API tokens + REST API** | Hashed bearer tokens, `/api/v1/forms` and responses endpoints. |
| **Audit log** | Who did what, when — registrations, form changes, exports of trust. |
| **Backup / restore** | Whole workspace in one JSON file, from the UI or the CLI. |
| **PWA + demo mode** | Installable web app; the static demo runs fully in-browser with seeded data. |
| **CLI** | `serve`, `seed`, `demo`, `backup`, `restore`, `export`, `forms`. |
| **Docker** | One container, one volume, GHCR image on every release. |

## Quick start

### Docker (recommended)

```bash
docker run -d --name formharbor -p 4330:4330 -v formharbor:/data \
  ghcr.io/rafixbo/formharbor:latest
```

Or with Compose: `docker compose up -d` (uses [docker-compose.yml](docker-compose.yml)).

Open <http://localhost:4330> and register — **the first account becomes the owner**.
Then add editors/viewers from **Settings**.

### Node.js (20+)

```bash
git clone https://github.com/rafixbo/formharbor.git
cd formharbor
npm start            # http://localhost:4330 — zero dependencies, nothing to install
```

Want to look around first?

```bash
npm run demo         # seeds a demo workspace: demo@formharbor.local / demo1234
```

### Configuration

| Environment variable | Default | Purpose |
|---|---|---|
| `PORT` | `4330` | HTTP port |
| `FORMHARBOR_DATA` | `./data/formharbor.json` | Path to the JSON data file |
| `FORMHARBOR_SEED` | unset | Set to `1` to seed the demo workspace on first boot |

Put FormHarbor behind your reverse proxy (Caddy, nginx, Cloudflare Tunnel) for HTTPS in production.
See [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md).

## How it works

```
Browser (SPA + PWA) ──REST/JSON──> Node.js server (zero deps)
                                     ├─ auth (scrypt + sessions + roles)
                                     ├─ forms / responses / analytics
                                     ├─ webhooks (fetch, delivery log)
                                     └─ JSON file store (atomic writes)
Static demo (GitHub Pages) ──> same SPA + in-browser demo engine (localStorage)
```

The same single-page app runs in both modes: against the real API when self-hosted, and against a
built-in demo engine on static hosting, so the public demo is fully interactive.
Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## API

```bash
# Create a token in Integrations, then:
curl -H "Authorization: Bearer fh_…" https://forms.example.com/api/v1/forms
curl -H "Authorization: Bearer fh_…" https://forms.example.com/api/v1/forms/<id-or-slug>/responses
```

Full reference: [docs/API.md](docs/API.md). Webhook payloads look like:

```json
{
  "event": "response.created",
  "form": { "id": "frm_…", "slug": "event-registration", "title": "Event registration" },
  "response": { "id": "rsp_…", "answers": { "fld_…": "Ayesha Rahman" }, "email": "…", "submittedAt": "…" }
}
```

## CLI

```bash
node src/cli.js serve [--port 4330]
node src/cli.js seed [--force]          # demo workspace
node src/cli.js backup backup.json
node src/cli.js restore backup.json
node src/cli.js forms                   # list forms + response counts
node src/cli.js export event-registration csv
```

## Development

```bash
npm run lint     # syntax check + secret scan over every JS file
npm test         # 69 tests: core logic, validation, analytics, full HTTP flows
npm run demo     # seeded workspace on :4330
```

CI runs lint + tests on Node 20/22/24 plus a Docker build-and-smoke job.
Releases ship a tarball + SHA-256 sums and a GHCR image via GitHub Actions.

## FAQ

**Is it really unlimited?** Yes. There is no metering code. Your disk and bandwidth are the only limits.

**Where does my data live?** In one JSON file (`FORMHARBOR_DATA`). Back it up like any file;
restore from the Settings page or the CLI.

**Can respondents submit without an account?** Yes — public form links need no login.
Accounts are only for your team.

**How do I stop spam?** It's on by default: honeypot + timing + rate limit. For public forms
under heavy attack, also put the instance behind your proxy's rate limiting.

**Does it send email notifications?** Not directly — use a webhook to your own mail/automation
service. That keeps FormHarbor free of SMTP configuration.

**File uploads?** The `file_name` field collects a file name/reference (e.g. a Drive link in a URL
field). Binary uploads are on the roadmap.

**Can I embed a form in my site?** Yes — iframe snippet or one-line script from the Share tab.

## Roadmap

- Binary file-upload fields with local/S3 storage
- Email notifications via optional SMTP
- Form cloning across workspaces, response editing
- i18n for the public form UI
- Optional SQLite/Postgres store for very large response volumes

## Documentation

- [Research & competitor analysis](docs/RESEARCH.md)
- [Architecture](docs/ARCHITECTURE.md)
- [User guide](docs/USER-GUIDE.md)
- [Self-hosting guide](docs/SELF-HOSTING.md)
- [API reference](docs/API.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE) © 2026 Rafi. Use it, self-host it, white-label it.
