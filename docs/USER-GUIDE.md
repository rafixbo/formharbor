# FormHarbor user guide

## 1. Create your workspace

Open your FormHarbor instance and choose **Get started**. The first account registered on a fresh
server becomes the **owner**. Add teammates later from **Settings → Team** with roles:

- **Owner** — everything, including team, backup/restore and the audit log.
- **Editor** — build forms, read and manage responses, webhooks and tokens.
- **Viewer** — read-only: forms, responses, analytics.

## 2. Build a form

**New form** for a blank canvas, or **Templates** for registration / feedback / application /
survey / contact / order starting points.

In the builder:

- Click a field type in the palette to add it (15 types, from short text to rating to sections).
- Edit the label, help text and options (one per line for choice fields).
- Mark fields **Required**, set a **Page** number to split the form into pages with a progress bar.
- Expand **Validation & conditional logic** for min/max, length, regex pattern, and rules like
  *"Show only when → Follow up? → equals → yes"*.
- Reorder with the arrow buttons, duplicate, or delete. **Save changes** when done.

## 3. Publish and share

Click **Publish form**, then open the **Share** tab for:

- the public link (anyone can respond, no account),
- the slug (rename it to something memorable),
- an iframe embed snippet for websites/LMS pages,
- a one-line script embed.

## 4. Form settings

- **Theme** — accent color for the public form (dark mode follows the visitor's system).
- **Status** — draft / published / closed.
- **Close date** and **response cap** — stop accepting automatically.
- **Thank-you message** and optional **redirect URL**.
- **Collect respondent email**, **one response per email**, **progress bar** toggle.

Spam protection (honeypot, timing check, rate limit) is always on — nothing to configure.

## 5. Responses

The **Responses** tab is your inbox: search across answers, filter Inbox / Starred / Archived,
expand any response to see all answers, star the important ones, archive the handled ones.
Export **CSV** (opens cleanly in Excel/Sheets) or **JSON** at any time.

## 6. Analytics

Views → starts → completions funnel with conversion rates, a 14-day response chart, and per-field
breakdowns: choice counts with bars, rating/number averages. No third-party trackers are involved;
events are counted on your own server.

## 7. Automate

**Integrations** holds:

- **Webhooks** — POST each submission as JSON to your endpoint (per form or all forms).
  Use **Test ping** to verify, and check the delivery log when something looks off.
- **API tokens** — bearer tokens for scripts and dashboards. Shown once, stored hashed, revocable.

## 8. Back up

**Settings → Download backup** saves the whole workspace as one JSON file. Restore replaces the
workspace from such a file. The CLI does the same headlessly (`backup` / `restore` commands).
