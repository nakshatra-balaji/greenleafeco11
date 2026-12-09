# Wundergrow

A mobile app for a regenerative-agriculture pilot program. Farms submit evidence of regenerative practices and earn verified badges; community members discover farms, verify badges, volunteer, and earn nonfinancial tokens.

Built with Expo (React Native, TypeScript, Expo Router) and Supabase (Postgres, Auth, Storage, Edge Functions).

> **Status:** early development. The app currently shows a placeholder home screen.

## Quick start

Full first-time instructions, including installing Node, Docker, and Expo Go, are in **[docs/dev-env-setup.md](docs/dev-env-setup.md)**. Once those prerequisites are installed:

```
npm install
npx supabase start
```

Copy `.env.example` to `.env.local` and fill in your computer's local IP address and the publishable key printed by `npx supabase status`. Then:

```
npx expo start
```

- **Phone:** scan the QR code with the Camera app (iPhone) or Expo Go (Android). Your phone and computer must be on the same Wi-Fi network.
- **Browser:** press `w`.

## Checks

| Command | What it does |
|---|---|
| `npm run typecheck` | Type-checks the project with TypeScript |
| `npm run lint` | Lints with ESLint (Expo's config) |
| `npm test` | Runs app tests (Jest) |
| `npm run test:db` | Runs database tests (pgTAP); needs Supabase running |
| `npm run verify` | Runs all of the above; do this before opening a pull request |

CI runs the same checks on every pull request (`.github/workflows/ci.yml`).

## Project structure

| Path | Contents |
|---|---|
| `src/app/` | Screens and routes (Expo Router) |
| `src/components/` | Reusable UI components |
| `src/services/` | Typed application services: the only code that talks to Supabase ([rules](src/services/README.md)) |
| `src/lib/supabase.ts` | The single Supabase client, used only by services |
| `src/__tests__/` | App tests |
| `supabase/` | Local Supabase config, migrations, seed data, and database tests |
| `docs/` | Specifications and team documentation |

## Documentation

- [Development environment setup](docs/dev-env-setup.md)
- [Codebase guide](docs/codebase-guide.md): where things are, running the app, and what the tests check
- [Architecture](docs/architecture.md)
- [Data model](docs/data-model.md)
- [API specification](docs/api.md)
- [Security](docs/security.md)
- [Agent instructions](AGENTS.md)
