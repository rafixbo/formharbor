# Changelog

All notable changes to FormHarbor are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow SemVer.

## [1.0.0] - 2026-12-17

### Added
- Visual form builder with 15 field types, reorder/duplicate, multi-page forms with progress bar.
- Conditional logic (show/hide by earlier answer) enforced in UI and on the server.
- Validation rules: required, min/max, length, regex pattern.
- Public form pages with slug links, iframe + script embeds, 6 themes, dark mode.
- Spam protection: honeypot, timing check, link-flood scoring, per-IP rate limits.
- Response inbox with search, star, archive; CSV and JSON export.
- Analytics: views/starts/completions funnel, conversion rates, 14-day chart, per-field breakdown.
- Webhooks with test ping and delivery log; API tokens and a versioned REST read API.
- Team roles (owner/editor/viewer), scrypt passwords, sessions, audit log.
- Form settings: close date, response cap, thank-you message, redirect, collect email,
  one-response-per-email.
- Six templates: registration, feedback, application, survey, contact, order.
- Backup/restore as a single JSON file (UI + CLI); CLI for serve/seed/demo/export.
- PWA (manifest + service worker) and a fully interactive in-browser demo for static hosting.
- Docker image (GHCR) + Compose file; CI on Node 20/22/24 with Docker smoke test.
- 69 automated tests across core logic, HTTP flows and demo invariants.
