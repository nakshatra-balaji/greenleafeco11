# Wundergrow API and Interface Specification

**Status:** Draft for team and client review  
**Last updated:** 2026-10-11

## 1. Purpose

Wundergrow uses Supabase rather than a separately hosted custom API server. Its application-facing interface consists of Supabase Auth, deliberately exposed PostgreSQL tables and views, PostgreSQL functions called through Supabase RPC, and an Edge Function for evidence uploads.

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
- Farm browsing (§5.1) may filter by approved public attributes such as product category and badge type. Location filtering must not expose private address details.
- Search input is trimmed, length-limited, and passed through supported query parameters rather than assembled into raw SQL.

Farm browsing uses pages of 20 farms. Its database interface accepts page sizes from 1 through 50; the app always requests 20. **Pilot exception (project owner, 2026-11-16):** the Farms tab requests every page, one after another, so its search by farm name or city covers every listed farm (§5.1). This is allowed because only approved farms that chose to be listed appear. Revisit it if listed farms reach the low hundreds, for example by moving name-or-city search to the server and loading more on demand. Farm-name search and state filters are trimmed and limited to 100 characters. The next-page cursor contains the last visible farm's name and public ID, matching the list's deterministic order.

Default and maximum page sizes must be selected during implementation and tested consistently across client services.

## 3. Authentication interface

The application uses Supabase Auth for email/password authentication and session management.

| Operation | Access | Contract |
|---|---|---|
| Sign up | Anonymous | Creates an Auth identity for a `community_member` or `farm` onboarding flow only. A request cannot assign `reviewer` or `admin`. |
| Sign in | Anonymous | Exchanges valid credentials for a Supabase session. The application then loads the server-controlled profile. |
| Refresh session | Session holder | Managed through the Supabase client. Failed refresh returns the app to signed-out state. |
| Sign out | Session holder | Clears the local session and any cached private application data. |
| Invite reviewer or administrator | Administrator only | Creates an administrator-issued invitation for a new reviewer or administrator; never a direct public signup. |
| Accept invitation | Invitation holder | Sets a password for the invited email address. The profile receives the role recorded on the invitation. |
| Reset password | Account owner | Emails a one-time link that lets the owner choose a new password (§3.1). The application does not handle or store passwords. |
| Delete account | Account owner | Deletes the signed-in account and everything it owns once the owner confirms their password (§3.2). Refused for the last administrator and for reviewers and administrators whose decisions must be kept. |

Profile creation must derive `profiles.id` from the authenticated `auth.users.id`. The client may request a permitted role but cannot set or later change the authoritative role directly.

Wundergrow has four application roles: `community_member`, `farm`, `reviewer`, and `admin`. The user-facing names for the elevated roles are **Reviewer** and **Administrator**. Reviewers evaluate evidence submissions and record review decisions. Administrators run the program: they manage criteria, users, badges, token corrections, and audit and reporting, and they issue invitations.

Roles are obtained as follows:

- **Community members and farms** self-register. Public sign-up can create only these two roles.
- **Reviewers and administrators** join only through an invitation issued by an existing administrator. The invitation records the email address and role; the invited person accepts it by setting a password, and the role comes from the server-side invitation record, never from the client. Invitations are single-use and expire after 24 hours. An email that already has an account, or already has a pending invitation, can't be invited; an expired invitation can be re-sent, replacing it. The workflow is in §6.10 and §6.11.
- **The first administrator** is created through a first-run setup screen, which is available only while no administrator exists. The sign-up trigger enforces this (§6.1); the accepted risk and the procedure for claiming the account are in [`security.md`](./security.md).

No user can change their own role; administrators can change other users' roles, except that the last administrator can't be demoted or deleted. All roles sign in through the same sign-in operation and screen.

Opening the app lands on: first-admin setup while no administrator exists; role selection when signed out; or, with a saved session, the person's home, or their remaining setup step if setup isn't finished. Pending invitees must finish accepting their invitation. Signed-in users never see role selection. Administrator registration isn't a card on role selection; first-run setup is the only screen shown while no administrator exists.

### 3.1 Reset a password

Built 2026-12-07 with Supabase's password recovery, through the auth service's `requestPasswordReset`, `openPasswordReset`, and `finishPasswordReset`. No database or Edge Function change was needed.

1. **Ask for a link.** Login's `Forgot password?` opens Forgot password, which calls `auth.resetPasswordForEmail(email)`. Supabase answers the same way whether or not the address has an account, and so does the screen ("If there's an account for…"), so it can't be used to find out who has one. Errors: `RATE_LIMITED` (retryable) when Supabase's email limit or its minimum interval per address is reached; `UNAVAILABLE` (retryable).
2. **The email.** The project's reset template links straight to the app's reset screen with a one-time code: `{SiteURL}/reset-password?token_hash=…&type=recovery` ([`supabase/templates/recovery.html`](../supabase/templates/recovery.html)). Opening the link loads only the app's page; the code is used when the app runs. Email security scanners that fetch links without running them therefore can't use the code up, as they can with Supabase's default link. A hosted project needs the same template pasted into its dashboard, since it doesn't read `config.toml`.
3. **Open the link.** Signed out, the reset screen exchanges the code for a session with `auth.verifyOtp({ token_hash, type: 'recovery' })`. Supabase then reports a password recovery, and the routing rules hold the person on the reset screen until they've chosen a new password, as for a pending invitation. The hold is kept in the app's memory only, so closing the app instead leaves the person signed in. An invalid, used, or expired code (the link works once, within `otp_expiry`, 24 hours) shows an "invalid or expired link" state with `Send a new link`. A signed-in person opening a link stays where they are; a pending invitee sets their password by accepting the invitation instead (§6.11).
4. **Save the new password.** `auth.updateUser({ password })`, with the sign-up rules (at least 8 characters, confirmed). Errors: `VALIDATION_FAILED` with "Choose a password different from your current one." for the current password (`same_password`); `VALIDATION_FAILED` for a password Supabase rejects; `UNAVAILABLE` (retryable). Then `auth.signOut({ scope: 'others' })` ends the account's sessions on other devices: they can't renew, so they stop within an hour, when their current access token expires. If that call fails, the reset still counts, but the other sessions stay signed in. The person stays signed in and the routing rules open their home, or their remaining setup step.

### 3.2 Delete your account

Built 2026-12-07 (project owner's decisions that day), because the App Store and Google Play require it ([remaining work plan](plans/remaining-work-plan.md) §2). Google also requires a web page for asking without the app, which isn't built yet.

- **Where:** `Delete account`, beside `Sign out` on each role's account screen, opens Delete your account, which says what deleting means for the person's role and asks for their password. A farm still in setup can't reach it until setup is finished.
- **Call:** the auth service's `deleteAccount(password)` calls the `delete-account` Edge Function (`supabase/functions/delete-account`) with `{ password }` and the caller's session.
  1. The function checks the password by signing in with it apart from the caller's session, then ends that sign-in. So a phone left signed in, or a stolen session, can't delete the account. The password is never logged.
  2. It calls the server-only `delete_account(p_profile_id)`, which in one transaction:
     - releases a reviewer's reviews in progress, as turning their access off does;
     - tells a farm's volunteers who are signed up for an opportunity that hasn't ended that it's cancelled: a `volunteer_opportunity_cancelled` notification, "{farm} cancelled “{title}” when it left Wundergrow.";
     - deletes the person's invitation, which holds their email and name;
     - deletes the profile, which deletes everything that hangs off it ([data model](data-model.md#relationships));
     - blanks the audit log's copies of every record it deleted down to their IDs ([data model](data-model.md#audit_log)).
     The log records the deletion against the person.
  3. It deletes the login through Supabase's admin API, which ends every session.
  4. The app clears its own session and opens Landing, which says "Your account has been deleted."
- **Who can't:** reviewers and administrators whose decisions must be kept: a finished review decision, a badge approval, or a badge status change. Their foreign keys refuse the deletion, and an administrator can turn a reviewer's access off instead (§6.19). Nor can the last administrator. Community members and farms always can.
- **Repeating it** finishes a deletion whose last step failed: with the profile already gone, the function just deletes the login. A login left behind can't use the app, which signs a profile-less session straight out.
- **Errors:**
  - `AUTH_REQUIRED` with no valid session;
  - `VALIDATION_FAILED` with `fieldErrors.password` for a missing or wrong password;
  - `RATE_LIMITED` (retryable) at Supabase's sign-in limit;
  - `INVALID_STATE_TRANSITION` with the reason, written to be shown, for the last administrator or decisions that must be kept;
  - `UNAVAILABLE` (retryable), including when only the login is left, which says to try again.
- **Not covered:** an account deleted another way, such as by SQL or from the Supabase dashboard, keeps its audit data. Evidence files go within the hour, through the existing cleanup.

## 4. API surface by resource

This table defines the intended exposure, not blanket CRUD permission. RLS applies to every table or view reachable through the Supabase data API.

| Resource | Anonymous read | Authenticated read | Direct client write | Protected operation |
|---|---:|---|---|---|
| `profiles` | No | Own profile; broader access only where explicitly required by privileged workflows; every account's name, email, role, and status, for administrators, through `admin_users()` (§6.18) | Own permitted non-role fields | Role changes and privileged-user provisioning |
| `consents` | No | Own records | Grant/revoke own consent under approved rules | None currently |
| `farms` | No, for now (§5.1) | Own farm, except which administrator approved it, with columns selected by name (§2.1); approved, listed farms' public fields through farm browsing, for community members (§5.1); the street address, contact details, and point through `farm_visit_details()`, for a community member with an open signup there or a redemption waiting for pickup (§6.25); every farm through administrator functions (§6.12 and §6.16) | Create own farm (setup wizard), edit its editable fields, and turn its listing on or off while approved | Administrator approval (§6.12) |
| `products` | No, for now (§5.1) | Owning farm; listed farms' products through farm browsing, for community members (§5.1); a farm's products in the wallet, for members with tokens there (§6.24); never how many are left, except to the owning farm | Owning farm: add, edit, and delete its own products, with their description, quantity, and sold-out mark; can't move a product to another farm or set its `public_id` | A redemption lowers the quantity (§6.8); a redeemed product can't be deleted |
| `criteria` | Active public criteria as approved | Active criteria, including the rubric, for farms, reviewers, and administrators; inactive ones too, and whether farms have submitted, for administrators through `admin_criteria()` (§6.14) | No | Saved and turned on or off by administrators (§6.14); versioning later |
| `evidence_fields` | Only if the active application rubric is approved for publication | Fields of active criteria, for farms, reviewers, and administrators | No | Saved with their criterion by administrators (§6.14); versioning later (seeded until then) |
| `evidence_submissions` | No | Owning farm (all its own); reviewers and administrators (submitted or later, never drafts) | Owning farm creates a draft, once approved, and edits its summary while `draft` or `needs_clarification` | Submit for approved farms (§6.2); review transitions for reviewers (§6.3). No withdrawal |
| `evidence_submission_fields` | No | Through authorized parent submission | Owning farm sets text, date, and caption answers while the submission is `draft` or `needs_clarification` | File finalization sets `path` (§7.2); file removal (§7.4) |
| `review_decisions` | No (badge verification leaves out an approval summary for now, §5.2) | Finished decisions on its own submissions, for the farm (not the reviewer's identity); all, for reviewers and administrators | No | Start, release, and finish a review (§6.3) |
| `badge_types` | Only a badge's type name, through badge verification (§5.2) | Active badge types, for every signed-in role; all, for administrators | No | Added, edited, and turned on or off by administrators (§6.15); the first six are created by migration |
| `badges` | Verification by `public_id` only (§5.2) | Own farm's badges; valid badges of listed farms through farm browsing, for community members (§5.1); all, for administrators | No | Issued automatically by the approval that completes a badge type (§6.3); revoked or expired early by administrators (§6.7) |
| `badge_submissions` | Only the criteria names, through badge verification (§5.2) | With the badge, for its farm and administrators, except the approving reviewer's ID; reviewers' names through `badge_approvals()`, for the same two (§6.7) | No | Written only when a badge is issued or renewed (§6.3), each with its approving review |
| `badge_status_changes` | No | Administrators only, directly and through `badge_status_history()` (§6.7) | Never | Written only by `revoke_badge()` and `expire_badge()`; append-only |
| `volunteer_opportunities` | No; signed-in community members find them through `list_volunteer_opportunities()` (§5.3) | The owning farm's own, with its signup counts through `my_volunteer_opportunities()` (§6.13) | Owning farm, once approved: posts, edits, and deletes its own (§6.13) | Stop or restart accepting volunteers; terms lock while anyone is signed up; deleting only if nobody ever signed up; cancelling before the start, which is final, through `cancel_volunteer_opportunity()` (§6.13) |
| `volunteer_opportunity_terms` | No | Through `volunteer_opportunity_terms_version()` only: any version, for the owning farm; the version their signup accepted, for a member (§6.4) | Never | Written only by a trigger when an opportunity is posted or a term changes; never changed |
| `volunteer_signups` | No | A member's own, directly and through `my_volunteer_signups()`; for the owning farm, each volunteer's name, status, accepted terms version, and decision time through `opportunity_volunteers()` (§6.5) | No | Join, accepting a terms version (§6.4), withdraw (§6.5), and verify completion, which is final (§6.6) |
| `notifications` | No | A community member's own, directly and through `my_notifications()` (§6.19) | No direct writes | Created by an opportunity-change trigger; the recipient marks one or all read through §6.19 |
| `token_transactions` | No | Community member's own ledger, directly and through `my_token_history()` (§6.6); farms none, except their own redemptions without balances through `farm_redemptions()` (§6.23) | No | Credit through `verify_volunteer_completion()` (§6.6); exchange through `exchange_tokens_for_product()` (§6.8); correct (§6.9) through a controlled function, later |
| `redemption_handovers` | No | No direct reads; through `farm_redemptions()` (§6.23) and `my_token_history()` (§6.6) | Never | Written only by `mark_redemption_handed_over()` (§6.23); deleted only with its ledger row |
| `profile_token_balances` | No | Own balance per farm, directly and with the farm's public details through `my_token_balances()` (§6.6); authorized aggregate reporting if approved | Never | Read-only view, read as the caller |
| `invitations` | No | No; administrators see open invitations' name, email, role, and status through `admin_users()` (§6.18) | Never | Created, re-sent, and revoked only by the `invite-user` Edge Function (§6.10); completed through `complete_invitation()` (§6.11) |
| `audit_log` | Never | Never through public API | Never | Written only by triggers ([data model](data-model.md#audit_log)); administrators read it as events through `admin_audit_events()` (§6.17), never the raw rows |

## 5. Public read interfaces

Public and shared reads must use purpose-built views or stable functions rather than direct base-table access. This avoids accidental exposure if private columns are added later. Badge verification is open to anyone (§5.2); farm browsing is for signed-in community members only, for now (§5.1).

### 5.1 Farm browsing

**Logical interfaces:** `list_public_farms(p_search, p_product_category, p_badge_type_id, p_state, p_after_name, p_after_public_id, p_limit)` and `get_public_farm(p_public_id uuid)` (decided 2026-11-11; [badges and discovery plan](plans/badges-and-discovery-plan.md))

Only signed-in community members can browse farms, for now. Other roles and signed-out callers get nothing. Browsing while signed out is deferred: signed-out users open to Landing (role selection), so allowing it means a signed-out home of its own with farm browsing and a launch flow that doesn't start at sign-in or sign-up.

Returns only farms that an administrator has approved and that have turned their listing on (`approval_status` and `listed_status`, [data model](data-model.md#farms)). The project owner approved the following public fields on 2026-10-27: farm name, description, city, state, product names, categories and token values, and public badge information. Each product's public ID, description, and whether it's sold out were added on 2026-12-08. Badges shown are valid ones only, not expired or revoked. Farms have no photo or logo yet.

- **The list** returns one page at a time, sorted by farm name with `public_id` as the tiebreaker (§2.3). Each farm has its `public_id`, name, city and state, product categories, valid badges, and `volunteers_needed`: whether it has at least one upcoming opportunity accepting volunteers with a spot left (decided 2026-11-16). It searches by farm name and filters by product category, badge type, and state. The app's Farms tab doesn't use this search: it loads every page and searches by farm name or city on the device (project owner, 2026-11-16).
- **The detail,** by the farm's `public_id`, adds the description and products. An unknown, unlisted, or unapproved farm gives the same not-found result.
- **Each product** (decided 2026-12-08) has its `public_id`, the ID a member names it by when redeeming it (§6.8), never the internal `id`; its name, category, and token value; its description, or null; and `sold_out`: whether the farm marked it sold out or none are left. How many are left is never returned ([data model](data-model.md#products)). Products are sorted by name.

The detail's response:

```json
{
  "public_id": "uuid",
  "farm_name": "Example Farm",
  "description": "Farm-provided public description",
  "public_location": {
    "city": "Example City",
    "state": "NY"
  },
  "location": { "latitude": 42.65, "longitude": -73.76, "exact": false },
  "products": [
    { "public_id": "uuid", "name": "Tomatoes", "category": "vegetables", "token_value": 5, "description": "Picked the morning you collect them.", "sold_out": false }
  ],
  "badges": [
    { "public_id": "uuid", "badge_type": "Soil Health", "granted_at": "2026-10-11T12:00:00Z", "expires_at": "2027-10-11T12:00:00Z" }
  ]
}
```

The response must not expose `profile_id`, internal farm or badge IDs, private contact information, the street address, evidence paths, or audit metadata. A member who needs to find or reach a farm, because they're signed up there or have something to pick up, gets its street address and contact details separately (§6.25).

**The public point** (farm map plan, decided 2026-12-02): the list and the detail both give each farm's `location`, for the map and Farms near me. It's the farm's exact point only when the farm chose to show it (`show_exact_location`, `exact: true`); otherwise both coordinates are rounded to two decimal places, about 1 km (`exact: false`). It's null when the farm has no point yet. How the point was found is never returned. Distances are worked out on the device from this public point, never from the exact one, and the member's own location isn't sent.

### 5.2 Public badge verification

**Logical interface:** `get_public_badge(p_public_id uuid)`

Returns a single badge verification result keyed only by `badges.public_id`. Anyone can verify a badge, signed in or out.

```json
{
  "public_id": "uuid",
  "status": "valid",
  "badge_type": "Soil Health",
  "granted_at": "2026-10-11T12:00:00Z",
  "expires_at": "2027-10-11T12:00:00Z",
  "revoked_at": null,
  "farm": {
    "farm_name": "Example Farm",
    "public_location": { "city": "Example City", "state": "NY" }
  },
  "criteria": [
    { "name": "Soil testing", "version": 1 }
  ]
}
```

- `status` is `valid`, `expired` (a valid badge whose `expires_at` has passed), or `revoked`.
- `criteria` are those the badge was issued or last renewed for, at the versions approved ([badge_submissions](data-model.md#badge_submissions)).
- An unknown badge and a badge whose farm was deleted return the same not-found result.
- Private evidence, the revocation reason, and the reviewer's and administrator's identities are never returned.
- **Approval summary, left out for now** (decided 2026-11-11). An earlier draft included a public explanation of the approval. It's left out until someone decides what it says and who writes it: the reviewer's approval notes, or the farm's submission `summary`.

### 5.3 Finding volunteer opportunities

**RPC:** `list_volunteer_opportunities(p_farm_public_id, p_limit, p_after_start_at, p_after_id)` (decided 2026-11-15)

- Access: signed-in community members only, for now, as with farm browsing (§5.1). Other roles get nothing, and signed-out callers are refused. A farm reads its own opportunities through §6.13.
- Returns upcoming opportunities that are accepting volunteers, from approved, listed farms. Full ones stay, marked full. A stopped, cancelled, or started opportunity leaves the list, but its volunteers still see it under My volunteering (§6.5).
- Each row has the opportunity's public fields (title, description, schedule, token amount, capacity, completion requirements, safety information, and accessibility), `terms_version`, the version those terms are, which joining sends back (§6.4), the spots left and `is_full`, the farm's `public_id`, name, city, state, and time zone, and `my_signup_id`: the caller's active signup, for withdrawing, or null.
- `p_farm_public_id` narrows the list to one farm, for farm detail.
- Soonest start first, by `start_at`, then `id`. One page at a time (§2.3): `p_limit` is 1 to 100, 20 by default. For the next page, pass the last row's `start_at` and `id`, both or neither.
- The server works out fullness when read; the client must not infer that a later signup will succeed because a read showed room. Joining checks again (§6.4).
- Errors: `VALIDATION_FAILED` for a page size outside 1 to 100, or half a cursor.

## 6. Protected transactional interfaces

The following names are the proposed stable application contracts. They should be implemented as PostgreSQL functions unless noted otherwise. Each function checks the authenticated user, obtains ownership and role from server-side records, validates the current state, performs all changes in one transaction, and returns the resulting authoritative record.

### 6.1 Onboarding

Onboarding happens in two stages: the profile is created at sign-up, and a farm's record is created later by the farm setup wizard.

**Profile creation at sign-up** is implemented as a database trigger on `auth.users` inserts, not as a client-callable function.

- Input: the sign-up request's user metadata: `name`, `role`, and `consent_version`; or, for an invitee, `invitation_id`.
- Allowed roles: `community_member` or `farm`, plus `admin` only while no administrator exists (first-run setup). The administrator check runs under a lock, so simultaneous sign-ups can't create two first administrators. Any other or missing role, a missing name, or a missing consent version fails the sign-up. The first administrator needs no consent version and records no consent, since administrators run the pilot rather than take part in it.
- Creates the `profiles` row (its `id` is the new Auth user's `id`) and, except for the first administrator, a `data_collection_consent` record, in the same transaction as the Auth user. If either fails, the sign-up fails, so no login exists without a profile.
- Reads the metadata only when the Auth user is created, so later edits to a user's own metadata cannot change their role.
- Never accepts a caller-supplied profile ID.
- Users created through an invitation receive their role and name from the invitation instead, and record no consent (reviewers and administrators run the pilot rather than take part in it). The trigger uses the invitation only when the metadata's `invitation_id` matches a pending invitation for the same email. App users can't read invitations, so a public sign-up can't supply a matching id. (Supabase sets `auth.users.invited_at` only after the login is created, so the trigger can't rely on it.) The workflow is in §6.10.
- **Administrator check:** a database function, callable by anyone, returns only whether an administrator exists, so the app knows whether to show first-run setup. It reveals nothing else and isn't relied on for security.
- Supabase returns the trigger's error message to the client (code `P0001`), so those messages must stay free of internal details. The client still validates all inputs before calling sign-up and maps these errors to the application error model.

**Farm creation in the setup wizard.** After sign-up, a farm account completes a setup wizard (Contact, Location, Profile). Products aren't part of setup; a farm manages its priced products from its dashboard ([data model](data-model.md#products)).

- The first step (Contact) creates the `farms` row once the farm name is entered. Insertion is allowed only when `profile_id` is the caller's own profile and the caller's role is `farm`; the unique constraint permits one farm per profile.
- The client may set only the farm's editable fields. `listed_status` and `approval_status` keep their defaults during setup. `approval_status` changes only through administrators. Once approved, the farm can turn `listed_status` on or off itself (decided 2026-11-11; §5.1).
- Location updates the street, city, state/region, and ZIP on the same row. All four are required to finish; the current UI uses US states and ZIP codes. Saving the address clears any map point, and the step then shows "Is this your farm?": the address looked up (§6.22) and its pin, which the farm may move (§6.21). The pin is optional, and a lookup that fails never blocks setup ([farm map plan](plans/farm-map-plan.md), 2026-12-02). Saving the state sets the farm's time zone ([data model](data-model.md#farms)), which a farm that has finished setup always has.
- Profile previews the farm name and city/state, with an optional bio (maximum 2,000 characters). Finishing calls `complete_farm_setup(p_description)`; only a signed-in farm may complete its own setup. The server locks the farm, checks the location, saves the bio, and sets `setup_at`. Repeated completion returns the completed farm unchanged, preserving the original timestamp. Approval and listing remain unchanged.
- Setup steps remain protected until completion. Returning to setup resumes Location when a farm exists without a complete address, and Profile otherwise. Back permits editing saved details; each Next saves its step. Changes on a step are saved when Next is pressed.
- A farm account with no farm row, or with a null `setup_at`, has not finished setup; the app resumes the wizard at the appropriate step.

**Editing the farm after setup.** Farm settings updates the same editable fields in one request: the name, contact person, phone, and email; the street, city, state, and ZIP; and the bio. Blank optional fields are saved as empty. The database keeps the setup rules for later edits: the farm name stays nonblank, the bio stays within 2,000 characters, and a farm that has finished setup can't blank or clear any address field. A rejected value fails the whole update. `approval_status` and `setup_at` remain outside the client's reach. The listing switch updates `listed_status` separately, only while the farm is approved (§5.1). The farm may also change `time_zone`, to one of the US zones; changing the state without picking a zone sets the new state's zone. A changed address clears the farm's map point and is looked up again; the pin and the choice to show the exact location are §6.21.

### 6.2 Submit evidence

A farm builds a submission as a draft over as many sessions as it likes: it creates the draft for an active criterion, then saves answers and uploads files (§7). Only one open submission (`draft`, `submitted`, or `needs_clarification`) is allowed per farm and criterion. The states are defined in the [data model](data-model.md#evidence_submissions).

**Proposed RPC:** `submit_evidence(p_submission_id)`

- Access: owning farm, once an administrator has approved it. Starting a draft needs approval too (decided 2026-11-11; [data model](data-model.md#farms)).
- Validates that the submission is `draft` or `needs_clarification`, belongs to the caller's farm, references an active criterion, and answers every required field: at least one file for `image` and `file` fields, a value for `date` and `text` fields.
- Records the criterion's current `version` in `criteria_version`.
- Sets `submitted_at` and the status to `submitted`. A resubmission after clarification works the same way.
- The submission is then locked for the farm. A farm can't withdraw it; it reopens only if a reviewer requests clarification.

### 6.3 Review a submission

Evidence review is a reviewer responsibility (team decision, 2026-11-04). Administrators can read submissions and decisions for program management, but don't record decisions. A reviewer whose access an administrator has turned off (§6.19) can't start, release, or decide a review, and reads no submissions, answers, files, decisions, or holders. Each decision is about one submission, and each review round gets its own decision, so a submission's decisions are its review history ([data model](data-model.md#review_decisions)).

**Proposed RPC:** `start_review(p_submission_id)`

- Access: reviewers.
- The submission must be `submitted` and have no review in progress.
- Creates an `in_progress` decision for the caller, which locks the submission to them. If two reviewers start at once, one succeeds and the other gets `CONFLICT`. Starting a review the caller already holds returns it unchanged.

Who holds a review (decided 2026-11-09): reviewers and administrators see the holding reviewer's name, so queue cards can show "In review by {name}". Profiles stay readable only by their owner, so `review_holders(p_submission_ids)` returns, for each given submission with a review in progress, only the holder's id and name. Anyone else gets no rows.

**Proposed RPC:** `release_review(p_submission_id)`

- Access: the reviewer holding the review, or an administrator (for a stuck review).
- Deletes the unfinished decision, so another reviewer can start one. Finished decisions can't be released.

**Proposed RPC:** `record_review_decision(p_submission_id, p_decision, p_reason)`

- Access: the reviewer holding the review.
- `p_decision` is `approved`, `rejected`, or `requires_clarification`. Every decision needs a reason, its rationale, including an approval (iteration plan 2B, decided 2026-11-17; before then an approval's notes were optional). The farm sees an approval's reason as the reviewer's notes.
- In one transaction, finishes the decision (outcome, reason, `submitted_at`) and sets the submission's status: `approved`, `rejected`, or `needs_clarification`.
- Finished decisions can't change. A retry of the same decision returns the finished decision rather than recording a second one.
- **Badge issuance** (decided 2026-11-11):
  - An approval that completes a badge type issues the farm's badge in the same transaction.
  - A type is complete when every active criterion of the type has an approved submission from the farm, decided within the type's `duration_months`. Approvals against an earlier version of a criterion count; approvals decided before the farm's last revocation of that badge type don't.
  - The badge lasts `duration_months` from issue, and records the approvals it was issued from ([data model](data-model.md#badges)).
  - If the farm already holds a valid, unexpired badge of the type, getting every criterion approved again, each after the approvals the badge was issued or last renewed from, renews that badge instead: its expiry moves to this approval's date plus the duration, and it keeps its `public_id`.
  - The farm can hold only one valid badge of a type at a time. Simultaneous approvals issue one badge, and a retried decision issues nothing more.
  - Approval credits no tokens.

**RPC:** `my_badge_progress()`

- Access: farms, for their own farm. Other roles get an empty list.
- Returns each active badge type, in the Badges tab's order, with:
  - its active criteria, each with the farm's counting approval, if any, and its open submission, if any;
  - the farm's most recently issued badge of the type, as `valid` or `expired`, with its `public_id` and dates, or nothing if it has none or that badge was revoked.
- An approval counts by the same rule that issues badges: decided within the type's `duration_months` and after the farm's last revocation of the type. The app shows "x of y criteria approved" from this, not from its own calculation.

### 6.4 Sign up for an opportunity

**RPC:** `join_volunteer_opportunity(p_opportunity_id, p_terms_version)` (decided 2026-11-15; terms versions decided 2026-11-17)

- Access: community member, on an opportunity of an approved, listed farm.
- Signups close when the opportunity starts, when the farm stops accepting volunteers or cancels it (§6.13), or when every spot is taken. This is checked when joining, not only when the list loads.
- Locks the opportunity before counting, so simultaneous requests can't overfill it. A farm's edit waits on the same lock, which keeps its locked terms (§6.13) correct.
- **The terms the member accepts** (iteration plan 3B). An opportunity's disclosed terms are numbered versions: the schedule, token amount, completion requirements, safety information, and accessibility choices and details, but not the title, description, or capacity. Posting makes version 1, and any change to a term makes the next.
  - `p_terms_version` is the version the member read, from §5.3. It must still be the current one, checked under the same lock as capacity; otherwise joining is refused, so the member reads the terms again.
  - The signup keeps that version and when it was accepted (`terms_version` and `terms_accepted_at`). A later change to the terms leaves it as it is.
  - **RPC:** `volunteer_opportunity_terms_version(p_opportunity_id, p_version)` returns one version: any version, for the owning farm; for a member, the version their signup accepted. `FORBIDDEN` for anyone else, also for an unknown version.
- Creates at most one signup for the member and opportunity. A repeated request returns the existing active signup, whatever version it sends. Joining again after withdrawing reuses the cancelled signup, back to signed up with the cancelled time cleared, a new sign-up time, and the version accepted now, if there's room. A signup the farm has marked complete or incomplete can't join again.
- A member can sign up at several farms, even for overlapping times.
- Returns the signup.
- Errors: `FORBIDDEN` for anyone but a community member, and for an opportunity the member can't see or that doesn't exist; `INVALID_STATE_TRANSITION` when it isn't accepting volunteers, including once cancelled, has started, or the farm has marked the member's signup; `CAPACITY_REACHED` when it's full, which the database raises as SQLSTATE `GL001`; `CONFLICT` when the terms have changed since the version given, raised as `GL002`; `VALIDATION_FAILED` when no version is given.

### 6.5 Withdraw from an opportunity

**RPC:** `withdraw_volunteer_signup(p_signup_id)` (decided 2026-11-15)

- Access: community member who owns the signup.
- Any time before the opportunity starts, with no earlier cutoff, penalty, or limit. The spot reopens at once.
- Sets the signup to cancelled with the time, without deleting it. Withdrawing again returns it unchanged.
- Errors: `FORBIDDEN` for a signup that isn't the caller's; `INVALID_STATE_TRANSITION` once the opportunity has started, the farm has marked the signup, or the farm has cancelled the opportunity (§6.13), so the volunteer keeps seeing it as cancelled by the farm.

**Reading signups.** Members read their own signups directly. Two functions give what the screens need that the tables don't allow:
- `my_volunteer_signups(p_limit, p_before_start_at, p_before_id)`: the member's own signups for My volunteering, with each opportunity's title, schedule, status, and token amount, when the farm cancelled it and why (`opportunity_cancelled_at` and `opportunity_cancelled_reason`, decided 2026-11-17), and the farm's name, city, state, time zone, and `farm_public_id` (for §6.25, added 2026-12-09), including opportunities that have since stopped, started, or been cancelled, and the signup's `terms_version`, `terms_accepted_at`, and `decided_at`. Its `token_amt` is the accepted version's amount, which is what completing credits. Withdrawn signups are left out. Latest start first, one page at a time (§2.3): `p_limit` is 1 to 100, 50 by default; for the next page, pass the last row's `start_at` and signup `id`, both or neither. Other callers get nothing. Errors: `VALIDATION_FAILED` for a page size outside 1 to 100, or half a cursor.
- `opportunity_volunteers(p_opportunity_id)`: for the owning farm only, each volunteer's name and signup status, the terms version they accepted and when, and when the farm decided, in sign-up order, and nothing else about them (decided 2026-11-15). Volunteers who withdrew aren't listed. Not paged, since an opportunity has at most 500 spots. Errors: `FORBIDDEN` for anyone but the owning farm, also for an unknown opportunity.

### 6.6 Verify volunteer completion

**RPC:** `verify_volunteer_completion(p_signup_id, p_outcome, p_reason)` (decided 2026-11-15 and 2026-11-16)

- Access: the farm that owns the related opportunity, on an active signup, from the opportunity's start onward, with no deadline. Nothing completes or fails by itself.
- Outcome is `complete` or `incomplete`. Incomplete requires a reason of at most 500 characters, which the volunteer sees.
- **One final decision** (iteration plan 3C, decided 2026-11-17): complete and incomplete are both final. Neither can be changed to the other, even by SQL, so a wrong decision can't be fixed in the app. The signup records when the farm decided and which account did (`decided_at` and `decided_by`).
- Complete updates the signup and inserts its credit atomically, in the posting farm's tokens, even when that's zero. The amount is the token amount of the terms version the member accepted when joining (§6.4; iteration plan 3D), from the server-side records, never the request body.
- Incomplete credits nothing.
- A repeated request returns the signup unchanged and never credits twice; the unique ledger constraint is the backstop. A different reason for a signup already marked incomplete is refused.
- Two requests for the same signup are serialized by a row lock.
- Returns the signup.
- Errors: `VALIDATION_FAILED` for another outcome, or a missing or long reason; `FORBIDDEN` for anyone but the owning farm, also for an unknown signup; `INVALID_STATE_TRANSITION` before the start, on a cancelled opportunity (§6.13), for a withdrawn signup, and for one already decided otherwise. The error's message says which, and is written to be shown.

**Reading tokens.** Members read their own ledger rows and balances directly. Two functions give the Wallet what the tables don't allow, since members can't read other farms' rows:
- `my_token_balances()`: the member's balance at each farm they have tokens or history with, with the farm's public ID, name, city, and state, including farms that have since unlisted. By farm name; not paged, as there's one row per farm.
- `my_token_history(p_limit, p_before_created_at, p_before_id)`: the member's ledger rows, newest first, each with its farm and, for a credit, its opportunity's title; for an exchange, its product, quantity, and when the farm handed it over (`handed_over_at`, null while it waits; §6.23). One page at a time (§2.3): `p_limit` is 1 to 100, 50 by default; for the next page, pass the last row's `created_at` and `id`, both or neither. Errors: `VALIDATION_FAILED` for a page size outside 1 to 100, or half a cursor.

`my_volunteer_signups()` (§6.5) also gives each completed signup's `tokens_earned`, from its credit.

### 6.7 Revoke or expire a badge, and its records

**RPC:** `revoke_badge(p_badge_id, p_reason)`

- Access: administrator only. There's no screen yet; the admin service's `revokeBadge()` calls it by the badge's public ID.
- Validates that the badge isn't already revoked, and that a reason is given. An expired badge can still be revoked.
- Sets `status` to `revoked`, `revoked_at`, and `revoked_reason` ([data model](data-model.md#badges)); badges are not deleted. The reason is never shown publicly.
- Records the change in the badge's status history, with the administrator, the reason, and when (iteration plan 4C, decided 2026-11-17).
- The farm can earn the badge type again, but approvals decided before the revocation don't count, so it resubmits.

**RPC:** `expire_badge(p_badge_id, p_reason)` (decided 2026-11-17, for the iteration plan's 4C)

- Access: administrator only, through the admin service's `expireBadge()`.
- Ends a valid badge early, with a required reason: `expires_at` moves to now, so it verifies as expired, not revoked. Recorded in the status history like a revocation.
- As with revoking, approvals decided before it don't count toward the type, so the farm resubmits.
- Errors: `FORBIDDEN` for anyone but an administrator, also for an unknown badge; `VALIDATION_FAILED` without a reason; `INVALID_STATE_TRANSITION` for a revoked badge or one that has already expired.

**A manual status change's date** is when the administrator makes it; there's no separate effective date to enter (decided 2026-11-17).

**RPC:** `badge_status_history(p_public_id)`: a badge's manual changes, newest first, each with the status before and after, the reason, when it took effect, and the administrator's name. Administrators only; `FORBIDDEN` otherwise, also for an unknown badge.

**RPC:** `badge_approvals(p_public_id)` (iteration plan 4B, decided 2026-11-17): each criterion a badge was issued or last renewed for, at the version approved, with when it was approved and the approving reviewer's name. For the badge's own farm and administrators only (`FORBIDDEN` otherwise). Public verification (§5.2) still names no reviewer.

### 6.8 Exchange tokens for a product

**RPC:** `exchange_tokens_for_product(p_product_public_id, p_quantity, p_token_value, p_request_id)`

Redeeming is instant (decided 2026-12-08): the member redeems a product for themselves from the farm's wallet, and the tokens are spent at once. The farm doesn't record or approve it; it hands the product over later and marks it handed over (§6.23).

- Access: community members only, for themselves. Farms, reviewers, administrators, and signed-out callers are refused.
- The product is named by its `public_id` (§5.1, §6.24). Its farm must be approved; it may have unlisted, so tokens can still be spent there.
- `p_token_value` is the price the member was shown. If the farm has changed it since, nothing is spent and the error gives the new price.
- Inserts one negative entry in `token_transactions` for `p_quantity` units of the product, in the tokens of the product's farm. See the [data model](data-model.md#token_transactions) for the row rules. The charged amount is the server-side product's `token_value` times `p_quantity`, never an amount from the request. `p_quantity` must be at least one; the app always sends one.
- Refuses a product that's sold out: marked by the farm, or with fewer left than asked for. When the product has a quantity, lowers it in the same transaction ([data model](data-model.md#products)). Redemptions of one product wait for each other, so two members can't both get the last one.
- Locks the member's balance at that farm and refuses the exchange if it would bring the balance below zero, so concurrent exchanges can't overspend. The error says how many more tokens are needed.
- The unique `request_id` makes a repeated request return the first exchange without spending again. The app makes one per opening of the redeem sheet and sends the same one when the member tries again. A request ID already used by another member or for another kind of row is refused.
- Returns the exchange's ID, its (negative) amount, the member's balance at the farm afterwards, and when.
- Errors: `FORBIDDEN` for anyone but a community member; `VALIDATION_FAILED` for a quantity below one, a missing price or request ID, or a request ID already used; `NOT_FOUND` for an unknown product or one whose farm isn't approved; `CAPACITY_REACHED` when it's sold out, without saying how many are left; `INVALID_STATE_TRANSITION` when the balance is too low, with how many more tokens are needed; `CONFLICT` when the price has changed, with the new price.
- A redeemed product can't be deleted, since the ledger refers to it; the farm can mark it sold out instead. There's no undo yet ([remaining work plan](plans/remaining-work-plan.md), Decisions needed first).

### 6.9 Correct a token transaction

**Proposed RPC:** `correct_token_transaction(p_transaction_id, p_amount, p_request_id)`

- Access: administrator only. No reason is required for now.
- Inserts one correction entry in `token_transactions` that references `p_transaction_id`. See the [data model](data-model.md#token_transactions) for the row rules.
- The profile and farm come from the corrected row, never the request. `p_amount` is the administrator's positive or negative adjustment and must not be zero.
- Locks the member's balance at that farm and rejects the correction if it would bring the balance below zero.
- The unique `request_id` makes a repeated request return the existing correction without applying it again.

### 6.10 Invite a reviewer or administrator

**Proposed Edge Function:** `invite-user`. It's an Edge Function because Supabase's admin invitation functions need the secret key, which never leaves the server. The invitation record is defined in the [data model](data-model.md#invitations).

Request:

```json
{ "email": "person@example.com", "role": "reviewer", "name": "Pat Example", "delivery": "email" }
```

`delivery` is `email`, the default, to have Supabase email the invitation, or `link` to have the link returned for the administrator to send themselves. It's one or the other: Supabase keeps one live link per invitee, so a new link cancels the last one (decided 2026-11-08; the link option covers addresses the project can't email yet).

- Access: administrator only. The function checks the caller's session and reads their role from their profile, never from the request.
- Validates the email, a role of `reviewer` or `admin`, a non-blank name, and a `delivery` of `email` or `link`.
- Calls a server-only database function, `prepare_invitation`, which normalizes the email to lowercase and, in one transaction:
  - rejects the request with `CONFLICT` if the email has a pending invitation, or an account other than an expired or revoked, never-accepted invitation;
  - otherwise creates the `invitations` row, or, for an expired or revoked invitation (or an accepted one whose account has since been deleted), updates it with the new role, name, sender, and an `expires_at` 24 hours from now, clearing `revoked_at`. For a re-send, it also gives the existing login its profile's role and name, because the sign-up trigger doesn't run again.
- Calls Supabase with a redirect to the app's accept-invitation screen and the invitation's id as user metadata (`invitation_id`), which the sign-up trigger checks: `auth.admin.inviteUserByEmail` for `email`, which emails the invitation link through the project's email settings ([dependencies.md](dependencies.md)), or `auth.admin.generateLink` with type `invite` for `link`, which creates the same link without emailing it. Either way, Supabase creates the `auth.users` row, or reuses the never-used one on a re-send (the previous link stops working), and the sign-up trigger creates the profile with the invitation's role and name, and no consent.
- If Supabase doesn't send the email or create the link, the function reverts the `invitations` row so the email isn't blocked for 24 hours.
- Returns `{ "status": "sent" }` for `email`; the link goes only to the invitee's inbox. For `link`, returns `{ "status": "link_created", "invite_link": "…" }` to the sending administrator only, who passes it on privately. The link signs in whoever opens it, so it must not be logged or stored.
- Errors: `FORBIDDEN`; `VALIDATION_FAILED`, also when the project can't email that address yet (Supabase's built-in email server reaches only the project's team), with a message suggesting a link instead; `CONFLICT`, also for an address Supabase already counts as confirmed, such as an invitee who opened their link but never set a password; `RATE_LIMITED` (retryable) when Supabase's email limit is reached; and `UNAVAILABLE` (retryable).

**Revoking a pending invitation** (admin and volunteering plan entry 8.3; iteration plan Global and 1C; decided 2026-11-17). Request: `{ "action": "revoke", "invitationId": "uuid" }`, administrators only, through the invitation service's `revokeInvitation()`.
- Calls a server-only database function, `revoke_invitation`, which, in one transaction, checks the caller is an administrator and the invitation is pending, deletes the invitee's profile, so they lose the role at once, and sets `revoked_at`. The audit log records both against the administrator. It returns the invitee's login.
- Then deletes that login through Supabase's admin API (`auth.admin.deleteUser`), so the link stops working. A login already gone counts as done. This order, rather than deleting the login first, means an invitee who finishes accepting at that moment can't have an accepted account deleted (decided 2026-11-17).
- The invitation is kept, as revoked, and the email can be invited again.
- Revoking again is safe: it finishes deleting a login that wasn't deleted the first time.
- Only a pending invitation can be revoked; an expired one already grants nothing. If the invitee has records that must be kept, such as a review decision, deleting their profile fails and nothing changes.
- Returns `{ "status": "revoked" }`.
- Errors: `FORBIDDEN`; `NOT_FOUND` for an unknown invitation; `VALIDATION_FAILED` for a missing or malformed ID; `INVALID_STATE_TRANSITION` for an accepted or expired invitation, or one whose invitee has records to keep, with the reason; `UNAVAILABLE` (retryable), also when the login couldn't be deleted yet, saying to revoke it again.

### 6.11 Accept an invitation

The invitation link goes to Supabase, which checks it and then sends the browser to the app's accept-invitation screen either way. Invitations can't use Supabase's PKCE sign-in flow, so the result arrives in the URL fragment (after `#`):

- **Valid link:** the invitee arrives signed in, with the session in the fragment (`access_token`, `refresh_token`, and `type=invite`). The app stores that session itself, since the Supabase client is set not to read sessions from URLs, shows the name and email from the profile and session (locked), and asks for a password.
- **Expired, used, replaced, or invalid link:** the invitee arrives with an error in the fragment (for example, `error=access_denied&error_code=otp_expired`). The app treats any error as an invalid link and shows an "invalid or expired link" state and tells them to ask an administrator for a new invitation.

Accepting then takes two calls:

1. The client sets the password through Supabase Auth.
2. **Proposed RPC:** `complete_invitation()`. Access: the signed-in invitee. Sets `accepted_at` on the caller's own pending invitation, never a revoked one. Calling it again after success changes nothing.

**Proposed RPC:** `invitation_pending()` returns whether the signed-in user still has to finish accepting an invitation that hasn't been revoked, so the app can keep them on the accept screen until they've set a password. It reveals nothing about anyone else.

The accept screen's address must be in Supabase's list of allowed redirect addresses; otherwise Supabase silently redirects to the Site URL instead. Supabase's invitation link lasts 24 hours (`otp_expiry`), the same setting used by every Supabase email link.

### 6.12 Approve a farm

An administrator approves a farm after checking that it actually exists (decided 2026-11-11). Until it's approved, the farm can't start or submit evidence, post volunteer opportunities, or list itself ([data model](data-model.md#farms)). Administrators open the approval queue from Needs attention on the admin home.

**RPC:** `farms_awaiting_approval(p_limit, p_after_setup_at, p_after_id)`
- Access: administrator only.
- Returns the farms that have finished setup and aren't approved, oldest first by `setup_at`, then `id`.
- Each row has what the administrator needs to check that the farm exists (decided 2026-11-13): `id`, `farm_name`, `contact_person`, `contact_phone`, `contact_email`, the full address (`address_street`, `address_city`, `address_state`, `address_zip`), `description`, `signed_up_at` (when the account was created), and `setup_at`.
- One page at a time (§2.3): `p_limit` is 1 to 100, 50 by default. For the next page, pass the last row's `setup_at` and `id`, both or neither.
- Errors: `FORBIDDEN`; `VALIDATION_FAILED` for a page size outside 1 to 100, or only half of the cursor.

**RPC:** `approve_farm(p_farm_id)`
- Access: administrator only.
- The farm must have finished setup. Approval is one-way, with no declined state.
- Sets `approval_status`, and records `approved_at` and `approved_by` ([data model](data-model.md#farms)).
- Approving a farm that's already approved changes nothing and returns it, so a retry, or a second administrator approving at the same time, keeps the first approval.
- Returns the farm.
- Errors: `FORBIDDEN`, also for an unknown farm; `INVALID_STATE_TRANSITION` when the farm hasn't finished setup.
- The farm sees its approval the next time it loads its farm. The app loads it at sign-in, and, while the farm is waiting, again whenever the farm dashboard comes into view or the app returns to the foreground, so signing out isn't needed.

### 6.13 A farm's own volunteer opportunities

An approved farm posts, edits, stops and restarts, and deletes its own opportunities directly on `volunteer_opportunities`, under its policies and triggers ([data model](data-model.md#volunteer_opportunities); decided 2026-11-15), and cancels them through a function (decided 2026-11-17). The client's volunteer service wraps them.

- Posting publishes at once. The farm must be approved (`FORBIDDEN` otherwise). The start must be in the future when posting or rescheduling (`VALIDATION_FAILED`).
- While anyone is signed up, the database refuses changing the token amount, the date and times, or the completion requirements, and bringing capacity below the spots taken (`INVALID_STATE_TRANSITION`). The title, description, safety information, accessibility details, and status stay editable.
- Deleting is refused once anyone has ever signed up (`INVALID_STATE_TRANSITION`); the farm stops accepting volunteers, or cancels it, instead.
- A cancelled opportunity can't be changed at all: not edited, reopened, or marked (`INVALID_STATE_TRANSITION`). Deleting one is still allowed only if nobody ever signed up.

The farm screens (GLE-178) call these services from the dashboard and shared Create/Manage form. Schedule input uses the farm's saved zone; unchanged instants survive edits. See [Flows 9 and 10](design/user-flows.md#flow-9-post-a-volunteer-opportunity) for UI behavior.

**RPC:** `my_volunteer_opportunities(p_limit, p_before_start_at, p_before_id)`
- Access: the signed-in farm's own opportunities. Other signed-in callers get none, and signed-out callers are refused.
- Latest start first, by `start_at`, then `id`. One page at a time (§2.3): `p_limit` is 1 to 100, 50 by default. For the next page, pass the last row's `start_at` and `id`, both or neither.
- Each row has the opportunity's columns, including `cancelled_at`, `cancelled_reason`, and `terms_version`, the current terms version (§6.4), and, from the signups the farm can't read itself: `spots_taken` (signed up or complete), `terms_locked` (anyone signed up), and `deletable` (nobody ever signed up).
- Errors: `VALIDATION_FAILED` for a page size outside 1 to 100, or half a cursor.

**RPC:** `cancel_volunteer_opportunity(p_opportunity_id, p_reason)` (decided 2026-11-17, for the iteration plan's 3A)
- Access: the owning farm, once approved, before the opportunity starts. It's meant for an opportunity people have signed up for, which can't be deleted, but works on any.
- `p_reason` is optional, trimmed, and at most 500 characters. The volunteers see it.
- Sets `cancelled_at` and the reason, and stops accepting volunteers, in one change. It's final: there's no undo, and the opportunity can't be edited or reopened afterwards.
- Its signups are kept as they were. Nobody can join or withdraw, and the farm can't mark anyone complete or incomplete, so no tokens are credited for it (§6.4 to §6.6). Volunteers see it under My volunteering as cancelled by the farm, with the reason (§6.5).
- Locks the opportunity, so a join in progress (§6.4) finishes first, and a later one is refused.
- Cancelling again returns the opportunity unchanged, whatever the reason.
- Returns the opportunity.
- Errors: `VALIDATION_FAILED` for a reason over 500 characters; `FORBIDDEN` for anyone but the owning, approved farm, also for an unknown opportunity; `INVALID_STATE_TRANSITION` once it has started.

### 6.14 Manage criteria

Administrators only (§8); reviewers have the read-only Criteria screen. Decided 2026-11-15 and simplified 2026-11-16: a criterion can be edited until a farm starts a submission for it, counting an unsubmitted draft, since a draft already holds answers to its fields. After that it can only be turned on or off. Versions, the answered-field rules, the badge type lock, and deleting come later.

**RPC:** `save_criterion(p_criterion_id, p_badge_type_id, p_name, p_description, p_rubric, p_fields)`
- Saves a criterion and its fields together, so it's never left half-saved. Returns the criterion's ID.
- With no ID, it adds a criterion, inactive until it's turned on: a draft. With an ID, it replaces that criterion's details and fields.
- `p_fields` is a JSON list of `{label, field_type, required, help_text}`, in display order; positions come from the order. `required` defaults to true, and blank text is saved as empty.
- An active criterion keeps a rubric and at least one field.
- Errors: `FORBIDDEN` for anyone but an administrator, also for an unknown criterion; `VALIDATION_FAILED` for an unknown badge type, a blank name or label, a field without a type or with one other than image, file, date, or text, fields that aren't a list, or an active criterion left without a rubric or field; `INVALID_STATE_TRANSITION` once a farm has started a submission for it.

**RPC:** `set_criterion_active(p_criterion_id, p_active)`
- Turns a criterion on or off, whether or not farms have submitted for it. Turning on needs a rubric and at least one evidence field. Repeating it changes nothing, and the version doesn't change. Returns the criterion's ID.
- Turning a criterion off keeps farms' drafts, which can't be submitted (§6.2); submissions waiting for review can still be decided (§6.3); and its approvals stop counting toward a badge.
- Errors: `FORBIDDEN` as above; `VALIDATION_FAILED` when turning on without a rubric or field, with a message that says which.

**RPC:** `admin_criteria(p_criterion_id)`
- Every criterion, active or not, with its fields in order and `has_submissions`: whether any farm has started a submission for it. Administrators can't read farms' drafts, so they can't work this out themselves.
- The list shows "Draft" for an inactive criterion without submissions and "Inactive" for one with.
- `p_criterion_id` gives one criterion. By badge type, then name. Not paged, since there's a handful per badge type.
- Errors: `FORBIDDEN` for anyone but an administrator.

### 6.15 Manage badge types

Administrators only (§8). Decided 2026-11-15 and simplified 2026-11-16: reordering and deleting come later, and a type is turned off, never deleted.

**RPC:** `save_badge_type(p_badge_type_id, p_name, p_description, p_icon, p_duration_months)`
- With no ID, it adds a badge type, after the others, turned off until it's turned on, like a new criterion. With an ID, it edits that type's name, description, icon, and duration. Returns the badge type's ID.
- Adds are serialized, so two administrators adding at once can't take the same position.
- A changed duration applies from the next issue or renewal: badges already issued keep their expiry date. The duration also decides how recent an approval must be to count, so a change can alter farms' progress straight away; the screen asks the administrator to confirm (entry 2.4).
- Errors: `FORBIDDEN` for anyone but an administrator, also for an unknown type; `CONFLICT` for a name another type has; `VALIDATION_FAILED` for a blank name, an icon other than `soil`, `cover`, `leaf`, `water`, `flower`, or `community`, or a duration under a month.

**RPC:** `set_badge_type_active(p_badge_type_id, p_active)`
- Turns a badge type on or off. An inactive type can't be earned and isn't shown to farms; its issued badges still verify (§5.2). Repeating it changes nothing. Returns the badge type's ID.
- Errors: `FORBIDDEN` as above.

Administrators read every type, on or off, from `badge_types` directly.

### 6.16 List farms for administrators

**RPC:** `admin_farms(p_limit, p_after_name, p_after_id)`
- Access: administrators only. Other roles keep the existing farm-table policies and cannot use this function to read another farm.
- Lists every farm by `farm_name`, then `id`, including farms still in setup, waiting for approval, approved but unlisted, and listed.
- Returns the private details used on the administrator's farm page: the farm and public IDs, name, description, setup and sign-up times, approval and listing state, approval time, contact details, full address, and time zone. It does not return the profile ID or which administrator approved the farm.
- One page at a time (§2.3): `p_limit` is 1 to 100, 50 by default. For the next page, pass the last row's exact `farm_name` and `id`, both or neither.
- Errors: `FORBIDDEN` for anyone but an administrator; `VALIDATION_FAILED` for a page size outside 1 to 100 or half a cursor.

The admin service reads a selected farm's badges directly under the existing administrator badge policy, newest first. It presents each as valid, expired, or revoked without exposing the stored revocation reason.

### 6.17 Read the audit log

Administrators only (§8). Decided 2026-11-17 ([audit log plan](plans/audit-log-plan.md) step 2): every change in the log is available, narrowed by filters.

**RPC:** `admin_audit_events(p_types, p_search, p_from, p_to, p_limit, p_before_at, p_before_id, p_event_id)`
- Returns events, newest first. An event is what one user did to one thing in one transaction. A review decision and the submission status it sets are one event; the badge it issues is another, at the same moment.
- Each event has one type: `accounts`, `invitations`, `farms`, `products`, `criteria` (criteria, their evidence fields, and badge types), `evidence` (submissions and their answers, outside a review), `reviews`, `badges`, `volunteering` (opportunities and signups), or `tokens`.
- Each event returns:
  - its ID, type, and time;
  - who acted: their ID, current name, and role. A change with no user has no ID, and a deleted account has no name, for the screen to show "Deleted user";
  - what it's about: its kind, ID, and name, and its farm and volunteer where it has them. A deleted farm, product, or other record keeps the name the log last recorded;
  - every row it changed, with each changed field before and after. IDs and the database's own timestamps are left out.
- **Private values are never returned,** only that they changed: evidence answers, captions, file paths, and summaries; contact phone and email; street addresses; and invitees' emails.
- Filters:
  - `p_types`, one or more types; none, or an empty list, for every type, draft answer saves included;
  - `p_search`, up to 100 characters, matched without regard to case against who acted, the subject, its farm, and its volunteer;
  - `p_from`, included, and `p_to`, excluded.
  - `p_event_id` gives one event, for Log Detail.
- One page at a time (§2.3): `p_limit` is 1 to 101, 20 by default. For the next page, pass the last event's exact `occurred_at` and `event_id` as `p_before_at` and `p_before_id`, both or neither. `total_count` counts every event the filters match.
- Errors: `FORBIDDEN` for anyone but an administrator; `VALIDATION_FAILED` for an unknown type, a limit outside 1 to 101, a longer search, a range that ends before it starts, or half a cursor.

The audit service words each event's title from what it changed, such as "Farm approved" or "Volunteer marked complete", and names its fields for people.

### 6.18 List users for administrators

Administrators only (§8), for the Users tab (admin and volunteering plan entry 8.1; decided 2026-11-17). Email addresses come from Supabase's account table and the invitations, neither of which the app can read; this function gives them to administrators only.

**RPC:** `admin_users(p_search, p_role, p_status, p_limit, p_after_name, p_after_id)`
- **One row per account, and one per invitation not yet accepted.** Sending an invitation creates the invitee's login and profile at once, so an account whose invitation is still open shows that invitation's status. Every other account is `active`. An open invitation whose login no longer exists still gets a row, for re-sending; an accepted invitation whose account was deleted gets none.
- Each row has:
  - `id`: the profile's ID, or the invitation's when it has no login; `profile_id`, null in that case; and `invitation_id`, the account's invitation if it had one;
  - `name`: the farm's name for a farm account (decided 2026-11-17), otherwise the person's; `person_name`, the person's own name, a farm account's contact person; and `farm_name`;
  - `farm_id`: a farm account's farm, so the Users tab can open its badges (entry 9.2; added 2026-11-18); null for every other row, and for a farm account that hasn't started setup;
  - `email`, in lowercase; `role`; and `status`: `active`, `disabled` (a reviewer whose access is turned off, entry 8.4), `invited`, `invitation_expired`, or `revoked` (entry 8.3; a revoked invitation has no account, since revoking deleted it);
  - `since`: when the account was made; for an open invitation, when it was last sent; for a revoked one, when it was revoked;
  - `total_count`: how many rows the search and filters match, whatever the page.
- Nothing else about anyone: no farm address, contact details, or other private fields.
- Filters: `p_search`, up to 100 characters, matched without regard to case against the person's name, the farm's name, and the email; `p_role`; and `p_status`.
- By `name`, then `id`. One page at a time (§2.3): `p_limit` is 1 to 101, 11 by default. For the next page, pass the last row's `name` and `id`, both or neither. The admin service's `listUsers()` shows 10 a page.
- Errors: `FORBIDDEN` for anyone but an administrator; `VALIDATION_FAILED` for an unknown status, a longer search, a limit outside 1 to 101, or half a cursor.

### 6.19 Turn a reviewer's access off or on

Administrators only (§8), for the Users tab (admin and volunteering plan entry 8.4; iteration plan 1D, "an administrator can disable reviewer access", and 2B, "only an active reviewer"; decided 2026-11-15 and 2026-11-17).

**RPC:** `set_reviewer_access(p_profile_id, p_enabled)`
- **Off:** sets `profiles.disabled_at`. The reviewer can still sign in, but can't start, release, or decide a review, and reads no submissions, their answers or files, review decisions, farm details, or review holders (§6.3), so they have no queue. Their reviews in progress are released in the same transaction, back to the queue; their finished decisions are untouched.
- **On:** clears `disabled_at`, restoring all of that.
- Only an accepted reviewer: other roles are refused, and a reviewer whose invitation is still open is revoked instead (§6.10).
- Repeating either changes nothing. The audit log records both, and each review released, against the administrator.
- Returns `disabled_at` (null once on) and `released_reviews`, how many reviews in progress turning access off released.
- A reviewer starting or deciding a review at that moment holds their profile, so turning them off waits, then releases what they started.
- The admin service's `setReviewerAccess()` wraps it; the profile service's `getMyReviewerAccess()` tells the signed-in reviewer whether their access is off, from their own profile.
- Errors: `FORBIDDEN` for anyone but an administrator; `NOT_FOUND` for an unknown account; `VALIDATION_FAILED` for an account that isn't a reviewer; `INVALID_STATE_TRANSITION` for a reviewer who hasn't accepted their invitation, with the reason.
### 6.20 Volunteer opportunity change notifications

Community members receive durable in-app notifications when a farm changes an opportunity for which they still have a `signed_up` signup. One farm save creates one notice per recipient and names all changed user-facing fields; cancellation has its own kind and includes the farm's optional reason. Withdrawn volunteers are excluded. Delivery is in-app only: no email, SMS, or push provider is introduced by GLE-191.

- `my_notifications(p_limit, p_before_created_at, p_before_id)`: newest first, 20 by default and 1 to 100. The exact `created_at` and `id` of the last shown row form the next cursor, both or neither. Returns the opportunity ID, kind, safe title and message, changed fields, creation time, and read time.
- `unread_notification_count()`: the signed-in member's unread total, used by the community home bell.
- `mark_notification_read(p_notification_id)`: sets the recipient's notification read time once and returns it; repeating the call is safe. Another member cannot reveal or mark it.
- `mark_all_notifications_read()`: marks every unread notification for the signed-in member and returns the number changed.
- Access: community members only. Farms, reviewers, administrators, and signed-out callers are refused. Direct table writes are never granted.
- Errors: `FORBIDDEN` for the wrong role, an unknown notification, or another member's notification; `VALIDATION_FAILED` for a page size outside 1 to 100 or half a cursor.

### 6.21 Place a farm on the map

A farm's point ([data model](data-model.md#farms)) is private, like its street address. The farm reads its own `latitude`, `longitude`, `location_source`, `location_precision`, `show_exact_location`, and `located_at`, and changes only `show_exact_location` directly. Changing the street, city, state, or ZIP clears the point; the app then asks `geocode-farm` (§6.22) for the new one ([farm map plan](plans/farm-map-plan.md)).

**RPC:** `set_farm_location(p_latitude, p_longitude)`
- The signed-in farm places or moves its own pin, for when geocoding found no match or put the pin in the wrong place. Sets `location_source` and `location_precision` to `farm`, rounds to six decimal places, and returns only the new point: `latitude`, `longitude`, `location_source`, `location_precision`, and `located_at`. It never returns the farm's whole row, which holds `approved_by` (2026-12-04).
- Only points in the United States, with its states and Puerto Rico (latitude 18 to 72, longitude -180 to -65).
- Geocoding never replaces a pin the farm placed, until the address changes.
- Errors: `FORBIDDEN` for anyone but a farm; `VALIDATION_FAILED` for a missing coordinate or a point outside the United States; `INVALID_STATE_TRANSITION` for a farm account that hasn't started setup.

### 6.22 Geocode a farm's address

**Edge Function:** `geocode-farm` (`supabase/functions/geocode-farm`). It looks the address up with the US Census Geocoder, which needs no key and whose results may be stored, and saves the point through `record_farm_geocode()`, which only the server may call. A point is saved only for the address that was looked up, so a slow lookup can't put a farm at an old address, and never over the farm's own pin.

- **A farm calls it** (`POST`, with its session) after saving its address. Responses:
  - `{ "status": "matched", "location": { "latitude", "longitude", "precision": "address" }, "matchedAddress" }`: the point is saved; `matchedAddress` is the address as the geocoder matched it (a corrected ZIP code, say), for the farm to confirm on the map;
  - `{ "status": "not_found" }`: no match; the attempt is recorded, and the farm can place its pin (§6.21).
  - Errors: `AUTH_REQUIRED`; `FORBIDDEN` for anyone but a farm; `INVALID_STATE_TRANSITION` for a farm account with no farm; `VALIDATION_FAILED` for an address not filled in; `CONFLICT` when the address or pin changed during the lookup; `UNAVAILABLE` (retryable) when the geocoder can't be reached. A geocoding failure never blocks saving the address.
- **The hourly job** calls it with the server's key: `request_farm_geocoding()`, scheduled at 41 minutes past each hour, reads the project's address and key from Vault, as `request_evidence_cleanup()` does, and does nothing until they're set. It geocodes up to 20 farms that finished setup but have no point (`farms_needing_location()`, server only), one at a time: those never tried first, and an unmatched address at most once a day. It responds with counts only.

### 6.23 A farm's redemptions

The farm sees the redemptions of its products and marks each one handed over when the member collects it (decided 2026-12-08). Handing over is recorded in `redemption_handovers` ([data model](data-model.md#redemption_handovers)), since ledger rows never change. Farms still can't read the ledger or balances.

- `farm_redemptions(p_waiting, p_limit, p_before_created_at, p_before_id)`: the signed-in farm's redemptions, those waiting for pickup (`p_waiting` true) or those handed over (false). Each has its exchange ID, the member's name, the product's name, the quantity, when it was redeemed, and when it was handed over (null while it waits); never the member's balance. Newest first, one page at a time (§2.3): `p_limit` is 1 to 100, 50 by default; for the next page, pass the last row's `created_at` and exchange ID, both or neither. Anyone but a farm gets nothing.
- `mark_redemption_handed_over(p_exchange_id)`: marks one of the farm's redemptions handed over and returns when. Repeating it returns the first time.
- Errors: `VALIDATION_FAILED` for no choice of waiting, a page size outside 1 to 100, or half a cursor; `FORBIDDEN` for a redemption that isn't the farm's. There's no undo yet ([remaining work plan](plans/remaining-work-plan.md), Decisions needed first).
- The member's history (`my_token_history()`, §6.6) gives each exchange's `handed_over_at`, so the wallet shows it as waiting for pickup or collected.

### 6.24 A farm's products in the member's wallet

**RPC:** `farm_wallet_products(p_farm_public_id)`

The products a member can redeem at a farm, for that farm's wallet (decided 2026-12-08). Unlike farm browsing (§5.1), it works while the farm is unlisted, so a member can spend tokens they already have there.

- Access: a community member with tokens or history at the farm, while the farm is approved. Anyone else gets nothing.
- Each product has its `public_id`, name, description, category, token value, and `sold_out`, as in §5.1; never how many are left. Sorted by name.

### 6.25 Where to find and reach a farm

**RPC:** `farm_visit_details(p_farm_public_id)` (decided 2026-12-09)

Farm browsing shows only a farm's city and state (§5.1), but a member who has signed up to volunteer, or has redeemed something to pick up, has to find the farm and be able to reach it. This gives those members, and only them, the farm's street address and contact details.

- Access: a community member with either:
  - an open signup at the farm: signed up, not withdrawn, not yet marked complete or incomplete, on an opportunity the farm hasn't cancelled. That includes one that has ended and is waiting for the farm to confirm it; or
  - a redemption at the farm waiting for pickup: an exchange with no hand-over (§6.23).

  Anyone else gets nothing, including farms, reviewers, and administrators, who have the farm's page (§6.16). Neither approval nor listing is checked: a farm with signups or redemptions has been approved, and one that unlists still has visitors. Signed-out callers can't call it.
- Returns one row: `farm_name`, `contact_person`, `contact_phone`, `contact_email`, `address_street`, `address_city`, `address_state`, `address_zip`, `latitude`, and `longitude`. The point is the farm's exact one, whatever `show_exact_location` says, since these members see the street address anyway, but only when it's the farm's own pin or matched its street address. A point that matched only the ZIP code is left out (null), so directions use the address.
- Access ends when nothing is open: once the member withdraws, the farm decides the signup or cancels the opportunity, and every redemption there has been handed over.
- The member's signup page shows it as "Where to go", and the farm's wallet as "Where to pick up" while a redemption waits. "Get directions" opens the device's maps app (Apple Maps on iOS, Google Maps elsewhere) with the point or the address; the phone and email open the phone and email apps. Farm settings tells farms who sees these details.
- Reads aren't audited, like the other read functions.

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

The function authenticates the caller, verifies ownership and that the submission is `draft` or `needs_clarification`, verifies that the evidence field belongs to the submission's criterion and that `file_kind` matches its type (`jpeg` for `image` fields, `pdf` for `file` fields), rejects a `size_bytes` over 10 MB and the request if the field already holds 5 files, creates an `upload_id`, and returns a signed upload token for `{profile_id}/{upload_id}` in the staging bucket.

Response:

```json
{
  "upload_id": "uuid",
  "path": "{profile_id}/{upload_id}",
  "token": "signed upload token",
  "expires_at": "2026-10-11T14:00:00Z"
}
```

The app uploads the file with Supabase Storage's `uploadToSignedUrl(path, token, file)` on the `evidence-staging` bucket, which builds the address from the app's own Supabase URL. (A full URL from the function would carry the address the function reaches Supabase by, which locally is an internal Docker address.) The token lasts two hours, Supabase's fixed lifetime for upload links ([dependencies.md](dependencies.md)). Like a signed URL, it's sensitive and must not be logged or persisted beyond the upload attempt.

Errors: `AUTH_REQUIRED`; `FORBIDDEN` for anyone but the owning farm, including a missing submission; `VALIDATION_FAILED` for malformed details or a field that doesn't take files; `FILE_REJECTED` for a `file_kind` the field doesn't take or a file over 10 MB; `INVALID_STATE_TRANSITION` once the submission isn't editable; `CAPACITY_REACHED` when the field holds 5 files; `UNAVAILABLE` (retryable) otherwise.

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
- PDF documents only, no larger than 10 MB;
- the evidence field's type (`image` takes JPEG, `file` takes PDF); and
- at most 5 files per field.

An accepted file is moved to `{farm_id}/{evidence_submission_id}/{evidence_field_id}/{upload_id}.{ext}` in the private final bucket. The field folder path is associated with `evidence_submission_fields`. The staging object is deleted after success. A rejected file is deleted from staging and returns `FILE_REJECTED` without revealing storage internals.

Response:

```json
{
  "upload_id": "uuid",
  "file_kind": "jpeg"
}
```

Finalizing an upload that's already stored returns the same response, even after the farm has submitted, so a retry is safe. The database checks the submission's state and the 5-file cap again at the moment the file is stored, so a file that arrives after the farm submits, or after the field fills up, is refused even if the earlier checks passed. Errors: those of §7.1, plus `NOT_FOUND` for an upload that was never sent to staging. The staging file is deleted on every refusal except `UNAVAILABLE`, which can be retried.

Staging uploads are deleted 24 hours after they're written, finalized or not, so an upload left that long reports `NOT_FOUND` and has to be prepared again. An hourly job deletes them, along with final-bucket files whose submission no longer exists ([architecture.md §6.2](architecture.md#62-evidence-submission-and-review)).

Removing a file is in §7.4.

### 7.3 Download evidence

Files are viewed through short-lived signed links that the app requests from Supabase Storage with the user's own session. The final bucket stays private, and Storage checks its read rule against the file's submission on every link request: a farm may open only its own evidence, and reviewers and administrators the evidence of submissions past draft (§4). Knowing a file's path is not sufficient.

**RPC:** `evidence_files(p_submission_id)` lists the files of a submission that the caller can read, by field and then oldest first:

```json
[
  {
    "evidence_field_id": "uuid",
    "upload_id": "uuid",
    "file_kind": "jpeg",
    "file_path": "{farm_id}/{evidence_submission_id}/{evidence_field_id}/{upload_id}.jpg",
    "size_bytes": 245678,
    "created_at": "2026-10-11T14:00:00Z"
  }
]
```

It runs with the caller's own access, so a caller who can't read the submission gets no rows rather than an error. `file_path` is for requesting a link, not for showing to people (§2.2). `size_bytes` can be null, although the generated type says otherwise.

The app then calls Storage's `createSignedUrls(paths, 300)` on the `evidence` bucket, so each link lasts five minutes ([security.md](security.md)). The app sets that lifetime: Storage doesn't cap it, but a longer link would only reach a file its requester can already download. Like upload tokens, signed links must not be logged or persisted.

### 7.4 Remove a file

**Proposed Edge Function:** `evidence-upload/remove`

Request:

```json
{
  "upload_id": "uuid",
  "evidence_submission_id": "uuid",
  "evidence_field_id": "uuid"
}
```

While the submission is `draft` or `needs_clarification`, the owning farm can remove one of its files from a field. The function checks the caller and the submission as the farm, takes the file's path from the submission's records rather than the request, and deletes the file from the final bucket through Storage with the server's key. Removing a required field's last file makes the field unanswered again (§6.2).

Response:

```json
{
  "upload_id": "uuid"
}
```

Removing a file that's already gone returns the same response, even after the farm has submitted, so a retry is safe. The database checks the submission's state again at the moment the file is deleted, locking the submission as submitting does, so a removal during a submit either finishes first, and the submit sees the field without the file, or is refused. Once submitted, nobody can remove or move a file, whoever asks; a deleted farm's files can still be cleared. Errors: `AUTH_REQUIRED`; `FORBIDDEN` for anyone but the owning farm, including a missing submission; `VALIDATION_FAILED` for malformed details or a field that doesn't take files; `INVALID_STATE_TRANSITION` once the submission isn't editable; `UNAVAILABLE` (retryable) otherwise.

## 8. Authorization matrix

`Own` means the authenticated profile owns the record directly or through the documented farm/opportunity/submission relationship.

| Capability | Anonymous | Community member | Farm | Reviewer | Administrator |
|---|---:|---:|---:|---:|---:|
| Verify a badge | Yes | Yes | Yes | Yes | Yes |
| Browse approved, listed farms (for now) | No | Yes | No | No | No |
| Find volunteer opportunities (for now) | No | Yes | Own only (§6.13) | No | No |
| Read own profile and consent | No | Own | Own | Own | Own |
| Edit own non-role profile fields | No | Own | Own | Own | Own |
| Edit farm products | No | No | Own | No | Program-policy only |
| Turn a farm's listing on or off | No | No | Own, while approved | No | No |
| Read a farm's exact point; place its pin; choose whether it's shown exactly (§6.21) | No | No | Own | No | No |
| Read a farm's street address, contact details, and point (§6.25) | No | With an open signup there or a redemption waiting for pickup | Own (§2.1) | No | Through the farm's page (§6.16) |
| Geocode a farm's address (§6.22) | No | No | Own | No | No (the server's hourly job does it) |
| Approve a farm | No | No | No | No | Yes |
| Create/edit evidence draft | No | No | Own, once approved | No | Program-policy only |
| Post a volunteer opportunity | No | No | Own, once approved | No | No |
| Cancel a volunteer opportunity | No | No | Own, once approved, before it starts | No | No |
| Read private evidence | No | No | Own | Yes, for review, while their access is on | Yes, for program management |
| Record review decision | No | No | No | Yes, while their access is on | No |
| Turn a reviewer's access off or on | No | No | No | No | Yes (§6.19) |
| Issue a badge | No | No | No | Automatically, by the approval that completes a badge type | No |
| Revoke a badge, or expire one early | No | No | No | No | Yes |
| Read a badge's approving reviewers | No | No | Own badges | No | Yes |
| Read a badge's status history | No | No | No | No | Yes |
| Manage badge types, criteria, and rubrics | No | No | No | No | Yes |
| Join/withdraw from opportunity | No | Own | No | No | No |
| Verify volunteer completion | No | No | Own opportunity | No | Program-policy only |
| Read token ledger/balance | No | Own | No | No | Aggregate/reporting only if approved |
| Redeem tokens for a product (§6.8) | No | Own tokens | No | No | No |
| See and hand over redemptions (§6.23) | No | No | Own products | No | No |
| Correct a token transaction | No | No | No | No | Yes |
| Invite reviewer or administrator | No | No | No | No | Yes |
| Revoke a pending invitation | No | No | No | No | Yes (§6.10) |
| List users, with their emails and statuses | No | No | No | No | Yes (§6.18) |
| Change own role | No | No | No | No | No |
| Change another user's role | No | No | No | No | Yes |
| Read raw audit schema | No | No | No | No | No public API access |
| Read audit events | No | No | No | No | Yes, with private values hidden (§6.17) |

## 9. State transitions and invariants

The exact enum vocabulary must be reconciled before migrations and client types are generated. Evidence submission and review states are settled (team decisions, 2026-11-04; [data model](data-model.md#evidence_submissions), §6.2 and §6.3). Regardless of final names, the API must enforce these rules:

- only drafts may be edited by their authors, plus evidence submissions a reviewer has reopened for clarification;
- submission, review, badge issuance/revocation, opportunity publication/closure/cancellation, signup withdrawal, and completion are explicit transitions;
- a cancelled opportunity is final: it can't be edited, reopened, joined, withdrawn from, or marked, and its signups are kept;
- a final review cannot be silently overwritten; a changed ruling requires an auditable follow-up action;
- revoked and expired badges remain verifiable as revoked or expired rather than being deleted. The exception: deleting a farm deletes its badges, which then verify as not found (decided 2026-11-11);
- every manual badge status change is kept, append-only, with its administrator, reason, and date;
- a badge's link to an approved submission always records the review that approved it, and its reviewer;
- a completed signup cannot be credited more than once, and is credited the token amount of the terms version its member accepted;
- a signup keeps the terms version its member accepted, and a version is never changed;
- the farm's complete or incomplete decision is final;
- an exchange spends only the offering farm's tokens, at the product's current price, and cannot bring a balance below zero or a product's quantity below zero;
- opportunity capacity is checked transactionally;
- token and audit rows are append-only, except as deleting an account allows (§3.2), and token mistakes are fixed only by administrator corrections that reference the row they fix; and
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
- `adminService`, for administrator-only operations, starting with farm approval (§6.12)
- `auditService`, for the administrator's audit log (§6.17)

## 11. Interface verification

Automated tests must verify successful behavior and denial behavior. At minimum:

- anonymous callers cannot query private base tables or buckets;
- each role can access only permitted rows and fields;
- one farm cannot access another farm's evidence or signups;
- no caller can assign or change their own privileged role;
- public projections never expose internal IDs, private addresses, profile data, or evidence paths;
- a farm's street address and contact details reach only members with an open signup or a redemption waiting for pickup there, and stop once neither is open (§6.25);
- simultaneous final-capacity signups produce at most the approved number of active signups;
- repeated review, badge, completion, and upload-finalization requests are safe;
- one completed signup yields exactly one initial token credit;
- an exchange is rejected when the balance at the product's farm is too low, the product is sold out, or its price has changed; tokens from another farm are never spent; simultaneous exchanges cannot overspend or take more than are left; and a retried exchange spends only once;
- a farm sees only its own redemptions, without balances, and only it can mark them handed over;
- only administrators can add corrections, a correction cannot bring a balance below zero, and a retried correction applies only once;
- invalid files, forged paths, incorrect field/criterion relationships, and oversize files are rejected and cleaned up; and
- every protected change produces the expected immutable audit record.

Farm account names (2026-11-08): the account holder and farm contact are the
same person. Database triggers synchronize profiles.name and farms.contact_person
in the same transaction when either changes. Missing contact values fall back
to the profile name. Existing nonblank farm contact names take precedence during
migration; signup metadata is historical and is not the current display name.
