# Self-hosting FormHarbor

FormHarbor needs one thing: a place to run Node.js 20+ (or Docker) with a persistent disk for one
JSON file. A $5 VPS, a home server, or a spare laptop is plenty.

## Docker

```bash
docker run -d --name formharbor --restart unless-stopped \
  -p 4330:4330 -v formharbor:/data \
  ghcr.io/rafixbo/formharbor:latest
```

Or Compose (see `docker-compose.yml` in the repo): `docker compose up -d`.

## Bare Node

```bash
git clone https://github.com/rafixbo/formharbor.git
cd formharbor
PORT=4330 FORMHARBOR_DATA=/var/lib/formharbor/formharbor.json npm start
```

Run it under your process manager of choice (systemd, pm2). There is nothing to build and no
`npm install` step — zero dependencies.

## HTTPS (required for real use)

Put FormHarbor behind a reverse proxy that terminates TLS:

**Caddy** (automatic certificates):

```
forms.example.com {
    reverse_proxy localhost:4330
}
```

**nginx**:

```nginx
server {
    listen 443 ssl;
    server_name forms.example.com;
    # ssl_certificate ...;
    location / {
        proxy_pass http://127.0.0.1:4330;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

Cloudflare Tunnel also works well for home servers without a public IP.

## First run

1. Open the site, **Get started**, register — the first account is the owner.
2. (Optional) explore with demo data instead: start once with `FORMHARBOR_SEED=1`, sign in as
   `demo@formharbor.local` / `demo1234`, and change/remove that account before going public.
3. Create a form, publish, share the link.

## Backups

The entire workspace is `FORMHARBOR_DATA` (default `./data/formharbor.json`, `/data/formharbor.json`
in Docker). Back it up any way you like:

```bash
node src/cli.js backup /backups/formharbor-$(date +%F).json
# or simply copy the data file / snapshot the Docker volume
```

Restore via **Settings → Restore from file** or `node src/cli.js restore <file>`.

## Updating

- Docker: `docker pull ghcr.io/rafixbo/formharbor:latest` and recreate the container (data volume persists).
- Node: `git pull` and restart. Take a backup first; the data format is versioned (`version: 1`).

## Hardening checklist

- [ ] HTTPS via reverse proxy; don't expose port 4330 directly to the internet.
- [ ] Strong owner password; give teammates editor/viewer roles, not owner.
- [ ] Scheduled backups of the data file, tested with a restore.
- [ ] Remove the demo account if you seeded one.
- [ ] Keep the host patched; FormHarbor itself has no dependencies to patch.
