# FormHarbor architecture

FormHarbor is deliberately boring technology: one Node.js process, zero npm dependencies, one JSON
data file, and a vanilla-JS single-page app. Boring means it runs anywhere Node 20+ runs, audits
in an afternoon, and has no supply chain to compromise.

## Components

```
src/
  util.js    ids, slugs, CSV, hashing, date helpers
  core.js    domain logic: field types, sanitization, conditional logic,
             validation, spam scoring, availability, analytics, templates
  auth.js    scrypt password hashing, session/API token generation, roles
  store.js   JSON file store (atomic tmp+rename writes), demo seeding
  server.js  HTTP server: REST API, public form endpoints, webhooks,
             embed script, static SPA hosting
  cli.js     serve / seed / demo / backup / restore / export / forms
public/
  index.html SPA shell (relative asset paths — works under /<repo>/ on Pages)
  styles.css design system (CSS variables, light/dark, 8px grid)
  app.js     router + views: landing, auth, dashboard, builder, share,
             responses, analytics, form settings, integrations, settings,
             public form renderer
  demo.js    in-browser demo engine implementing the same API surface
             over localStorage (GitHub Pages / static hosting)
  sw.js      service worker (network-first, API bypass) for PWA install
test/
  core.test.js    domain logic (40 tests)
  server.test.js  full HTTP flows incl. webhooks + tokens (27 tests)
  demo.test.js    static-demo invariants (2 tests)
```

## Data model

One JSON document (`FORMHARBOR_DATA`, default `./data/formharbor.json`):

| Collection | Contents |
|---|---|
| `users` | id, name, email, scrypt password hash, role (owner/editor/viewer) |
| `sessions` | SHA-256 of session token, userId, expiry (7 days) |
| `forms` | slug, title, description, fields[], theme, status, settings |
| `responses` | formId, answers (by field id), email, submittedAt, starred, archived, meta |
| `events` | formId, type (view/start), at — powers the analytics funnel |
| `webhooks` / `deliveries` | endpoints + last 300 delivery attempts |
| `tokens` | API tokens, SHA-256 hashed, prefix for display |
| `audit` | last 500 actions (actor, action, detail) |

Writes are atomic (write `file.tmp`, then rename), so a crash mid-write cannot corrupt the store.
The whole dataset is held in memory; at club/small-team scale (thousands of responses) this is
fast and simple. The store interface (`Store` class) is the seam where a SQLite adapter would slot in.

## Request flow: a public submission

1. `GET /api/public/forms/:slug` — records a `view` event, returns the public form view
   (internal settings like the response cap are stripped) plus availability.
2. First interaction — `POST …/start` records a `start` event.
3. `POST …/submit` — availability check (published? close date? cap?) → per-IP rate limit
   (20/10 min/form) → spam score (honeypot +100, submit <1.5s +60, link flood, repeated chars;
   block ≥60) → server-side validation of visible fields only (conditional logic applied) →
   one-response-per-email check → persist → fire webhooks (5s timeout, delivery logged) →
   thank-you message / redirect.

## Security decisions

- Passwords: scrypt (64-byte, per-user salt), constant-time compare.
- Sessions and API tokens: only SHA-256 hashes stored; cookies `HttpOnly; SameSite=Lax`.
- Roles enforced server-side on every route (`viewer` read, `editor` write, `owner` team/backup/audit).
- All user content is HTML-escaped in the SPA; redirect URLs restricted to http(s);
  webhook URLs restricted to http(s); request bodies capped at 2 MB.
- Login rate limiting (30/10 min/IP), submission rate limiting, spam scoring.
- No third-party requests from the UI: no analytics, no fonts CDN, no trackers.

## Demo mode

The SPA probes `/api/health`. On static hosting (or `?demo=1`, or any `*.github.io` host) it swaps
the transport to `demo.js`, an in-browser engine implementing the same endpoints over
`localStorage`, seeded with 3 forms and 20 responses. Every screen works; webhook *delivery* is the
one thing a browser cannot do, and the demo says so honestly in the delivery log.

## Deployment shapes

- **Docker**: `ghcr.io/rafixbo/formharbor` (built by the release workflow), volume at `/data`.
- **Bare Node**: `npm start` behind Caddy/nginx/Cloudflare Tunnel for HTTPS.
- **Static demo**: GitHub Pages serves `public/`; relative paths make it work under `/formharbor/`.
