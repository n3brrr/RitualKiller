<div align="center">

<img src="public/favicon.svg" alt="RitualKiller" width="72" height="72" />

# RitualKiller

**Discipline is not promised. It is ritualized.**

A mobile-first web app that turns habits into measurable rituals: streaks, essence, ranks, goals, achievements and a community that keeps you consistent.

[![CI](https://github.com/n3brrr/RitualKiller/actions/workflows/ci.yml/badge.svg)](https://github.com/n3brrr/RitualKiller/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e)](LICENSE)
![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ECF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38B2AC?logo=tailwindcss&logoColor=white)

[Demo](https://ritualkiller.vercel.app/) · [Report a problem](https://github.com/n3brrr/RitualKiller/issues) · [Backlog](features.md) · [Versión en español](README.es.md)

</div>

---

## Table of contents

- [Description](#description)
- [Features](#features)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Supabase setup](#supabase-setup)
- [Scripts](#scripts)
- [Quality and tests](#quality-and-tests)
- [Deployment](#deployment)
- [Security](#security)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Authors](#authors)
- [License](#license)

## Description

RitualKiller is a React and TypeScript single-page app backed by Supabase (authentication, Postgres, row-level authorization and Edge Functions). It has no custom server: every sensitive rule (rewards, streaks, achievements, item effects, moderation) lives in SQL functions on the server, so the client never decides a value that affects the game economy.

The interface is available in **Spanish and English**, adapts to mobile and desktop, and aims for WCAG 2.1 AA accessibility. The project documents linked below are in Spanish.

## Features

| Area                    | What it offers                                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rituals**             | Daily or weekly rituals, created by hand or from a template library, with editing and archiving that keep the history.                                                  |
| **Streaks and essence** | Streaks computed from the history in the user's time zone (today or yesterday), consistency bonuses, accumulated essence and ranks.                                     |
| **Goals**               | Targets linked to rituals, with progress counted automatically between their creation and the target date.                                                              |
| **Achievements**        | Evaluated and granted by the server, with in-app notifications.                                                                                                         |
| **Market**              | Consumables (an essence elixir, a potion that protects the streak) and permanent items (a cosmetic amulet, a contract that unlocks master rituals).                     |
| **Community**           | Paginated feed (everyone / following), likes, comments, follows, public profiles and reports.                                                                           |
| **Oracle (AI)**         | Optional and consent-based: ritual suggestions, quick add in natural language, a plan for a goal and a weekly coach. It proposes; the person confirms.                  |
| **Analytics**           | Yearly heatmap, monthly calendar, productivity metrics and 7/30/90-day charts with an accessible text alternative.                                                      |
| **Data**                | JSON/CSV export of the full history, and transactional, idempotent import of backups.                                                                                   |
| **Administration**      | Global metrics, report moderation with context, audited content removal, temporary suspensions, an error log and alerts about new errors.                               |
| **Account**             | Sign-up, password recovery, password change with re-authentication and complete account deletion. Optionally, a shared demo account to try the app without registering. |

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser · React 19 SPA"]
    P[Pages<br/>features/*] --> H[Hooks<br/>TanStack Query]
    H --> S[Services<br/>services/*]
  end
  S -->|anon key + JWT| API[(Supabase API<br/>PostgREST)]
  S -->|JWT| EF[Edge Functions<br/>delete-account · ai-assist]
  API --> DB[(Postgres<br/>RLS + SQL functions)]
  EF --> DB
  EF --> AUTH[Supabase Auth]
```

- **Client layers:** `features/<domain>/pages` → `hooks/use*` (caching, invalidation and optimistic updates) → `services/*Service` (turns database rows into the types in `src/types`).
- **Server-side rules:** the tables behind the economy (`inventory`, `active_buffs`, `ritual_logs`, `user_achievements`, `notifications`) are only written by `SECURITY DEFINER` functions such as `complete_ritual`, `purchase_item`, `consume_item`, `save_goal` or `import_backup`.
- **Read views:** `rituals_with_streak`, `goals_with_progress`, `public_profiles` and `report_details` expose computed data without repeating the logic in the client.
- **i18n:** typed dictionaries (`src/i18n/es.ts` is the source of the keys) with interpolation and plurals.

## Getting started

### Requirements

- Node.js 22 or later
- [pnpm](https://pnpm.io/) 12 (the only supported package manager)
- A [Supabase](https://supabase.com/) project and, for the functions, the [Supabase CLI](https://supabase.com/docs/guides/cli)
- Docker (optional, only for the container deployment)

### Installation

```bash
git clone https://github.com/n3brrr/RitualKiller.git
cd RitualKiller
pnpm install
cp .env.example .env
```

Fill in `.env`:

| Variable                                | Required | Description                                                                                                                            |
| --------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`                     | Yes      | URL of the Supabase project.                                                                                                           |
| `VITE_SUPABASE_ANON_KEY`                | Yes      | Public (`anon`) key. RLS and the server enforce the actual authorization.                                                              |
| `VITE_AI_ENABLED`                       | No       | `true` only once `ai-assist` is deployed with its secrets.                                                                             |
| `VITE_DEMO_EMAIL`, `VITE_DEMO_PASSWORD` | No       | Shared demo account shown on `/login`. Everyone can see the password: prepare the account first, as described in `supabase/README.md`. |

Without the first two the app renders, but signing in does not work. Prepare the database (next section) and start the development server:

```bash
pnpm dev   # http://localhost:3000
```

## Supabase setup

1. **Migrations:** apply every file in `supabase/migrations/` in order (`supabase db push` or the SQL Editor).
2. **Edge Functions:**
   ```bash
   supabase functions deploy delete-account        # required to delete accounts
   supabase functions deploy ai-assist             # optional (AI with Gemini, see supabase/README.md)
   ```
3. **Auth (Supabase dashboard):** minimum password length 8, _Leaked password protection_ and _Secure password change_ enabled, and `https://<domain>/auth/callback` and `https://<domain>/reset-password` in the allowed redirect URLs.
4. **First administrator:**
   ```sql
   update public.profiles set is_admin = true where username = 'your_username';
   ```

[`supabase/README.md`](supabase/README.md) describes each migration and function.

## Scripts

| Command               | Description                                                                             |
| --------------------- | --------------------------------------------------------------------------------------- |
| `pnpm dev`            | Vite development server on `localhost:3000`.                                            |
| `pnpm build`          | Production build in `dist/`.                                                            |
| `pnpm preview`        | Serves the build locally.                                                               |
| `pnpm typecheck`      | Type checking with `tsc --noEmit`.                                                      |
| `pnpm lint`           | ESLint, including the `jsx-a11y` accessibility rules and the React rules.               |
| `pnpm format`         | Formats the repository with Prettier (`format:check` only checks it).                   |
| `pnpm test`           | Client tests with Vitest and Testing Library.                                           |
| `pnpm test:db`        | Migration, RLS and SQL function tests on in-memory Postgres (PGlite).                   |
| `pnpm test:functions` | Edge Function logic (Vitest, no Deno needed).                                           |
| `pnpm test:e2e`       | Playwright end-to-end tests (desktop and mobile) against the build and a fake Supabase. |
| `pnpm analyze`        | Writes the bundle report to `reports/` (never published).                               |
| `pnpm verify`         | Runs every check and the build, like continuous integration.                            |

## Quality and tests

- **Continuous integration** (GitHub Actions): formatting, types, lint, client, database, Edge Function and end-to-end tests, and the build, on every pull request and on every push to `dev` and `master`.
- **Database tests without Docker:** `pnpm test:db` applies every migration to [PGlite](https://pglite.dev/) with a minimal Supabase stub and runs the tests as the `anon` and `authenticated` roles. They reproduce known attacks (forged inventory or buffs, self-granted achievements, arbitrary dates, fake system posts) and check that they are rejected.
- **Client tests:** date and analytics utilities, validation, export/import, error mapping, dictionary consistency and services.
- **Accessibility:** labels on every form, AA contrast, live regions for notices, tables as an alternative to the charts and 44 px touch targets.

## Deployment

### Vercel

`vercel.json` sets the SPA fallback, the security headers (CSP, HSTS, Permissions-Policy) and caching: `index.html` is always revalidated and `/assets/*` is immutable for a year. Define `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the project.

### Docker

```bash
docker compose up --build   # http://localhost:8080
```

The image builds the app with Node 22 and serves it with **unprivileged nginx** (port 8080), a read-only file system, a `HEALTHCHECK` on `/healthz` and the same security headers as Vercel.

> If Supabase uses a custom domain, add it to `connect-src` in both `docker/security-headers.conf` and `vercel.json`.

## Security

RLS and server functions enforce authorization, not the screens: rewards, dates, streaks and achievements are computed in Postgres, and the browser holds no private keys. [`docs/SECURITY.md`](docs/SECURITY.md) explains what is protected, how, and which risks are accepted.

Found a vulnerability? Follow [`SECURITY.md`](SECURITY.md) instead of opening a public issue.

## Project structure

```text
RitualKiller/
├── src/
│   ├── components/        # Shared UI (ui/, layout/, rituals, social, analytics…)
│   ├── features/          # Pages by domain (auth, rituals, goals, social, admin…)
│   ├── hooks/             # Data hooks (TanStack Query) and UI hooks
│   ├── services/          # Supabase access and the AI client
│   ├── lib/               # Supabase client, errors, observability, loading helpers
│   ├── i18n/              # ES/EN dictionaries, provider and helpers
│   ├── data/              # Static content (achievements, library, icons, difficulty)
│   ├── utils/             # Dates, analytics, validation, export/import
│   └── types/             # Shared types
├── supabase/
│   ├── migrations/        # Schema, RLS and SQL functions (in date order)
│   ├── functions/         # Edge Functions (Deno)
│   └── tests/             # Database tests with PGlite
├── e2e/                   # Playwright tests and the fake Supabase
├── docker/                # nginx and security headers
├── docs/                  # Product, design and security documents
└── .github/workflows/     # Continuous integration
```

## Documentation

All of it is in Spanish.

- [`docs/PRODUCT.md`](docs/PRODUCT.md): what the product does, its rules and its vocabulary.
- [`docs/DESIGN.md`](docs/DESIGN.md): how screens look and behave.
- [`docs/SECURITY.md`](docs/SECURITY.md): threats, defenses and accepted risks.
- [`docs/guia-seguridad-web.md`](docs/guia-seguridad-web.md): web security concepts explained with this project's code.
- [`docs/incidentes/`](docs/incidentes/): reports of failure drills.
- [`supabase/README.md`](supabase/README.md): migrations, Edge Functions, Auth settings and the demo account.
- [`features.md`](features.md): proposed improvements and their status.

## Contributing

1. Branch from `dev` (`feat/...`, `fix/...`) and open the pull request against `dev`.
2. Follow the layers: logic that affects data or security goes in a **new migration** with its test in `supabase/tests/`.
3. Every visible text goes through i18n (`t` / `tn`) in both languages.
4. Use [Conventional Commits](https://www.conventionalcommits.org/) with a scope, for example `fix(social): ...`.
5. Run `pnpm verify` before opening the pull request.

## Authors

Final degree project (TFG) by:

- **Rubén Torres**: [@n3brrr](https://github.com/n3brrr)
- **Jesús Domínguez**: [@JesusDI04](https://github.com/JesusDI04)

## License

[MIT](LICENSE).
