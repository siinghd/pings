# pings

A small uptime monitor — register HTTP endpoints, get them polled on a schedule, see status history in a dashboard.

## What it does

- Add/edit/delete monitored URLs through a simple web UI
- Background worker polls each target and records response status + latency to SQLite
- Cookie-session auth (`src/auth.ts`) so the dashboard isn't public
- JSON API under `/api/*` for monitors, checks, and stats

## Stack

Bun + Hono + SQLite. Plain HTML/CSS/JS frontend served from `public/`.

## Run it

```bash
bun install
bun run dev    # watch mode
bun run start  # production
```

## Notes

- Listens on port `3075` (hardcoded in `src/index.ts`).
- SQLite database file `pings.db` is created in the project root; gitignored.
- Static files are served from an absolute path (`/home/deploy/pings/public/`) in `src/index.ts` — change this if running outside the deploy host.
- `nginx.conf` in the repo is the deployed reverse-proxy config, kept for reference.
