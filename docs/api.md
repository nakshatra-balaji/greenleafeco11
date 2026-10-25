# Green Leaf API and Interface Specification

**Status:** Draft for team and client review  
**Last updated:** 2026-10-11

## 1. Purpose

Green Leaf uses Supabase rather than a separately hosted custom API server. Its application-facing interface consists of Supabase Auth, deliberately exposed PostgreSQL tables and views, PostgreSQL functions called through Supabase RPC, and an Edge Function for evidence uploads.

This document defines the boundary between the mobile application and those services. It does not repeat the complete schema; [`data-model.md`](./data-model.md) remains authoritative for entities, fields, relationships, enumerations, and storage rules.

## 2. Interface conventions

### 2.1 Transport and client

- The mobile application uses the supported Supabase JavaScript client.
- All traffic uses HTTPS.
- Structured request and response bodies use JSON.
- Authenticated requests carry the current Supabase session JWT.
- Database timestamps use ISO 8601 UTC values and PostgreSQL `timestamptz`.
- Identifiers are UUID strings.
- Database column and JSON property names use `snake_case`; application-domain types may map them to TypeScript naming conventions at the client-service boundary.
- The client must select only fields it needs rather than relying on `select *`.

The Supabase project URL and anonymous key are runtime configuration. Elevated service-role credentials are server-only and must never appear in the Expo bundle, logs, tests, or repository.

### 2.2 Response and error handling

Successful table, view, Auth, and RPC requests use the shapes returned by the Supabase client. Client services convert transport errors into a small application error model:

```ts
type AppErrorCode =
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_FAILED'
  | 'CONFLICT'
  | 'CAPACITY_REACHED'
  | 'INVALID_STATE_TRANSITION'
  | 'FILE_REJECTED'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'UNKNOWN';

interface AppError {
  code: AppErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
  retryable: boolean;
}
```

User-visible messages must not expose SQL, policy names, stack traces, storage paths, signed URLs, or whether an unrelated private record exists.

### 2.3 Pagination, ordering, and filtering

- Collection reads are paginated; screens must not fetch unbounded tables.
- Requests use a deterministic order with a unique tiebreaker, normally a timestamp followed by `id`.
- Public farm discovery may filter by approved public attributes such as product category and badge type. Location filtering must not expose private address details.
- Search input is trimmed, length-limited, and passed through supported query parameters rather than assembled into raw SQL.

Default and maximum page sizes must be selected during implementation and tested consistently across client services.

## 3. Authentication interface

The application uses Supabase Auth for email/password authentication and session management.

| Operation | Access | Contract |
|---|---|---|
| Sign up | Anonymous | Creates an Auth identity for a `community_member` or `farm` onboarding flow only. A request cannot assign `admin`. |
| Sign in | Anonymous | Exchanges valid credentials for a Supabase session. The application then loads the server-controlled profile. |
| Refresh session | Session holder | Managed through the Supabase client. Failed refresh returns the app to signed-out state. |
| Sign out | Session holder | Clears the local session and any cached private application data. |
| Invite administrator | Administrator only | Creates an administrator-controlled invitation for another administrator; never a direct public signup. |
| Reset password | Account owner | Uses Supabase's password-recovery flow; the application does not handle or store passwords. |

Profile creation must derive `profiles.id` from the authenticated `auth.users.id`. The client may request a permitted role but cannot set or later change the authoritative role directly.

Green Leaf has three application roles: `community_member`, `farm`, and `admin`. The user-facing name for `admin` is **Administrator**. Administrators perform evidence review as part of their broader program-management responsibilities; there is no separate reviewer role. The schema must remove the legacy `reviewer` enum value, and any review-decision ownership field must reference an administrator profile. If the current `review_decisions.reviewer_id` name is retained temporarily, it is a legacy database name only and must not imply a distinct role in the API or UI.

## 4. API surface by resource

This table defines the intended exposure, not blanket CRUD permission. RLS applies to every table or view reachable through the Supabase data API.

| Resource | Anonymous read | Authenticated read | Direct client write | Protected operation |
|---|---:|---|---|---|
| `profiles` | No | Own profile; broader access only where explicitly required by privileged workflows | Own permitted non-role fields | Role changes and privileged-user provisioning |
| `consents` | No | Own records | Grant/revoke own consent under approved rules | None currently |
| `farms` | Public projection only | Own full farm; authorized administrator access | Own editable fields | Administrator approval/listing transitions |
| `products` | Public projection for listed farms | Farm owner and authorized roles | Owning farm | None currently |
| `criteria` | Active public criteria as approved | Role-appropriate criteria and versions | No | Administrator criterion versioning |
| `evidence_fields` | Only if the active application rubric is approved for publication | Farm for its submission flow; administrator | No | Administrator rubric versioning |
| `evidence_submissions` | No | Owning farm; administrator | Draft creation and allowed draft fields only | Submit/withdraw transitions for farms; review transitions for administrators |
| `evidence_submission_fields` | No | Through authorized parent submission | Draft text/path association only as allowed | File finalization and submitted-record protection |
| `review_decisions` | Public approval reason only through badge projection, if approved | Related farm; administrator | No | Administrator records/finalizes decision |
| `badges` | Public projection by `public_id` | Role-appropriate records | No | Issue or revoke badge |
| `volunteer_opportunities` | Public projection for published opportunities | Role-appropriate details | Owning farm draft fields | Publish, close, or cancel transition as required |
| `volunteer_signups` | No | Own signup; owning farm for its opportunities | No blanket writes | Sign up, withdraw, and verify completion |
| `token_transactions` | No | Community member's own ledger | No | Credit, exchange, and correct through controlled functions |
| `profile_token_balances` | No | Own balance per farm; authorized aggregate reporting if approved | Never | Read-only view |
| `audit_log` | Never | Never through public API | Never | Server-side triggers; approved administrative reporting through a separate restricted interface only |

## 5. Public read interfaces

Anonymous access must use purpose-built views or stable functions rather than direct base-table access. This avoids accidental exposure if private columns are added later.

### 5.1 Public farm discovery

**Logical interface:** `public_farms`

Returns only approved, listed farms. The final projection must be approved by the team and client. It may include:

```json
{
  "farm_name": "Example Farm",
  "description": "Farm-provided public description",
  "public_location": {
    "city": "Example City",
    "state": "NY"
  },
  "products": [
    { "name": "Tomatoes", "category": "produce", "token_value": 5 }
  ],
  "badges": [
    { "public_id": "uuid", "badge_type": "TBD", "granted_at": "2026-10-11T12:00:00Z" }
  ]
}
```

The public response must not expose `profile_id`, internal farm or badge IDs, private contact information, exact street address unless explicitly approved, evidence paths, or audit metadata. A stable public farm identifier or slug must be added to the data model before public farm detail links are implemented; the current model defines a public identifier only for badges.

### 5.2 Public badge verification

**Logical interface:** `get_public_badge(p_public_id uuid)`

Returns a single badge verification result keyed only by `badges.public_id`.

```json
{
  "public_id": "uuid",
  "status": "valid",
  "badge_type": "TBD",
  "granted_at": "2026-10-11T12:00:00Z",
  "revoked_at": null,
  "farm": {
    "farm_name": "Example Farm",
    "public_location": { "city": "Example City", "state": "NY" }
  },
  "criterion": {
    "name": "Approved criterion name",
    "version": 1
  },
  "approval_summary": "Public explanation, if approved for release"
}
```

An unknown and a non-public badge should return the same external not-found behavior. Private evidence and the administrator's identity are never returned by this interface.

### 5.3 Public volunteer opportunities

**Logical interface:** `public_volunteer_opportunities`

Returns published opportunities for approved/listed farms. Each row includes the approved public fields, a derived signup count or availability value, and a derived `is_full` value. The server computes capacity; the client must not infer that a later signup will succeed merely because a previous read showed availability.

## 6. Protected transactional interfaces

The following names are the proposed stable application contracts. They should be implemented as PostgreSQL functions unless noted otherwise. Each function checks the authenticated user, obtains ownership and role from server-side records, validates the current state, performs all changes in one transaction, and returns the resulting authoritative record.

### 6.1 Complete onboarding

**Proposed RPC:** `complete_onboarding(p_name, p_role, p_consent_version, p_farm)`

- Access: authenticated user without an existing profile.
- Allowed roles: `community_member` or `farm` only.
- Creates the profile and consent record; for a farm role, also creates the one permitted farm record.
- Rejects a repeated call that conflicts with an existing profile. A safe retry should return the already-created result when the supplied data is equivalent.
- Must not accept or persist a caller-supplied profile ID.

### 6.2 Submit evidence

**Proposed RPC:** `submit_evidence(p_submission_id)`

- Access: owning farm.
- Validates that the submission is still editable, belongs to the caller's farm, references an active criterion, and contains every required text answer and accepted file.
- Captures the approved criterion version or immutable rubric snapshot.
- Sets the submitted timestamp and pending/reviewable state.
- Makes the submitted evidence immutable to the farm except through an explicitly approved clarification workflow.

### 6.3 Record a review decision

**Proposed RPC:** `record_review_decision(p_submission_ids, p_decision, p_reason)`

- Access: administrator only. Evidence review is an administrator responsibility.
- Validates that every submission is reviewable and visible to the caller.
- Requires a reason for a final approved/rejected/clarification decision.
- Creates the decision, links all included submissions, updates their statuses, and issues any resulting badges in one transaction.
- A retry must not create duplicate decisions or badges.
- The parameter remains plural only if the team approves the current data model's many-submissions-per-decision design; otherwise this contract becomes singular.

### 6.4 Sign up for an opportunity

**Proposed RPC:** `join_volunteer_opportunity(p_opportunity_id)`

- Access: community member.
- Validates that the opportunity is accepting volunteers, has not ended, and has remaining capacity.
- Locks or otherwise serializes the capacity check so simultaneous requests cannot overfill the opportunity.
- Creates at most one signup for the member and opportunity.
- A repeated equivalent request returns the existing active signup rather than creating a duplicate.

### 6.5 Withdraw from an opportunity

**Proposed RPC:** `withdraw_volunteer_signup(p_signup_id)`

- Access: community member who owns the signup.
- Validates the approved withdrawal window and current state.
- Sets the cancellation state and timestamp without deleting history.

### 6.6 Verify volunteer completion

**Proposed RPC:** `verify_volunteer_completion(p_signup_id, p_outcome, p_reason)`

- Access: the farm that owns the related opportunity.
- Outcome is complete or incomplete; incomplete requires a reason.
- A complete outcome updates the signup and inserts its token transaction atomically.
- The credited amount comes from the server-side opportunity record, never the request body.
- The unique ledger constraint makes repeated completion requests return the existing credit without double-crediting.

### 6.7 Revoke a badge

**Proposed RPC:** `revoke_badge(p_badge_id, p_reason)`

- Access: administrator only.
- Validates that the badge is currently valid.
- Sets its invalid/revoked state and timestamp; badges are not deleted.
- Records the reason in an approved audit or domain field. The current schema must be extended if the reason is required as domain data rather than audit-only context.

### 6.8 Exchange tokens for a product

**Proposed RPC:** `exchange_tokens_for_product(p_profile_id, p_product_id, p_quantity, p_request_id)`

- Access: the farm that offers the product, recording the exchange when the goods change hands. `p_profile_id` must be a community member.
- Inserts one negative entry in `token_transactions` for `p_quantity` units of the product, in the tokens of the product's farm. See the [data model](data-model.md#token_transactions) for the row rules.
- The charged amount is the server-side product record's `token_value` times `p_quantity`, never an amount from the request body. `p_quantity` must be greater than zero.
- Locks the member's balance at that farm and rejects the exchange if it would bring the balance below zero, so concurrent exchanges can't overspend. Farms can't read the ledger or balances, so a rejection says only that the balance is too low, not what it is.
- The unique `request_id` makes a repeated request return the existing exchange without spending again.

### 6.9 Correct a token transaction

**Proposed RPC:** `correct_token_transaction(p_transaction_id, p_amount, p_request_id)`

- Access: administrator only. No reason is required for now.
- Inserts one correction entry in `token_transactions` that references `p_transaction_id`. See the [data model](data-model.md#token_transactions) for the row rules.
- The profile and farm come from the corrected row, never the request. `p_amount` is the administrator's positive or negative adjustment and must not be zero.
- Locks the member's balance at that farm and rejects the correction if it would bring the balance below zero.
- The unique `request_id` makes a repeated request return the existing correction without applying it again.

## 7. Evidence upload interface

Evidence upload uses a server-side Edge Function plus private Supabase Storage. Direct uploads to the final evidence bucket are forbidden.

### 7.1 Prepare upload

**Proposed Edge Function:** `evidence-upload/prepare`

Request:

```json
{
  "evidence_submission_id": "uuid",
  "evidence_field_id": "uuid",
  "file_kind": "jpeg",
  "size_bytes": 245678
}
```

The function authenticates the caller, verifies ownership and draft state, verifies that the evidence field belongs to the submission's criterion, creates an `upload_id`, and returns a short-lived signed upload URL for `{profile_id}/{upload_id}` in the staging bucket.

Response:

```json
{
  "upload_id": "uuid",
  "signed_upload_url": "short-lived URL",
  "expires_at": "2026-10-11T12:05:00Z"
}
```

The signed URL is sensitive and must not be logged or persisted beyond the upload attempt.

### 7.2 Finalize upload

**Proposed Edge Function:** `evidence-upload/finalize`

Request:

```json
{
  "upload_id": "uuid",
  "evidence_submission_id": "uuid",
  "evidence_field_id": "uuid"
}
```

The function reauthenticates and reauthorizes the request, inspects actual file content rather than trusting the filename or client MIME type, and enforces:

- JPEG images only, no larger than 1000 by 1000 pixels;
- PDF documents only, no larger than 10 MB; and
- the evidence field's approved file type.

An accepted file is moved to `{farm_id}/{evidence_submission_id}/{evidence_field_id}/{upload_id}.{ext}` in the private final bucket. The field folder path is associated with `evidence_submission_fields`. The staging object is deleted after success. A rejected file is deleted from staging and returns `FILE_REJECTED` without revealing storage internals.

The implementation must define cleanup for abandoned staging uploads.

### 7.3 Download evidence

Authorized farms and administrators request short-lived signed download URLs through a protected server-side interface. A farm may access only its own evidence; an administrator may access evidence for program review and management. The final bucket remains private. Authorization is checked against the related submission on every URL request; knowing an object path is not sufficient.

## 8. Authorization matrix

`Own` means the authenticated profile owns the record directly or through the documented farm/opportunity/submission relationship.

| Capability | Anonymous | Community member | Farm | Administrator |
|---|---:|---:|---:|---:|
| Read approved public farm/badge/opportunity views | Yes | Yes | Yes | Yes |
| Read own profile and consent | No | Own | Own | Own |
| Edit own non-role profile fields | No | Own | Own | Own |
| Edit farm listing/products | No | No | Own | Program-policy only |
| Create/edit evidence draft | No | No | Own | Program-policy only |
| Read private evidence | No | No | Own | Yes, for program review and management |
| Record review decision | No | No | No | Yes |
| Issue or revoke badge | No | No | No | Yes |
| Manage criteria/rubric | No | No | No | Yes |
| Join/withdraw from opportunity | No | Own | No | No |
| Verify volunteer completion | No | No | Own opportunity | Program-policy only |
| Read token ledger/balance | No | Own | No | Aggregate/reporting only if approved |
| Exchange member's tokens for a product | No | No | Own products | No |
| Correct a token transaction | No | No | No | Yes |
| Invite administrator | No | No | No | Yes |
| Change own role | No | No | No | No |
| Read raw audit schema | No | No | No | No public API access |

## 9. State transitions and invariants

The exact enum vocabulary must be reconciled before migrations and client types are generated. Regardless of final names, the API must enforce these rules:

- only drafts may be edited by their authors;
- submission, review, badge issuance/revocation, opportunity publication/closure, signup withdrawal, and completion are explicit transitions;
- a final review cannot be silently overwritten; a changed ruling requires an auditable follow-up action;
- invalid or revoked badges remain verifiable as invalid rather than being deleted;
- a completed signup cannot be credited more than once;
- an exchange spends only the offering farm's tokens and cannot bring a balance below zero;
- opportunity capacity is checked transactionally;
- token and audit rows are append-only, and token mistakes are fixed only by administrator corrections that reference the row they fix; and
- client-supplied timestamps, roles, token amounts, administrator IDs, owner IDs, storage paths, and badge public IDs are ignored or rejected when the server owns those values.

## 10. Type generation and client boundary

After every applied schema migration, the project generates and commits the matching TypeScript database types. UI code must not use generated row types directly as screen models. Client-service modules map backend records into focused domain types, allowing public/private projections and backend changes to remain explicit.

Recommended client-service boundaries are:

- `authService`
- `profileService`
- `farmService`
- `criteriaService`
- `evidenceService`
- `badgeService`
- `volunteerService`
- `tokenService`

## 11. Interface verification

Automated tests must verify successful behavior and denial behavior. At minimum:

- anonymous callers cannot query private base tables or buckets;
- each role can access only permitted rows and fields;
- one farm cannot access another farm's evidence or signups;
- no caller can assign or change their own privileged role;
- public projections never expose internal IDs, private addresses, profile data, or evidence paths;
- simultaneous final-capacity signups produce at most the approved number of active signups;
- repeated review, badge, completion, and upload-finalization requests are safe;
- one completed signup yields exactly one initial token credit;
- an exchange is rejected when the balance at the product's farm is too low, tokens from another farm are never spent, simultaneous exchanges cannot overspend, and a retried exchange spends only once;
- only administrators can add corrections, a correction cannot bring a balance below zero, and a retried correction applies only once;
- invalid files, forged paths, incorrect field/criterion relationships, and oversize files are rejected and cleaned up; and
- every protected change produces the expected immutable audit record.
