# Handoff: Green Leaf, for a Claude Code session

Written 2026-10-25 at the move from a Claude chat session to Claude Code. Read this together with [AGENTS.md](../AGENTS.md), which defines how to work in this repository.

## Who and where

- **Russ** is one of four students building Green Leaf for a senior capstone; the client is WunderGrubs. He works on **Windows (PowerShell)**; teammates use macOS.
- **Repository:** `nakshatra-balaji/greenleafeco11` on GitHub, owned by a teammate. Russ pushes with his own credentials.
- **Branches:**
  - `main`: docs only, plus design docs.
  - `initial_setup`: the first implementation task (app foundation, testing, CI, docs). Pushed; **pull request into `main` not yet opened**.
  - `auth-signup-login` (current, branched from `initial_setup`): sign-up and sign-in work. Plan: [docs/auth-implementation-plan.md](auth-implementation-plan.md).

## Current state

- **App:** Expo SDK 57, React Native 0.86, TypeScript 6 (strict), Expo Router (`src/app/`). A placeholder Green Leaf home screen.
- **Backend:** local Supabase via the CLI (`npx supabase`), installed as a dev dependency. The client is `src/lib/supabase.ts`, configured from `.env.local`. Migrations so far: `profiles` and `consents`, and the sign-up trigger. Hosted Supabase projects don't exist yet.
- **Checks:** `npm run verify` runs type checking, ESLint, Jest, and pgTAP. CI (`.github/workflows/ci.yml`) runs the same on pull requests and pushes to `main`. CI has never actually run yet, because no pull request has been opened.
- **Docs:** specs in `docs/`. [data-model.md](data-model.md) is authoritative for the schema; [api.md](api.md) for interfaces; [security.md](security.md) and [architecture.md](architecture.md) for boundaries; [design/](design/) for UI.

## Decisions already made (recorded in the docs)

- **Four roles:** `community_member`, `farm`, `reviewer`, `admin`. Reviewers record review decisions; admins run the program.
- **Reviewers and admins join only by administrator-issued invitation** (single-use, 7-day expiry). The first admin comes from first-run setup. **How invitations are stored is not yet designed;** don't implement invitations until it is.
- **A database trigger** on `auth.users` creates the profile and consent at sign-up, from sign-up metadata, accepting only `farm` or `community_member`.
- **The farm row is created by the setup wizard's first step**, not at sign-up; `farms.setup_at` marks completion.
- Details: [api.md §3 and §6.1](api.md).

## How to run

```
npx supabase start      # Docker Desktop must be running
npx expo start          # then press w for the browser
npm run verify          # all checks; needs Supabase running
```

Full setup: [docs/dev-env-setup.md](dev-env-setup.md).

## Environment quirks worth knowing

- **Expo Go on Russ's phone hasn't worked yet.** The browser (`w`) works and is the current way to see the app. Getting the phone working is still open.
- **Russ's `.env.local` uses a phone-hotspot IP** (`172.20.10.x`), which can change. Wrong-IP symptoms: "Can't reach Supabase" or network errors.
- **PowerShell drops `--`**, so `npx expo install x -- --save-dev` puts the package in `dependencies`. Use `npm install -D x` for dev tools and `npx expo install x` for app libraries.
- **Line endings:** files are checked out with CRLF on Windows. Don't mass-reformat line endings; commit only real changes.
- **Web uses static rendering** (`app.json` → `web.output: "static"`), so code runs in Node with no `window` first. `src/lib/supabase.ts` already guards session storage for this.
- **TypeScript 6 doesn't auto-load `@types/*`**: `tsconfig.json` lists `"types": ["jest"]`. Add others there if needed.
- **Jest:** the `jest-expo` preset; CSS imports map to `jest/style-stub.js`; React Native Testing Library 14's `render` is **async** (`await render(...)`).
- **Typed routes and the React Compiler** are enabled in `app.json` (`experiments`).

## Working agreements

- **Follow [AGENTS.md](../AGENTS.md):** read the relevant specs first; if docs conflict, stop and ask Russ rather than picking one; continue with independent work meanwhile.
- **Screens never import `@/lib/supabase`;** typed services in `src/services/` do ([rules](../src/services/README.md)).
- **Schema changes only through migrations** (`npx supabase migration new <name>`). Never edit a merged migration; never change the hosted schema through the dashboard. Test with `npx supabase db reset`, then regenerate types.
- **RLS on every table.** Security tests belong in `supabase/tests/database/`.
- **Before committing,** run `npm run verify`. Commit messages are short summaries with a bullet list. Russ reviews and pushes.
- **UI:** follow [ui-spec.md](design/ui-spec.md) §7: don't invent screens, fields, or copy; use `TODO(design)` and §8's fallbacks for undesigned states. `screens.md` and the Figma file it mentions aren't in the repo; ask Russ for the prototype if layouts are needed.

## Open items outside the auth task

1. Open the `initial_setup` → `main` pull request. Expect a conflict in `docs/dev-env-setup.md`; keep `initial_setup`'s version. After merging, bring `main` into `auth-signup-login`.
2. Turn on branch protection requiring the CI `verify` check (needs repo-owner access).
3. Replace `LICENSE`, which still credits Expo; the team picks the license.
4. Get Expo Go working on a phone (acceptance criterion of the first task).
5. Have a teammate on macOS follow the setup docs from a clean clone.
6. Create the hosted Supabase dev and demo projects in a team organization.
7. Design invitation storage before the invitation task.

## Where to start

Steps 2.1 (the account tables) and 2.2 (the sign-up trigger) are done. Continue with **1.1** (decisions; ask Russ), **4.1** (shared form components, which need no backend), and the remaining database steps in order. See [docs/auth-implementation-plan.md](auth-implementation-plan.md).
