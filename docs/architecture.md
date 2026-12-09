# Wundergrow System Architecture

**Status:** Draft for team and client review  
**Last updated:** 2026-10-11

## 1. Purpose and scope

Wundergrow is a mobile application for a regenerative-agriculture pilot program. It enables farms to submit evidence of regenerative practices, reviewers to evaluate that evidence, admins to manage the program, and community members to discover farms, verify badges, volunteer, and receive nonfinancial tokens for completed work.

This document defines the target software architecture and the boundaries that implementation must preserve. The repository's [`data-model.md`](./data-model.md) is authoritative for database entities, columns, relationships, enumerations, and file-storage rules. [`api.md`](./api.md) defines the application-facing interfaces.

## 2. Architectural goals

The architecture must:

- provide secure authentication and role-based access for community members, farms, and administrators;
- keep private profile data and farm evidence separate from public farm and badge information;
- make evidence review, badge issuance, volunteer completion, and token crediting traceable;
- prevent duplicate badge awards and duplicate token credits;
- preserve significant actions in an append-only audit history;
- support a shared mobile codebase and role-specific navigation;
- keep business rules out of presentation components; and
- remain maintainable within a small pilot project's operational constraints.

## 3. System context

Wundergrow has four user roles:

| Role | Primary capabilities |
|---|---|
| Community member | Browse listed farms, inspect public badge verification, join or withdraw from volunteer opportunities, and view earned tokens. |
| Farm | Maintain its farm profile and products; once an administrator approves it, submit evidence, publish volunteer opportunities, and list itself for browsing; view review outcomes and badges; verify volunteer completion; and record members' token exchanges for its products. |
| Reviewer | Inspect submitted evidence, record evidence-review decisions (approve, reject, or request clarification), and view past decisions. |
| Administrator | Manage badge types, program criteria, users, and farm approvals; invite reviewers and administrators; revoke badges; correct token transactions; and monitor program activity. |


Unauthenticated users may access only badge verification. Farm browsing is for signed-in community members only, for now ([`api.md`](./api.md) §5.1). Reviewer and administrator accounts may be created only through administrator-issued invitations, except the first administrator, who is created through first-run setup. A user may not change their own role; administrators may change other users' roles.

## 4. Technology stack

| Concern | Technology | Responsibility |
|---|---|---|
| Mobile application | React Native, Expo, TypeScript | Shared iOS/Android user interface and device integration. |
| Navigation | Expo Router | Public and role-specific routes. Route guards improve UX but are not an authorization boundary. |
| Client/backend integration | Supabase JavaScript client | Authentication, REST-style data access, database-function calls, and storage workflows over HTTPS. |
| Authentication | Supabase Auth | Email/password identities, sessions, signed JWTs, and administrator-issued invitations. |
| Application data | Supabase-hosted PostgreSQL | Relational data, constraints, transactions, views, database functions, and row-level security (RLS). |
| Evidence files | Private Supabase Storage buckets | Temporary upload staging and final evidence-file storage. |
| Server-side file handling | Supabase Edge Function | Signed upload creation, file validation, final path assignment, file removal, and staging cleanup. |
| Maps | `react-native-maps` on phones (Apple Maps on iOS, Google Maps on Android), Leaflet on web, and `expo-location` | The Farms tab's map, the farm's pin, and Farms near me, with the member's location used only on the device (decided 2026-12-02; [farm map plan](plans/farm-map-plan.md)). |
| Farm geocoding | Supabase Edge Function (`geocode-farm`) and the US Census Geocoder | Turning a farm's saved address into its private map point, when the farm saves it and hourly for any farm still without one ([api.md](api.md) §6.22). |
| Audit history | Isolated PostgreSQL schema | Append-only records of creates, updates, and deletes on protected application tables. |

## 5. Logical architecture
### 5.1 Presentation layer

The mobile application owns rendering, navigation, local form state, client-side validation, image resizing, and accessible user feedback. Screens must call typed application-service modules rather than querying Supabase directly. This boundary keeps transport and authorization details out of UI components and allows application-service tests to use a mock backend.
Hiding a route or button is a usability measure only; every protected operation must also be enforced by a database function or Supabase Auth.

### 5.2 Application and business layer

The application layer consists of:

- typed client services that translate UI actions into the interfaces in `api.md`;
- PostgreSQL views for deliberately exposed read models;
- PostgreSQL functions for atomic, multi-table workflows and protected state transitions; and
- Edge Functions for evidence-file ingestion and cleanup, invitations, farm geocoding, and deleting your own account.

Business rules that must remain correct under concurrent requests belong in PostgreSQL constraints or transactions, not only in the mobile client. Examples include opportunity capacity, one signup per member and opportunity, one token credit per signup, valid evidence-review transitions, and badge issuance.

### 5.3 Data layer

PostgreSQL stores application records described in `data-model.md`. Supabase Auth owns `auth.users`; application migrations must not create or modify that table. All application tables exposed through the Supabase API must enable RLS and deny access by default until an explicit policy grants it.

Evidence JPEGs and PDFs are stored outside PostgreSQL in private buckets. The database stores only the final folder path associated with an evidence-submission field. The audit log resides in a separate schema that is not exposed through the public API.

## 6. Key runtime workflows

### 6.1 Authentication and onboarding

1. A user authenticates through Supabase Auth over HTTPS.
2. The client receives a session containing a signed JWT.
3. The JWT identifies the user on subsequent API and storage requests.
4. The application loads the matching `profiles` row and routes the user according to its server-controlled role.
5. Public registration may create only `community_member` or `farm` profiles. Reviewer and administrator profiles require an administrator-issued invitation (see [`api.md`](./api.md) §3).
6. A database trigger creates the user's profile and data-collection consent in the same transaction as the Auth user. A farm's record is created by the first step of the farm setup wizard and marked complete (`setup_at`) when setup finishes. See [`api.md`](./api.md) §6.1.
7. A signed-in user deletes their own account through the `delete-account` Edge Function, which checks their password again, has the database delete their profile and everything that belongs to it in one transaction, and then deletes their login. See [`api.md`](./api.md) §3.2.

### 6.2 Evidence submission and review

1. A farm creates or edits an evidence-submission draft for an active criterion.
2. Images are resized on-device to at most 1000 by 1000 pixels and converted to JPEG. Documents must be PDF and no larger than 10 MB.
3. The upload service asks the Edge Function for a signed upload token for the private staging bucket, under the authenticated profile's folder, and uploads the file with it.
4. The Edge Function validates the uploaded object. Accepted files move to `{farm_id}/{evidence_submission_id}/{evidence_field_id}/{upload_id}.{ext}` in the private final bucket; rejected files are deleted. Every hour, a database job (`pg_cron` and `pg_net`) calls the `evidence-cleanup` Edge Function, which deletes staging uploads more than 24 hours old and final-bucket files whose submission no longer exists, such as a deleted farm's. Only Storage's API deletes a file's stored copy, so the database lists the files and the function deletes them.
5. Submission is an explicit state transition. The backend validates required answers and freezes the criterion definition or version used for review.
6. A reviewer records an approved, rejected, clarification-required, or in-progress decision as allowed by the final state model.
7. When an approval completes every active criterion of a badge type for the farm, the badge is issued in the same transaction, valid for the type's duration (12 months for now). The database prevents a farm from holding two valid badges of the same type at once ([`api.md`](./api.md) §6.3).
8. The audit system records the protected data changes.

### 6.3 Public badge verification

Public verification accepts a badge's `public_id`, never its internal primary key. The response contains only approved public badge and farm fields. It must not reveal private evidence files, personal contact details not designated for publication, admin identity, or internal record identifiers.

### 6.4 Volunteering and token crediting

1. A farm publishes an opportunity with schedule, capacity, accessibility information, completion requirements, and token amount. Its disclosed terms are kept as numbered versions; changing a term makes the next one.
2. A community member signs up through a transactional operation that rechecks status, schedule, duplicate signup, capacity, and that the terms version they accept is still current. The signup keeps that version.
3. The member may withdraw while the applicable business rule permits it.
4. The owning farm marks a signup complete or incomplete, once; either decision is final. An incomplete result requires a reason.
5. Marking a signup complete and inserting its token transaction, for the token amount of the terms version the member accepted, occur atomically. The unique constraint on `token_transactions.volunteer_signup_id` makes retries safe and prevents double credit.
6. Tokens are issued per farm: credits from an opportunity are in the posting farm's tokens and can be exchanged only for that farm's products, at each product's token value. Token balances are calculated per profile and farm from the append-only ledger through `profile_token_balances`; they are not stored on a profile.
7. When a member exchanges tokens for products, the member redeems the product from the farm's wallet and the exchange is recorded at once (decided 2026-12-08; [API](api.md) §6.8), inserting a negative ledger entry for the product's current token value times the quantity. The operation locks the product, so redemptions of it wait for each other, and the member's balance at that farm. It rejects an exchange that would make the balance negative, that is for a sold-out product or more than are left, or whose price changed after the member saw it, and it lowers the product's quantity. A per-request ID means a retry spends only once. The farm marks each redemption handed over in a table of its own ([API](api.md) §6.23), since ledger rows never change.
8. Mistakes in the ledger are fixed only by an administrator adding a correction row that references the row it fixes. Corrections follow the same balance lock, non-negative rule, and per-request ID as exchanges.

## 7. Security and privacy architecture

### 7.1 Trust boundaries

- The mobile device and all client-supplied identifiers, roles, paths, MIME types, and state values are untrusted.
- The public Supabase URL and anonymous client key may be present in the application, but elevated backend credentials must never be bundled into the client.
- PostgreSQL policies and functions are the final authority for row access and state changes.
- Storage access follows the same ownership and role rules as the related database records.

### 7.2 Authorization rules

Authorization must consider both role and relationship to the record:

- farms may mutate only their own farm, products, submissions, opportunities, and volunteer verifications;
- community members may mutate only their own profile, consent, and eligible signups;
- reviewers may read submitted evidence and create review decisions, but may not alter farm-authored evidence;
- administrators may read evidence and review decisions for program management, but don't record review decisions or alter farm-authored evidence; they also receive the additional operations required for program management; and
- public users receive only purpose-built public projections.

Policies must not trust a role submitted in a request body. The effective role comes from the authenticated user's server-side profile or controlled JWT claims.

### 7.3 Sensitive data

Sensitive data includes names, email addresses, volunteer history, farm contact data, exact farm location when not intentionally public, and evidence files. Data is encrypted in transit with HTTPS and uses Supabase-managed encryption at rest. Logs and error reports must not contain access tokens, passwords, signed upload URLs or tokens, private evidence contents, or unnecessary PII.

### 7.4 Audit integrity

Database triggers record create, update, and delete activity on protected application tables. Application roles cannot update or delete audit rows or query the isolated audit schema directly. Audit recording must occur in the same transaction as the change it describes.

The audit log is a protected record, not an operational log. It copies whole rows, so it holds private evidence and contact details, and nobody reads it directly: administrators see it only as events through `admin_audit_events()`, which leaves private values out ([api.md](api.md) §6.17). Each row records who made the change, and a signed-in user is always the one recorded ([data model](data-model.md#audit_log)). The one change ever made to its rows is when someone deletes their own account: the rows about what that deleted keep only their IDs, in the same transaction, so the log still shows who did what and when without the person's details ([api.md](api.md) §3.2).

## 8. Data integrity and concurrency

The database, rather than the client, must enforce:

- one profile per Supabase user;
- one farm per farm profile;
- one signup per community member and opportunity;
- nonnegative opportunity token amounts and positive product token values;
- at most one initial token credit per signup;
- token balances that never go negative, even under concurrent exchanges;
- valid foreign-key relationships and restricted deletion of referenced records;
- capacity checks that remain correct under concurrent signups;
- append-only token and audit records, except that deleting a farm or member deletes its ledger rows, and deleting your own account blanks the audit rows about what it deleted down to their IDs; and
- at most one valid badge per farm and badge type at a time.

Multi-table operations use database functions and transactions. Client retries must be safe: functions should either be naturally idempotent or accept/deduce a stable record identifier and return the existing result when the requested transition has already completed.

## 9. Environments, configuration, and deployment

Development, test, and production must use separate Supabase projects or equivalently isolated databases and buckets. Environment-specific values are supplied through Expo's configuration mechanism and local environment files that are excluded from version control.

At minimum, deployment includes:

- versioned PostgreSQL migrations for schema, constraints, RLS policies, views, functions, and triggers;
- versioned Edge Function source;
- the Vault secrets that scheduled jobs use (`project_url` and `service_role_key`), added by hand in each environment and never committed;
- deterministic seed data for local/test criteria where allowed;
- generated TypeScript database types after schema changes; and
- CI checks for formatting, linting, type checking, unit tests, migration validation, and authorization tests.

## 10. Verification strategy

Changes are not complete until they pass the checks appropriate to their layer:

| Layer | Required verification |
|---|---|
| UI | Unit/component tests for validation, loading, empty, success, and error states; role-specific navigation tests. |
| Client services | Type checking and tests for request mapping, response mapping, and error handling. |
| Database | Migration from a clean database; constraint, transaction, RLS, public-data exposure, and audit-trigger tests. |
| Storage | Valid JPEG/PDF acceptance; oversize and invalid-content rejection; ownership tests; cleanup on failure. |
| End-to-end | Evidence approval and badge verification; volunteer signup, completion, exactly-once token credit, and exchange of those tokens for the same farm's product. |

Security tests must include attempts to access another farm's data, change one's own role, read private evidence anonymously, overfill an opportunity, repeat a token-crediting or exchange request, overspend a balance, and spend one farm's tokens on another farm's product.
