# First Implementation Task: Mobile Application Foundation (Completed)

> **✅ COMPLETED.** This task is finished. This document is kept as a historical record and is no longer being worked on. The work is on the `initial_setup` branch. Sign-up and sign-in continue in [auth-implementation-plan.md](auth-implementation-plan.md).
>
> Two verification items were still open at completion and are tracked separately: launching the app on a phone with Expo Go, and a clean-checkout setup by a teammate (see step 7 in [Implementation notes](#implementation-notes)).

**Status:** Completed.

## Selected task and rationale

Initialize the Wundergrow mobile application with Expo, React Native, TypeScript,
and basic Expo Router navigation. This task comes from the Frontend portion of the
team's Global Setup & Infrastructure plan and includes the local quality tooling
needed to verify the initial application.

It provides a runnable foundation for later registration, profile, and other
feature tasks tracked in Jira. The team must confirm that this is its intended
first development task.

## Repository investigation and specifications

At the time of planning, the repository contains `AGENTS.md`, design documents,
and ERD files. It has no application code, dependency configuration, or test tooling.

The plan follows these sources:

- [Agent instructions](../../AGENTS.md): development workflow and verification rules.
- [Architecture](../architecture.md): technology stack, presentation/service boundaries,
  and verification strategy.
- [API specification](../api.md): future typed service interfaces and backend integration.
- [Data model](../data-model.md): authoritative schema and storage definitions for later
  database work.
- [Security](../security.md): permissions, privacy, and credential-handling requirements.

## Scope

Deliver an application that launches on a phone and displays a placeholder Green
Leaf home screen, with initial navigation, local quality checks, and team setup
instructions.

Authentication, Supabase integration, database implementation, generated database
types, role-specific screens, GitHub Actions, and branch protection are follow-up
tasks. This task satisfies part of the global infrastructure acceptance criteria,
not the entire infrastructure milestone.

## Implementation steps

1. **Initialize the application.** Set up Expo, React Native, and TypeScript in the
   existing repository while preserving `AGENTS.md` and `docs/`. Verify compatible
   package versions at implementation time and commit the dependency lockfile.
2. **Establish initial routing.** Add an Expo Router root layout and a placeholder
   home route. Defer role-specific navigation until user roles, user stories, and
   the prototype have been reviewed.
3. **Establish application boundaries.** Define locations for routes, reusable
   components, and typed application services. Keep backend operations behind
   services when they are introduced; avoid speculative business logic.
4. **Add development configuration.** Configure TypeScript and ESLint, and add
   ignore rules for dependencies, generated files, and local environment files.
5. **Add basic verification.** Configure Jest and a component test confirming that
   the home screen renders its expected content. Run TypeScript separately for
   type checking; Jest does not replace that check.
6. **Document onboarding.** Add a root README with prerequisites, dependency
   installation, phone launch instructions, and the actual local check commands.
7. **Verify reproducibility.** Follow the README from a clean checkout, run the
   checks, and record the device or simulator used. Phone launch is required for
   the phone-specific acceptance criterion; report any unavailable verification.

## Acceptance criteria

| Criterion | Verification |
|---|---|
| A teammate can install dependencies using the README | Follow setup instructions from a clean checkout |
| The application launches on a phone and displays the Wundergrow placeholder home screen | Manual device launch |
| Expo Router loads the initial home route without navigation errors | Launch and reload the application |
| The application structure follows the documented presentation/service boundary | Code review |
| Type checking, linting, and the home-screen test pass | Run documented local commands |
| Existing documentation is preserved and secrets/generated files are excluded | Review the Git diff and tracked files |

## Implementation notes

| Step | Result |
|---|---|
| 1. Initialize the application | Expo SDK 57, React Native, and TypeScript (strict) at the repository root; lockfile committed. |
| 2. Initial routing | Expo Router root layout (`src/app/_layout.tsx`, a stack) and a placeholder home route (`src/app/index.tsx`). Template demo screens, components, and images removed. |
| 3. Application boundaries | Routes in `src/app/`, components in `src/components/`, typed services in `src/services/` (rules in [its README](../../src/services/README.md)), and the single Supabase client in `src/lib/supabase.ts`. No services implemented yet. |
| 4. Development configuration | TypeScript, ESLint (`eslint-config-expo`), and ignore rules for dependencies, generated files, and local environment files. |
| 5. Basic verification | Jest (`jest-expo`) with a React Native Testing Library test confirming the home screen renders (`src/__tests__/home-screen.test.tsx`). Type checking runs separately via `npm run typecheck`. |
| 6. Onboarding documentation | Root [README](../../README.md) and [development environment setup](../dev-env-setup.md). |
| 7. Reproducibility | **Open at completion, tracked separately.** Phone launch and a clean-checkout setup by a teammate had not been verified. |

**Added beyond the original scope:** the Supabase client and local Supabase configuration, a pgTAP database smoke test, and a GitHub Actions workflow running type checking, linting, app tests, and database tests on every pull request. These were listed as follow-up tasks but were needed to set up the development environment. Branch protection remains a follow-up.

**Notes:**
- Jest maps CSS imports to `jest/style-stub.js`, since the theme imports a CSS file for web fonts.
- The template's web color-scheme hook was rewritten with `useSyncExternalStore` to satisfy the React hooks lint rules.
