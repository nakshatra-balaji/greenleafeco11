# First Implementation Task: Mobile Application Foundation and Authentication

**Status:** Proposed — awaiting team review; implementation has not started.

## Selected task and rationale

Initialize the Green Leaf mobile application with Expo, React Native, TypeScript,
and Expo Router navigation, connected to Supabase for email/password authentication.
This task draws from the Frontend and Backend portions of the team's Global Setup
& Infrastructure plan and includes local quality tooling to verify the application.

The outcome is a working flow in which a provisioned development user can sign in,
reach a protected home screen, retain a valid session across restarts, and sign out.
It provides a foundation for later registration, profile, and other feature tasks
tracked in Jira. The team must confirm that this is its intended first task.

## Repository investigation and specifications

At the time of planning, the repository contains `AGENTS.md`, design documents,
and ERD files. It has no application code, dependency configuration, or test tooling.

The plan follows these sources:

- [Agent instructions](../AGENTS.md): development workflow and verification rules.
- [Architecture](architecture.md): technology stack, presentation/service boundaries,
  and verification strategy.
- [API specification](api.md): authentication contracts, typed services, and backend integration.
- [Data model](data-model.md): authoritative profile schema and storage definitions.
- [Security](security.md): permissions, privacy, and credential-handling requirements.

## Scope

Deliver a mobile application with email/password sign-in, sign-out, session
persistence, a protected placeholder home screen, and a development Supabase
connection. Include loading states, validation, safe error messages, local quality
checks, and team setup instructions.

Use provisioned development accounts with matching profiles to test authentication.
Include the minimal profile migration, ownership-based read policy, and generated
database types needed to verify protected backend access. Supabase manages
`auth.users`; application migrations must not create or modify that table.

Public registration, consent collection, farm onboarding, role-specific screens,
password recovery, the remaining domain schema, GitHub Actions, and branch
protection are follow-up tasks. This task addresses part of the global infrastructure
acceptance criteria, not the entire infrastructure milestone.

## Proposed implementation steps

1. **Initialize the application.** Set up Expo, React Native, and TypeScript in the
   existing repository while preserving `AGENTS.md` and `docs/`. Verify compatible
   package versions at implementation time and commit the dependency lockfile.
2. **Configure development Supabase.** Set up an isolated development environment
   and a shared client using the project URL and public client key. Document
   environment variables with placeholders and exclude local environment files
   from Git. Elevated credentials must never enter the mobile application.
3. **Prepare minimal protected data.** Resolve the profile-role definition with
   the team before generating migrations. Add the documented profile structure,
   RLS allowing users to read only their own profile, and required audit support.
   Deny client role changes. Generate matching TypeScript database types and
   document repeatable provisioning of development users and matching profiles.
4. **Implement typed authentication services.** Wrap Supabase sign-in, sign-out,
   session restoration, refresh handling, and profile loading in services. Map
   failures to safe application errors and keep backend calls out of screens.
5. **Build the authentication flow.** Add a sign-in screen, session-loading state,
   protected placeholder home screen, and sign-out action. Validate required
   inputs, prevent duplicate submissions, and handle invalid credentials and
   network failures. Restore valid sessions on restart and return to sign-in when
   refresh fails. Route guards support navigation; backend RLS enforces data access.
6. **Configure and run quality checks.** Set up TypeScript, ESLint, and Jest. Test
   sign-in success/failure, session restoration, sign-out, and protected navigation.
   Verify migrations and RLS against the development/test database, including
   anonymous access and attempts to read another user's profile. Run TypeScript
   separately for type checking; Jest does not replace that check.
7. **Document and verify onboarding.** Add a root README covering prerequisites,
   dependency installation, Supabase setup, development-account provisioning,
   phone launch, and local check commands. Follow it from a clean checkout and
   record phone verification of sign-in, restart, and sign-out. Report any checks
   that could not run.

## Acceptance criteria

| Criterion | Verification |
|---|---|
| A teammate can configure Supabase, install dependencies, and run the app using the README | Follow setup instructions from a clean checkout |
| A provisioned user can sign in on a phone and reach the protected Green Leaf home screen | Manual device flow and authentication tests |
| Invalid credentials and missing inputs produce clear errors without granting access | Validation and service/component tests |
| Restarting the app restores a valid session; failed refresh returns the user to sign-in | Device restart and session tests |
| Signing out removes the local session and prevents access to the protected screen | Sign-out and navigation tests |
| Anonymous requests cannot read profiles, and users cannot read another user's profile or change their role | Direct backend authorization tests |
| Minimal migrations apply cleanly and generated database types match the schema | Isolated database migration and type checks |
| The application structure follows the documented presentation/service boundary | Code review |
| Type checking, linting, and relevant authentication tests pass | Run documented local commands |
| Existing documentation is preserved and secrets/generated files are excluded | Review the Git diff and tracked files |

Generated database types are intentionally committed; ignored generated files
include build output and local caches. These criteria are proposed, not completed
verification results.

## Team review and dependencies

- Confirm the expanded task scope, package manager, development Supabase setup,
  and phone platform used for verification.
- Reconcile the separate reviewer role across the specifications before creating
  the profile-role enum. A generic authenticated home screen does not require
  role-specific navigation.
- Use provisioned development accounts for this task. Resolve administrator
  onboarding and review registration stories before implementing public signup.
- Resolve evidence-state differences before the later evidence workflow tasks.

## Planning boundary

This is a proposal for team review. Stop before implementing the plan, as required
by the assignment; no application scaffolding or infrastructure setup is authorized
by this document alone.
