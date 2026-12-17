# Security policy

## Reporting a vulnerability

Please report security issues privately via GitHub Security Advisories on this repository
(**Security → Report a vulnerability**) rather than opening a public issue. Include reproduction
steps and the affected version. You should get a response within a few days.

## Scope notes

FormHarbor is designed to be self-hosted behind HTTPS. The operator is responsible for TLS,
host patching and backups (see docs/SELF-HOSTING.md). Within the app:

- Passwords are scrypt-hashed; session and API tokens are stored only as SHA-256 hashes.
- Role checks (viewer/editor/owner) are enforced server-side on every route.
- Public submission endpoints have rate limiting and spam scoring; request bodies are capped.
- Webhook/redirect URLs are restricted to http(s).

## Supported versions

The latest release receives security fixes. There are no long-term support branches yet.
