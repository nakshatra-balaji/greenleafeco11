# Implementation Plan: Audit Log

**Status:** Done (2026-11-17) on branch `audit-log`, cut from `admin-volunteering`, to be merged back into it. Follow-ups are listed under [Later](#later). It was split out of the [admin and volunteering plan](admin-volunteering-plan.md) on 2026-11-15 to be built last; on 2026-11-17 the project owner decided to start it now, alongside the remaining admin and volunteering screens.

## Goal

Every change to user or farm data is recorded, and an administrator can look through what happened: who did what, to which record, and when (user-flows Flow 18).

## What the specs say

- **The table** is specified in the [data model](../data-model.md#audit_log): append-only, in its own schema that the API can't read, written by a trigger on every table that holds user or farm data.
- **Access:** never through the public API; administrators read it only through a separate restricted interface ([api.md](../api.md) §4 and §8, [security.md](../security.md)).
- **The screens** are designed in Figma: the admin's Audit log tab (`audit-log`) and Log Detail (`log-detail`), with search, a type filter, and a date range. The admin home's Recent activity and `See audit log` belong to this plan too. Empty, loading, and error states aren't designed.
- **Event types in the design:** Evidence Review, Badge Change, Token Transaction, and Volunteer Approval.

## Decided

- **Timing (2026-11-15, changed 2026-11-17):** started now rather than last. The log only records what happens after it exists. Until then, the records that matter most are kept on the rows themselves: who approved a farm and when, who hid a farm and when, and the reason for a revoked badge.
- **Rows, then events (2026-11-17):** the database logs raw row changes, as specified. An administrator-only function turns them into readable events for the screens, so the screens never read raw rows.
- **Changes to the table as specified (2026-11-17):**
  - a row may have no user, for changes made by SQL, by scheduled jobs such as evidence cleanup, or by the seed;
  - each row records which row changed, not only which table, so everything that happened to one farm or badge can be listed;
  - the old and new values are stored as structured data (`jsonb`), not text, so the event function can read them.
- **Deleted farms and members (2026-11-17):** their log rows stay, with the data as it was. Deleting a farm or member deletes its ledger rows ([security.md](../security.md)), but the log keeps the record of them. Events by a deleted account show "Deleted user".
- **Seed data (2026-11-17):** logged like anything else. Steps the seed takes as a signed-in user are recorded as that user; the rest have no user.
- **What's logged and kept:** every table that holds user or farm data, kept indefinitely. Frequent saves, such as draft answers, are shown too (changed 2026-11-17; see step 2).
- **Private data:** the log holds private evidence answers, file paths, and contact details, because it copies whole rows. No application role can read it. Only the event function reads it, and it returns summaries, never answers, file paths, or contact details.

## Who a change is recorded against

| Change | Recorded user |
|---|---|
| Anything done by a signed-in user, directly or through a database function | That user |
| A public sign-up, or the first administrator's | The new account |
| An invitation sent or re-sent, and the invitee's account it creates or updates | The administrator who sent it |
| The invite function undoing an invitation it couldn't send | No user |
| SQL, Supabase Studio, the seed's own steps, and scheduled jobs | No user |

The Supabase sign-up and the invite function don't run as the signed-in user, so `handle_new_user()` and `prepare_invitation()` name the user for the log themselves, and clear it again before they finish. A signed-in user's own identity always comes first, so nothing a user sends can make the log name someone else.

## What's logged

Sixteen tables: `profiles`, `consents`, `invitations`, `farms`, `products`, `criteria`, `evidence_fields`, `evidence_submissions`, `evidence_submission_fields`, `review_decisions`, `badge_types`, `badges`, `badge_submissions`, `volunteer_opportunities`, `volunteer_signups`, and `token_transactions`.

Not logged:
- `state_time_zones`, reference data set only by migration;
- Supabase's own tables (`auth`, `storage`): evidence files' paths are logged with the answers that hold them.

A test fails if a new table in `public` has no log trigger and isn't on this list, so a new table is logged or deliberately left out.

## Steps

### 1. The log and its triggers · Database · **Done (2026-11-17)**

- **As built:**
  - Migration `20261117130000_audit_log.sql`, tested by `audit_log.test.sql` (29 checks). The shape is in the [data model](../data-model.md#audit_log).
  - **Two additions to the decided shape,** for step 2: `transaction_id`, so one action's rows can be shown as one event, and `changed_at` taken at the change itself rather than its transaction's start, so those rows keep their order.
  - **Seeded rows:** a fresh database's log holds the seed's 100 rows. They're all one transaction, since the seed runs as one, so step 2 can't treat a transaction as a single event without care.
  - **Checked:** on a throwaway seeded stack, a sign-up through Supabase's auth API was recorded against the new account, an invitation prepared with the secret key against Ada Admin, and a member renaming themselves through the API against the member. The API refused the audit schema for the secret key and for a signed-in member. Each test was confirmed to fail when the code was broken on purpose: a sign-up's user carried over to later changes, and updates that changed nothing were recorded.
- **Migration:**
  - an `audit` schema, outside the API's exposed schemas, with no access for `anon`, `authenticated`, or `service_role`;
  - `audit.audit_log` and the `audit.audit_action` enum, shaped as decided above, plus the transaction each change belongs to, so one action's several rows can be shown as one event;
  - a trigger function that records the user, the table, the changed row's ID, the action, and the old and new rows, after each insert, update, and delete. An update that changes nothing but `updated_at` isn't recorded;
  - the trigger on each of the sixteen tables. Two tables have two-column keys: an answer is recorded against its submission, and a badge's submission link against its badge;
  - `handle_new_user()` and `prepare_invitation()` replaced, unchanged except for naming the user for the log;
  - append-only: no role can update, delete, or empty the log.
- **Tests (`audit_log.test.sql`):**
  - each table records a create, an update, and a delete, with the right row ID and values;
  - the signed-in user is recorded; a change from SQL has no user; a sign-up is recorded against the new account, and an invitation against its sender, without naming anyone on the next change;
  - an update that changes nothing isn't recorded;
  - deleting a farm keeps its rows, and records its cascaded deletes;
  - the log can't be updated, deleted, or emptied;
  - no API role can use the schema or read the table;
  - every `public` table has the trigger, apart from the exclusions.

### 2. Reading events · Database and services · **Done (2026-11-17)**

- An administrator-only function that turns log rows into events, with search, a type filter, a date range, and paging, and a service for it.
- **As built:**
  - Migration `20261117140000_audit_events.sql`: `admin_audit_events()` ([api.md](../api.md) §6.17), tested by `audit_events.test.sql` (28 checks). `audit-service.ts` (`listAuditEvents()` and `getAuditEvent()`) words each event, tested by `audit-service.test.ts` (64 tests).
  - **An event** is what one user did to one thing in one transaction. A review decision and the submission status it sets are one event, and the badge it issues is a second, at the same moment. This keeps one type, and one colored dot, per event. Confirming a volunteer and the tokens it credits are likewise two events.
  - **Ten types:** Accounts, Invitations, Farms, Products, Criteria and badge types, Evidence, Evidence Review, Badge Change, Volunteering, and Token Transaction. The design's Volunteer Approval became Volunteering, since it also holds opportunities, signups, and withdrawals.
  - **Names:** who acted is shown by their current name, or "Deleted user" once their account is gone, as decided. A deleted farm, product, or other record keeps the name the log last recorded, so its events can still be found and read.
  - **Private values** never leave the database; the function marks them as changed instead. The test checks that an evidence answer and an invitee's email don't appear anywhere in what it returns.
  - **Seed:** the seed's 100 rows read as 43 events, such as sign-ups, Ada's invitation, farm approvals, and reviews approved, rejected, or sent back for clarification.
  - **Checked** through the service on a throwaway seeded stack, signed in as the seeded administrator: three pages held all 49 events once, newest first; a member was refused; type and search filters worked; no contact email or street address came back; and Fern adding, changing, and deleting a product read back as three events by her, with the token value before and after.
  - **Speed:** each request reads every log row in its date range, which is fine at pilot size. A request without a date range reads the whole log.
- **Decided (2026-11-17):** every change in the log is available on the screen, not a chosen few event types. Filters keep it manageable: type, a person or farm, and a date range.
- **Also decided (2026-11-17):**
  - "All types" truly shows everything, draft answer saves included.
  - Events show old and new values, except private ones, which show only that they changed: evidence answers, captions, file paths, and summaries; contact phone and email; street addresses; and invitees' emails.
  - The screen opens on all types for the last 30 days, newest first.
- **Also to settle:** where events link to: the admin's farm page, the submission, and the member's ledger page, all from the admin and volunteering plan.

### 3. Audit log tab, log detail, and Recent activity · Screens · **Done (2026-11-17)**

From the Figma frames. The admin home's Recent activity and `See audit log` use the same function. The frames' sample content predates some decisions, which the screens follow instead: tokens come only from volunteering, not badges, and a badge is issued, not moved from Pending to Issued.

- **Decided (2026-11-17):**
  - Ten events a page, "Showing 1–10 of 142 events", then Load more, as in the frame.
  - The date range is presets: the last 7, 30, or 90 days, or all time. Picking exact dates would need a date picker the app doesn't have.
  - Events link nowhere yet: the admin farm page, an admin view of a submission, and the member ledger don't exist.
  - The six added types take colors from the app's palette ([ui-spec](../design/ui-spec.md)).
- **As built:**
  - `(admin)/audit` is the Audit log tab and `(admin)/audit-event` is Log Detail. `admin-audit-log-view.tsx` and `admin-audit-event-view.tsx` render them, `use-audit-log.ts` loads them, and `audit-format.ts` words them. Tested by `admin-audit-log.test.tsx` (13 tests).
  - **The admin tabs' layout,** with the bottom bar, rather than the frame's older top tabs, so the Audit log tab matches Home and Criteria. The bar's Audit log now works from Home and Criteria too.
  - **Search** waits until typing pauses. The type and date range pills open the same choice sheet as the reviewer queue's filters.
  - **Cards** show the type's dot and name, the time, who acted and what happened, then what it's about, its farm, and its volunteer.
  - **Log Detail** keeps the frame's event type, timestamp, action, performed by, affected entity, status change, and notes. Its Related Evidence becomes Changes: every row the event changed, before and after, with private values shown only as "Changed (private)", or "Private" when a row was added or deleted. Export PDF and Flag Entry are left out, since nothing does either.
  - **Type colors:** the design's four keep its dots: blue #2196F3, green #62A12F, purple #9C27B0, and yellow #E2B93B. Each added type pairs with a related one: Evidence is a blue ring, and Criteria and badge types a green ring. Farms is an amber (#CA7816) dot and Products an amber ring; Accounts is a gray (#828282) dot and Invitations a gray ring.
  - **Recent activity** on the admin home is live: the three newest events of the last 30 days, through `useAdminRecentActivity()`. It loads, and can fail, separately from the home's other parts, which stay sample data.
  - **Checked** in the web app on a throwaway seeded stack, signed in as the seeded administrator. The home showed live Recent activity. The tab showed "Showing 1–10 of 47 events", and the type sheet and a Token Transaction filter worked. Log Detail opened for a token credit and an approval and went back. A search for "willow" found 9 events. The page reported no errors.

### 4. Docs and final check · **Done (2026-11-17)**

[data-model.md](../data-model.md), [api.md](../api.md), [security.md](../security.md), user-flows Flow 18, and a by-hand check that each action in the admin and volunteering plan's checklist appears in the log.

- **As built:**
  - **Docs:** besides those updated with each step, the docs pass covered several more.
    - [architecture.md](../architecture.md) §7.4: the log is a protected record that only reaches administrators as events.
    - [security.md](../security.md): the audit log under data integrity.
    - [ui-spec.md](../design/ui-spec.md): the screens' states, the home's working buttons, and the review notes placeholder, whose "(visible in audit trail)" is accurate again.
    - [user-flows.md](../design/user-flows.md): Flow 18's links, and the admin screen map.
    - [dev-env-setup.md](../dev-env-setup.md): a new table needs an audit trigger, and how to read the raw log locally.
  - **The Figma activity-log frame** isn't built on its own. It's a broad feed of the same events, which the Audit log tab with all types already is.
  - **By hand,** through the app's own services on a throwaway seeded stack, signed in as each role. Every action in the admin and volunteering plan's checklist was done:
    - registering a farm and finishing its setup, approving it, and its evidence for a new No-Till criterion, reviewed and approved;
    - the criterion locking once submitted for;
    - a new badge type with a criterion, turned on;
    - viewing farms;
    - an opportunity with two spots: two joins, a refused third, a withdrawal, and the third joining;
    - one volunteer marked complete and one incomplete with a reason;
    - refused attempts by other roles;
    - an invitation.
  - **Result:** the log held 29 events, each with the right type, title, and person: the farm's own steps against the farm, the approval and criteria against Ada Admin, the review against Riley Reviewer, each join and withdrawal against its member, and the SQL time change with no user. The incomplete reason showed as the event's notes, the evidence answer never left the database, and viewing farms and the refused attempts left no events. 34 checks passed.

## Later

- **Links** from Log Detail to the admin's farm page, a submission, and a member's ledger, once those screens exist.
- **The review notes placeholder:** putting "(visible in audit trail)" back on the decision screen, now that it's true.
- **The admin home's "Sample data" label** sits above the whole home, though Recent activity is now live; it could move to the numbers it describes.
- **Speed:** each request reads every log row in its date range. If the log grows past pilot size, store events as they happen instead.
