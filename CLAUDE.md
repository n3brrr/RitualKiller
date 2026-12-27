# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

pnpm 12 is the only supported package manager (Node 22+). CI runs `format:check → typecheck → lint → test → test:db → test:functions → test:e2e → build` (`pnpm verify` runs the same locally). It also builds and health-checks the Docker image and reviews new dependencies on pull requests; CodeQL runs in its own workflow. Actions are pinned to commit SHAs (Dependabot updates them).

```bash
pnpm dev                 # Vite dev server on localhost:3000
pnpm build               # production build
pnpm analyze             # bundle report in reports/ (never inside dist)
pnpm typecheck           # tsc --noEmit
pnpm lint                # eslint . (includes jsx-a11y and react-refresh rules)
pnpm format:check        # prettier --check .
pnpm test                # vitest run (jsdom, globals, setup in src/test/setup.ts; only src/**)
pnpm test:db             # migrations + RLS + RPC tests on PGlite (supabase/tests, no Docker)
pnpm vitest run src/utils/test/dates.test.ts        # single test file
pnpm vitest run -t "name of test"                   # single test by name
pnpm test:functions      # Edge Function logic (supabase/functions/_shared/*.test.ts, no Deno needed)
pnpm test:e2e            # Playwright (desktop + mobile) against the production build with a fake Supabase (e2e/)
pnpm verify              # format:check + typecheck + lint + test + test:db + test:functions + test:e2e + build
```

Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (optional: `VITE_AI_ENABLED`, default `false`, and `VITE_DEMO_EMAIL` / `VITE_DEMO_PASSWORD`; follow "Cuenta de prueba" in `supabase/README.md` before setting them). Without them the app renders but authenticated features fail (`isSupabaseConfigured` in `src/lib/supabase.ts`).

## Architecture

Client-only React 19 + TypeScript SPA (Vite, Tailwind 4 with the theme in `src/styles/main.css`, React Router 7, TanStack Query). There is no custom backend: Supabase provides auth, Postgres, authorization and Edge Functions. The `@` alias maps to `src/`.

**Layering (follow it when adding a feature):**
`features/<domain>/pages/*Page.tsx` (lazy-loaded with `lazyWithRetry` in `src/App.tsx`) → `hooks/use*.ts` (TanStack Query wrappers; mutations invalidate related keys such as `rituals`, `profile`, `goals`, `achievements`, `stats`, `notifications`, keyed by `userId`) → `services/*Service.ts` (the only place that talks to `supabase`, maps DB rows to `src/types`) → Supabase. Shared UI lives in `components/` (`ui/` primitives such as `Button`, `IconButton`, `Input`, `Card`, `Alert`, `PageHeader`, `Modal`, `ConfirmDialog`, `FormField`, `ProgressBar`, `Avatar`, `ToastProvider`), pure helpers in `utils/` and static content in `data/` (achievement metrics, shop icons, difficulty colors, library keys).

**Routing/auth:** `App.tsx` defines `createBrowserRouter` with a `RootLayout` that sets `document.title` from `PAGE_TITLES` (add new routes there). `/app/*` is wrapped by `ProtectedRoute`; `/app/admin` additionally by `AdminRoute`. Session state: `features/auth/AuthProvider` + `useAuth` (in `features/auth/useAuth.ts`), which also exposes `passwordRecovery`.

**Database logic lives in SQL** (`supabase/migrations/`, applied in timestamp order; add a new migration file, never edit applied ones). The client cannot write `inventory`, `active_buffs`, `ritual_logs`, `user_achievements` or `notifications`: those are written by `SECURITY DEFINER` functions (`complete_ritual`, `undo_ritual`, `purchase_item`, `consume_item`, `save_goal`, `import_backup`, `admin_*`, `ensure_ritual_reminder`). Rewards, the today/yesterday completion window (user time zone in `user_settings.timezone`), streaks (`rituals_with_streak`), achievements (`evaluate_achievements` triggers), stats (`my_stats`) and goal progress (`goals_with_progress`) are computed server-side. Triggers that distinguish API writes use `is_api_role()` and must be `SECURITY INVOKER`. Other users are read through `public_profiles` / `get_public_profile`. Functions are not executable by `anon` by default: grant new RPCs to `authenticated` explicitly. Every security/gameplay change needs a test in `supabase/tests/`.

**Errors:** show errors with `errorMessage(error, t)` from `src/lib/errors.ts` (maps SQL exceptions, Postgres and Auth codes to translation keys; throw `AppError(key)` from our code). Quick actions report through `useToast()`. Client errors go to `error_logs` via `src/lib/observability.ts` (throttled); the server caps them per user and notifies admins about new ones (`error_alerts`).

**i18n:** dictionaries in `src/i18n/es.ts` (source of `TranslationKey`) and `src/i18n/en.ts` (`Record<TranslationKey, string>`, so every key must exist in both). Use `t(key, params)` with `{placeholders}` and `tn(key, count)` for plurals (`<key>.one` / `<key>.other`); never concatenate translated fragments. Notifications from the server carry `type` + `data` and are translated by `utils/notificationText.ts`. The provider lives in `src/i18n/I18nProvider.tsx`.

**AI:** disabled by default. `src/services/ai/` defines the `AiProvider` interface; real model calls must go through the authenticated `supabase/functions/ai-assist` Edge Function (Gemini free-tier models with a fallback chain; quota via `ai_reserve`/`ai_complete`, executable only by `service_role`; kill switch and limits in `ai_config`/`ai_feature_limits`). Never call a model or put provider keys in the browser.

**Deployment:** Vercel (`vercel.json`) or Docker (`Dockerfile` + `docker/nginx.conf` + `docker/security-headers.conf`, unprivileged nginx on :8080 with CSP/HSTS and no-cache `index.html`). Edge Functions: `delete-account` (required) and `ai-assist`. See `supabase/README.md` for Auth dashboard settings.

## Documents

- `docs/PRODUCT.md`: before adding or changing what the product does, or naming something in the interface.
- `docs/SECURITY.md`: before touching login, permissions, personal data, the database or the AI.
- `docs/DESIGN.md`: before creating or changing a screen.
- `REVIEW.md`: before reviewing a change or opening a PR.
- `.claude/skills/verify/SKILL.md`: before opening a PR that changes something the user can notice.

## Conventions

- Tests live next to code (`*.test.ts`) or in `test/` subfolders; DB tests live in `supabase/tests/`.
- Branch from `dev` and open the PR to `dev`. `master` is the deployed branch and only receives PRs from `dev`, except Dependabot security updates; the operator merges.
- Commit style is conventional commits with scope (e.g. `feat(ui): ...`, `fix(a11y): ...`).
- Files use LF line endings (`.gitattributes`); run `pnpm format` before committing.
- `features.md` is the backlog of proposed improvements and features, with their status.
- `docs/superpowers/` contains design specs/plans.
