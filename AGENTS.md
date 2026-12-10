# Agent instructions for Wundergrow

These instructions apply throughout this repository. Project documents define the
solution; this file defines how to work on it.

## Read the relevant specifications first

- [Data model](docs/data-model.md): authoritative source for schema, relationships,
  constraints, enumerations, and file-storage rules.
- [Architecture](docs/architecture.md): intended technology stack, layer boundaries,
  runtime workflows, and verification strategy.
- [API specification](docs/api.md): application-facing contracts, public projections,
  transactional operations, and interface verification requirements.
- [Security](docs/security.md): authentication, authorization, privacy, and file-handling
  requirements.
- [Dependencies](docs/dependencies.md): outside services, their status, and interim
  workarounds. Update it whenever work adds, changes, or replaces a service.

The repository contains the Expo application foundation (`src/`), local Supabase
configuration (`supabase/`), and test tooling; `npm run verify` runs type checking,
linting, app tests, and database tests. The database has migrations for profiles,
consents, farms, invitations, products, criteria with their evidence fields,
evidence submissions with their answers, review decisions with the submit and
review functions, farm details and review holders for reviewers, the evidence storage buckets
with their upload, viewing, and removal checks and hourly cleanup, and badge types and badges, with
issuing on approval, revoking, and public verification, administrator criteria and badge-type management, farm listing, and user listing, revoking pending invitations, turning reviewers' access off and on, approving reviewers on badges and badge status history with expiring early, and farm time zones and volunteer
opportunities with finding, joining with an accepted terms version, withdrawing, and cancelling, the token ledger with confirming
completion and members redeeming farms' products, which farms mark handed over, administrators saving criteria and badge types and turning them on or off, the audit log with
reading it as events, farms' map points with geocoding and their public, rounded form in farm browsing, farms' addresses and contact details for members signed up there or picking up a redemption, and deleting your own account
with its audit rows blanked down to their IDs, with pgTAP tests. The `invite-user`,
`evidence-upload`, `evidence-cleanup`, `geocode-farm`, and `delete-account` Edge Functions are under `supabase/functions`, and the sign-up, sign-in, password reset,
and account deletion services and routing are under `src/services` and `src/hooks` (email wording in `supabase/templates`), along with the criteria, evidence file, admin, audit, volunteer, notification, and token services. Other parts, such as token
corrections, are not yet implemented. Inspect the actual repository before assuming that
planned components or commands exist.

## Respect development boundaries

- Follow the documented React Native, Expo, TypeScript, and Supabase architecture.
  Do not introduce a replacement stack or separate API server without agreement.
- Keep screens focused on presentation and call typed application services for
  backend operations. Enforce permissions and critical business rules on the server,
  not only through navigation guards or client validation.
- Use database constraints and transactions for workflows that must remain correct
  under concurrent requests or retries, including signups, badge awards, and token
  credits. Preserve append-only audit and token history; the exceptions are that deleting a farm
  or member deletes its ledger rows (decided 2026-11-16), and that deleting your own account
  blanks the audit rows about what it deleted down to their IDs (decided 2026-12-07).
- Follow the specified private evidence-storage workflow and deliberately limited
  public read interfaces. Never commit secrets, embed elevated credentials in the
  client, or log credentials, signed URLs, or private evidence.
- When database implementation exists, make schema changes through versioned
  migrations and regenerate affected TypeScript database types. Supabase owns
  `auth.users`; do not create or modify that table through application migrations.

## Approach nontrivial work deliberately

1. Read the affected specifications and existing implementation. Check the working
   tree and preserve unrelated user changes.
2. Outline a short plan covering the affected layers, dependencies, and verification.
   Identify unresolved requirements before implementing behavior that depends on them.
3. Make focused changes using existing conventions. Avoid unrelated refactors or
   adding dependencies without a concrete need.
4. Keep affected specifications consistent with agreed behavior; link to existing
   definitions instead of copying them into multiple documents.
5. Verify the change and report what changed, which checks ran, their results, and
   any remaining limitations. Do not describe planned functionality as implemented.

## Test and verify according to the change

- For documentation changes, check relative links, terminology, and consistency with
  related specifications. Application tests are unnecessary for prose-only changes.
- Once tooling exists, discover commands from repository configuration and run the
  relevant formatting, lint, type, and test checks. Do not invent commands or claim
  checks passed when they could not run.
- Use the architecture's verification strategy and the API's interface verification
  section to select tests for the affected layer. Cover behavior and failure cases,
  rather than simply mirroring implementation details.
- For database or authorization changes, verify migrations on an isolated test
  database, constraints, role/ownership restrictions, and public-data exposure.
  For transactional workflows, check retries and concurrency, including capacity
  enforcement and duplicate-credit prevention.
- For upload changes, verify permitted file types and limits, ownership checks,
  private access, and cleanup on failure. For complete workflows, verify the relevant
  evidence-to-badge or volunteering-to-token path.
- Never use production data or services for destructive tests. If required tooling
  or configuration is missing, state what could not be verified and why.

## Handle unclear or conflicting requirements

- Do not silently resolve contradictions by choosing whichever document is easiest
  to implement. Identify the conflicting sections and ask the project owner for a
  decision when behavior, permissions, schema, or public contracts would change.
- Resolved: Wundergrow has four roles (`community_member`, `farm`, `reviewer`, `admin`),
  and reviewers and administrators join only through administrator-issued invitations
  (see [API specification](docs/api.md) §3). Invitations use Supabase's built-in invite
  with a server-only `invitations` record ([data model](docs/data-model.md), API §6.10
  and §6.11). Evidence-submission states and review decisions are resolved too (team
  decisions, 2026-11-04; see the [data model](docs/data-model.md#evidence_submissions) and
  API §6.2 and §6.3). So are badges, badge types, and farm listing and browsing
  (decisions, 2026-11-11; see the [badges plan](docs/plans/badges-and-discovery-plan.md)).
- Continue independent work while clarification is pending. For small, reversible
  implementation details that do not change requirements, use existing conventions
  and state any meaningful assumption.
- After clarification, update the affected specifications as part of the authorized
  change so future work follows the same decision.
