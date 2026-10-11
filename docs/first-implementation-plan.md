# First Implementation Task: Mobile Application Foundation

**Status:** Proposed — implementation has not started.

## Selected task and rationale

Initialize the Green Leaf mobile application with Expo, React Native, TypeScript,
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

- [Agent instructions](../AGENTS.md): development workflow and verification rules.
- [Architecture](architecture.md): technology stack, presentation/service boundaries,
  and verification strategy.
- [API specification](api.md): future typed service interfaces and backend integration.
- [Data model](data-model.md): authoritative schema and storage definitions for later
  database work.
- [Security](security.md): permissions, privacy, and credential-handling requirements.

## Scope

Deliver an application that launches on a phone and displays a placeholder Green
Leaf home screen, with initial navigation, local quality checks, and team setup
instructions.

Authentication, Supabase integration, database implementation, generated database
types, role-specific screens, GitHub Actions, and branch protection are follow-up
tasks. This task satisfies part of the global infrastructure acceptance criteria,
not the entire infrastructure milestone.

## Proposed implementation steps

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
| The application launches on a phone and displays the Green Leaf placeholder home screen | Manual device launch |
| Expo Router loads the initial home route without navigation errors | Launch and reload the application |
| The application structure follows the documented presentation/service boundary | Code review |
| Type checking, linting, and the home-screen test pass | Run documented local commands |
| Existing documentation is preserved and secrets/generated files are excluded | Review the Git diff and tracked files |