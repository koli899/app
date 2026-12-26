# BrainRot

Rapid fire quiz game built with TanStack Start (React + TanStack Router + server), PostgreSQL and Drizzle ORM.

## Stack

- **Frontend:** React 19, TanStack Start / TanStack Router, Framer Motion, Tailwind CSS v4
- **Server:** TanStack Start server routes (`src/routes/api/*`)
- **Database:** PostgreSQL (database name: `app`) via Drizzle ORM + `pg`

## Database (local PostgreSQL 17)

PostgreSQL binaries and data live in `C:\Users\Tushar\AppData\Local\pgsql` (outside this repo).
It is not installed as a Windows service, so start it after a reboot:

```bat
C:\Users\Tushar\AppData\Local\pgsql\start-pg.cmd
C:\Users\Tushar\AppData\Local\pgsql\stop-pg.cmd
```

- Host: `localhost` · Port: `5432` · User: `postgres` · Password: `postgres`
- Database: `app` (currently empty — no tables yet)

Connection string is in `.env` (git-ignored):

```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with SSR + API routes at http://localhost:3000 |
| `npm run build` | Production build (`dist/client`, `dist/server`) |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript check |
| `npm run db:generate` | Generate SQL migrations from `src/server/db/schema` |
| `npm run db:migrate` | Apply generated migrations |
| `npm run db:push` | Push schema straight to the database (dev) |
| `npm run db:studio` | Open Drizzle Studio |
| `npm run cron:candles` | Run one candle refill pass (for an external scheduler) |

## Project structure (MVC)

```
src/
├── routes/                    # TanStack file routes (pages + API entry points)
│   ├── __root.tsx             # HTML document, head, root shell
│   ├── index.tsx              # /
│   ├── play.tsx               # /play
│   ├── results.tsx            # /results
│   ├── leaderboard.tsx        # /leaderboard
│   ├── profile.tsx            # /profile
│   ├── $.tsx                  # catch-all (redirects home via the app shell)
│   └── api/health.ts          # GET /api/health -> server/routes
├── router.tsx                 # Router config
├── App.tsx                    # Auth gate, page transitions, bottom nav
├── pages/ components/ ...     # Existing UI (unchanged)
└── server/
    ├── db/
    │   ├── index.ts           # Pool + Drizzle instance + pingDatabase()
    │   └── schema/index.ts    # Drizzle tables/relations (empty for now)
    ├── models/index.ts        # Model layer: DB queries only
    ├── controllers/           # Controller layer: request/response + business logic
    │   └── health.controller.ts
    └── routes/                # Route layer: maps HTTP methods to controllers
        └── health.routes.ts
```

Request flow: `src/routes/api/*` (TanStack server route) → `src/server/routes/*` → `src/server/controllers/*` → `src/server/models/*` → `src/server/db/*`.

Health check: `GET /api/health` → `{"status":"ok","database":"connected"}` (503 if PostgreSQL is down).

## Candles (energy)

- Every player has **3 candles**. Starting a game (`POST /api/stats/start`) burns one candle; each missing candle recharges after **15 minutes**, one at a time.
- `GET /api/candles` returns `{candles, max, refillSeconds, nextRefillAt, secondsToNext}`. Starting with 0 candles returns `409` with `code: "NO_CANDLES"`, the candle state and a `Retry-After` header.
- Reloading/retrying an unfinished match within 5 minutes resumes the same game and does not burn a second candle.
- Refill is computed lazily on every read/start (so a late cron never blocks a player), and the in-process cron (`src/server/jobs/candleRefill.job.ts`) bulk-refills due rows every 60s in one idempotent SQL statement. `npm run cron:candles` runs the same pass once for hosts with an external scheduler; `CANDLE_CRON_INTERVAL_MS` overrides the interval.

## Daily challenge

- The owner schedules a **theme + exactly 7 questions** for today and each of the next seven days from the Vault's **Daily** tab (`daily_challenges`, one row per calendar day, questions stored in play order).
- Each player gets **one attempt per day** (`daily_challenge_attempts`, unique on `user_id + challenge_date`). The attempt is free — it never spends a candle.
- Player API: `GET /api/daily` (today's theme, the caller's attempt and the day's board), `POST /api/daily/start` (open or resume today's single attempt), `POST /api/daily/answer` (one answer; correctness and points are computed server-side), `POST /api/daily/finish` (locks the attempt and returns the final rank). Answering out of order, replaying a finished day, or finishing early all return `409`.
- A day's question set is **locked once anyone has played** it; only the theme stays editable. The day's board ranks by score, then correct answers, then who finished first.
- UI: the Home card links to `/daily`; playing runs on `/daily/play` (shared gameplay screen in daily mode) and finishes on `/daily/results`.
- Admin API (owner session): `GET /daily-challenges`, `PUT /daily-challenges/:date`, `DELETE /daily-challenges/:date`, `GET /daily-challenges/:date/leaderboard`.

## Owner control room (Vault)

A separate, unlinked admin panel for the owner only. It uses its own email OTP login and signed session cookie — never the player session.

- **Page:** `/x7k2m9q4v8` (not linked from the player app and marked `noindex,nofollow`; the path is not listed in `robots.txt`).
- **API:** `/api/x7k2m9q4v8/*` (all data endpoints require the owner session cookie; `ADMIN_API_KEY` does not unlock them).
- **Owner email:** `ADMIN_EMAIL` (defaults to `tusharkoli899@gmail.com`). Other emails get the same generic response so the owner cannot be probed.
- **OTP rules:** 6 digits, hashed at rest, 10 minute expiry, single-use, 5 attempts, 30 second resend cooldown, IP + email rate limits. Session lasts 12 hours and is revoked server-side on logout (`admin_sessions`).
- **What it controls:** overview analytics, players (search/detail/delete, candle overrides, manual badge grant/revoke), questions CRUD (with inline image, explanation and hints), the daily challenge schedule, candle overview + manual refill, leaderboard removal per period, and badges CRUD.
- **Mail delivery:** set either `RESEND_API_KEY` (+ `MAIL_FROM`) or `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` (+ `MAIL_FROM`). In local development with neither configured, the code is only written to the server log (never returned to the browser); in production the request returns `503` until a provider is configured.
- **Legacy API key:** `ADMIN_API_KEY` (`x-admin-key` header or Bearer token) still works for the existing `/api/badges` and `/api/achievements` admin endpoints, including scripts and CI.

## Notes

- The UI, styling and page behaviour are unchanged; only routing moved from React Router to TanStack Router.
- Auth and stats still use `localStorage` / mock data. Hooking them to the backend comes with the schema.
- When creating a user table, add `users` to the schema (unique username + email) so sign-up uniqueness is shared across devices.
