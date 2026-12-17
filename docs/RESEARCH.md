# FormHarbor — research notes

**Logic first:** teams, teachers, student organizations and small businesses collect registrations,
feedback and applications every day, and hit hosted form-tool free caps or pay per response.
FormHarbor is a self-hosted, unlimited, privacy-owning alternative in one small app.
*Who uses it daily:* a club organizer running event sign-ups, a teacher collecting assignments
interest forms, a small shop taking order requests, a community running surveys.
*Why now:* response-capped pricing keeps tightening while self-hosting (Docker, cheap VPS,
tunnels) keeps getting easier; the gap is a form tool that is genuinely one small process.

Research date: 2026-12-17. GitHub numbers below were verified with `gh repo view` on that date.
Pricing figures come from the cited comparison guides checked the same day; anything not directly
verified is marked **unverified**.

## Trend signals

- **Response caps are the pain point.** Multiple December 2026 comparison guides lead with the same
  fact: Typeform's free plan allows **10 responses/month** across all forms, with paid tiers at
  roughly $39/mo (100 responses), $79/mo (1,000) and $129/mo billed monthly
  ([selfhostalternatives.com guide, updated 2026-12-05](https://selfhostalternatives.com/guides/typeform-alternative-self-hosted-heyform-opnform-formbricks/);
  [microbasehq.com roundup](https://microbasehq.com/blog/7-open-source-and-privacy-friendly-form-builders-to-replace-typeform-2026)
  lists slightly different historical figures, $25/$50/$83 — pricing moves often, treat exact
  numbers as of-check-date). Jotform's free Starter plan is listed at 5 forms / 100 submissions.
- **Self-hosted alternatives are actively sought and shipped.** The same guides benchmark HeyForm,
  OpnForm and Formbricks as the leading self-hosted Typeform replacements, and new entrants keep
  appearing (e.g. Formloom, MIT, launched Nov 2026, marketing "1,000 free responses vs Typeform's
  10" — [formloom.app](https://formloom.app/)).
- **Ops weight is the differentiator.** Guides repeatedly flag setup cost: HeyForm needs MongoDB +
  KeyDB, Formbricks is a "heavier stack", LimeSurvey needs PHP + a database, OpnForm's free
  self-hosted edition limits you to 2 users. "One process, one file" is the unmet niche.
- **Privacy/data ownership** is a stated buying reason in every roundup: responses on your server,
  no third-party trackers, GDPR-friendly by construction.
- **License matters for self-hosters.** Most incumbents are AGPL-3.0 (HeyForm, OpnForm core,
  Formbricks core); an MIT option is rare and explicitly marketed when it exists (Formloom).

## Competitor analysis (GitHub, verified 2026-12-17)

| Project | Stars | License | State | Notes |
|---|---:|---|---|---|
| [formbricks/formbricks](https://github.com/formbricks/formbricks) | 13,405 | other (AGPL core per guides) | Active, pushed 2026-12-17 | "Open Source Qualtrics Alternative"; product-feedback focus, heavier stack |
| [heyform/heyform](https://github.com/heyform/heyform) | 9,114 | AGPL-3.0 | Active, pushed 2026-12-17 | Conversational forms; needs MongoDB + KeyDB to self-host |
| [surveyjs/survey-library](https://github.com/surveyjs/survey-library) | 4,949 | MIT | Active | A form *library*, not a hosted product — no inbox/analytics/accounts |
| [OpnForm/OpnForm](https://github.com/OpnForm/OpnForm) | 4,071 | other (AGPL core) | Active, pushed 2026-12-16 | Generous free cloud; free self-host limited to 2 users per guides |
| [LimeSurvey/LimeSurvey](https://github.com/LimeSurvey/LimeSurvey) | 3,821 | other (GPL-2.0 per guides) | Active, pushed 2026-12-17 | Research-survey veteran since 2003; PHP + DB, dated UX |
| [ohmyform/ohmyform](https://github.com/ohmyform/ohmyform) | 2,878 | AGPL-3.0 | **Archived**, last push 2024-10-31 | Former Typeform alternative; abandonment left users stranded |
| [nextcloud/forms](https://github.com/nextcloud/forms) | 384 | AGPL-3.0 | Active | Only useful inside a Nextcloud install |

Hosted incumbents (not open source): Typeform, Jotform, Google Forms, Tally, Youform.
Free-tier response caps cited above; Tally/Youform advertise unlimited free responses but keep data
on their cloud (**unverified** beyond the cited roundups).

## The gap FormHarbor fills

1. **Truly one small app:** zero dependencies, one Node.js process, one JSON data file, one Docker
   container. No database server, no Redis, no queue. Install in under a minute.
2. **MIT licensed**, so a school, club or business can use and modify it without AGPL obligations.
3. **No artificial limits:** unlimited forms, responses, users and webhooks — including the features
   SaaS paywalls (conditional logic, exports, webhooks).
4. **The whole daily workflow in one place:** builder → share/embed → spam-safe public form →
   inbox → analytics → CSV/JSON export → webhooks/API. Not a library, not a survey-research suite.
5. **A demo that actually works:** the GitHub Pages demo runs the full product in-browser with
   seeded data, so evaluators can click everything before installing.

## Deliberate non-goals (v1)

- Payment fields (needs a gateway; order-request template covers the manual flow)
- Conversational one-question-at-a-time mode (classic multi-page forms convert fine and embed better)
- Native CRM integrations (webhooks + REST API cover automation)
- Binary file uploads (file name/reference + URL fields for now; roadmap)

## Risks / honest limits

- JSON file store is right-sized for clubs/small teams (thousands of responses), not for
  high-traffic public forms; a SQLite/Postgres adapter is the planned escape hatch.
- Self-hosting means the operator owns backups, HTTPS and updates — mitigated with one-file
  backup/restore and Docker, documented in SELF-HOSTING.md.
- The category is competitive; FormHarbor wins on simplicity and license, not feature count
  against Formbricks/LimeSurvey.
