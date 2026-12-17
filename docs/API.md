# FormHarbor API reference

Base URL: your instance, e.g. `https://forms.example.com`.
All bodies are JSON. Errors look like `{ "error": "…" }` with a matching HTTP status;
validation failures add `fieldErrors` keyed by field id.

## Authentication

- **Browser session**: `POST /api/auth/register` / `POST /api/auth/login` set an
  `fh_session` HttpOnly cookie (7 days). `GET /api/auth/me`, `POST /api/auth/logout`.
  The first registered account becomes `owner`; later self-registrations become `viewer`
  (owners can promote from Settings).
- **API token**: create in **Integrations**, then send `Authorization: Bearer fh_…`.
  Tokens carry the creator's role. Only SHA-256 hashes are stored.

Roles: `viewer` (read) < `editor` (write forms/responses/webhooks/tokens) < `owner`
(team, backup/restore, audit).

## Public endpoints (no auth)

| Method & path | Purpose |
|---|---|
| `GET /api/public/forms/:slug` | Public form + availability. Records a view. |
| `POST /api/public/forms/:slug/start` | Records a start (funnel). |
| `POST /api/public/forms/:slug/submit` | Submit `{ answers, email, website, startedAt }`. `website` is the honeypot (leave empty); `startedAt` is the epoch-ms render time for the timing check. Returns `{ ok, responseId, thankYouMessage, redirectUrl }`. |
| `GET /embed/:slug.js` | Script embed that injects an iframe. |
| `GET /api/health` | `{ ok, app, version, users, forms }`. |

Submit errors: `403` closed/capped/unpublished, `409` duplicate email (one-per-email forms),
`422` validation with `fieldErrors`, `429` rate limited, `400` spam-flagged.

## Workspace endpoints (auth)

| Method & path | Role | Purpose |
|---|---|---|
| `GET /api/forms` | viewer | List forms with response/view counts |
| `POST /api/forms` | editor | Create form |
| `GET /api/forms/:id` | viewer | One form |
| `PUT /api/forms/:id` | editor | Update title/description/fields/theme/status/settings/slug |
| `DELETE /api/forms/:id` | editor | Delete form + responses + events |
| `POST /api/forms/:id/duplicate` | editor | Copy as draft |
| `GET /api/templates` | viewer | Template catalog |
| `POST /api/forms/from-template` | editor | `{ key }` → new draft form |
| `GET /api/forms/:id/responses?q=&filter=inbox\|starred\|archived\|all` | viewer | Response inbox |
| `PATCH /api/forms/:id/responses/:responseId` | editor | `{ starred, archived }` |
| `DELETE /api/forms/:id/responses/:responseId` | editor | Delete response |
| `GET /api/forms/:id/analytics` | viewer | Funnel, daily series, per-field breakdown |
| `GET /api/forms/:id/export?format=csv\|json` | viewer | Download responses |
| `GET/POST /api/webhooks` | viewer/editor | List (with deliveries) / create `{ url, formId }` (`"*"` = all) |
| `PATCH/DELETE /api/webhooks/:id` | editor | Pause/resume, delete |
| `POST /api/webhooks/:id/test` | editor | Send `webhook.test` ping |
| `GET/POST /api/tokens`, `DELETE /api/tokens/:id` | editor | API tokens (plain token shown once on create) |
| `GET/POST /api/users`, `PATCH/DELETE /api/users/:id` | owner | Team management |
| `GET /api/audit` | owner | Audit log (last 200) |
| `GET /api/backup`, `POST /api/restore` | owner | Whole-workspace JSON backup/restore |

## Versioned read API (token-friendly)

```bash
curl -H "Authorization: Bearer fh_…" https://forms.example.com/api/v1/forms
curl -H "Authorization: Bearer fh_…" https://forms.example.com/api/v1/forms/<id-or-slug>/responses
```

## Webhooks

On every accepted submission, each active matching webhook receives:

```http
POST <your-url>
Content-Type: application/json
X-FormHarbor-Event: response.created

{
  "event": "response.created",
  "form": { "id": "frm_…", "slug": "event-registration", "title": "Event registration" },
  "response": {
    "id": "rsp_…",
    "answers": { "fld_…": "Ayesha Rahman", "fld_…": ["Morning", "Afternoon"] },
    "email": "ayesha@example.com",
    "submittedAt": "2026-12-17T14:00:00.000Z"
  }
}
```

Answer keys are field ids (stable across label edits). Deliveries time out after 5s and are
recorded in the delivery log with status code or error. There are no automatic retries in v1 —
check the log, fix the endpoint, and use **Test ping**.
