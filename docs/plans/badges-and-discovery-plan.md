# Implementation Plan: Badges and Farm Browsing

**Status:** Done except for step 4's by-hand walkthroughs in the app (updated 2026-12-04). Since the note below: farm detail is built (`GLE-157-farm-discovery`), the Products, Badges, and State filters are built (GLE-199), the labeled placeholder map (GLE-198) is replaced by a real one with Farms near me ([farm map plan](farm-map-plan.md), 2026-12-04), and the farm browsing flow is in [user-flows.md](../design/user-flows.md). The Farms tab has no filter for open volunteering yet; its cards show "Volunteers needed". All of it is merged into `main` (PR #51).

**Earlier status:** Done except for farm browsing's remaining screens (2026-11-16).
- **Done:** steps 1.1 (badge tables), 1.2 (issuing badges on approval), 1.3 (revoking and verifying badges, GLE-148), 1.4 (approval/listing controls and farm public IDs, GLE-155 and GLE-150), 1.5 (farm browsing, GLE-150), 1.6 (seed data), 2.1 (badge and criteria services, GLE-151), 2.2 (farm listing and browsing services, GLE-155 and GLE-152), 3.1, 3.2, and 3.3 (the Badges tab, dashboard badge row, badge page, and Verify a badge, GLE-154), 3.4 (GLE-155 approval controls), and 3.6 (reviewer Criteria and Profile, GLE-160 and GLE159). Step 3.5's Farms tab is connected to live data, and step 4's spec updates and server-side walkthroughs are done.
- **Left, with the farm cards (a teammate's work):** farm detail and the card's details; whether to build the filters (3.5); then the farm browsing flow and the by-hand walkthroughs in the app (4).
- **Branch:** `badges-and-discovery`, from `main`, which has the evidence submission and review work ([evidence plan](evidence-review-plan.md)) since PR #24.

## Goal

Farms earn a badge for a practice, such as Soil Health, once a reviewer has approved every criterion of that practice. Anyone can check a badge by its ID. Signed-in community members can browse the farms that have been approved and have chosen to be listed, with their products and valid badges. Reviewers get their Criteria and Profile tabs.

## Decisions

Project-owner decisions, 2026-11-11. The rules are in [data-model.md](../data-model.md) (`badge_types`, `badges`, `badge_submissions`, and `farms`), [api.md](../api.md) §4, §5.1, §5.2, §6.3, §6.7, §8, and §9, and [security.md](../security.md).

- **Badges are per practice.** The six practices on the Badges tab are the badge types: Soil Health, Cover Cropping, No-Till, Water Care, Biodiversity, and Community. Badge types are a table, not an enum, so administrators can add them later without a migration.
- **Each criterion belongs to exactly one badge type.** Many-to-many can come later if it's needed.
- **Badges are issued automatically** when a reviewer's approval completes a badge type: every active criterion of the type has an approval for the farm.
  - Only active criteria count. An approval against an earlier version of a criterion still counts.
  - Adding a criterion to a badge type doesn't affect badges already earned. They stay valid until they expire, and the new criterion counts at renewal.
  - A badge type with no active criteria can't be earned.
  - One valid badge per farm and badge type at a time, enforced by the database.
- **No tokens for farms.** Approval credits nothing.
- **Badges expire.** Each badge type has a duration, 12 months for all six. A badge lasts that long from when it's issued.
  - "Expired" is worked out from the date, so no scheduled job is needed.
  - An approval counts toward a badge only if it's newer than the duration. To renew, the farm resubmits.
  - **After a badge expires,** renewing issues a new badge with a new ID, and the old one verifies as Expired.
  - **Before a badge expires,** if the farm gets every criterion approved again, the same badge is renewed. Its expiry date moves to that approval's date plus the duration, and it keeps its ID and issue date. Its criteria list switches to the approvals that renewed it.
  - A farm can submit again for an approved criterion at any time, still one open submission per criterion.
- **Revoking** is for administrators only, with a reason stored on the badge. Until the admin screens exist, it's done by SQL.
  - A revoked badge type can be earned again, but approvals decided before the revocation don't count toward a new one. The farm resubmits.
- **Deleting a farm deletes its badges.** Their IDs then verify as not found, the same as an unknown ID. This is an exception to the API's "revoked badges remain verifiable" rule.
- **Badge IDs stay UUIDs** (`public_id`). A short display code, like the design's `GL-SOIL-024`, is a later option.
- **Verification shows** the badge's name, the farm's name, city, and state, the issue and expiry dates, its status (Valid, Expired, or Revoked), and the criteria it was issued for. No QR codes.
- **Farm approval.**
  - After a farm finishes setup, it waits for approval. An administrator approves it after checking that the farm actually exists. Until the admin screens exist, that's done by SQL.
  - Until it's approved, a farm can't start or submit evidence, post volunteer opportunities, or list itself.
  - There's no declined state; a farm that isn't approved stays waiting.
  - Editing the farm's profile after approval doesn't need approval again.
  - Approval is one-way for now; there's no way to remove it. A farm that shouldn't be in the program has its account deleted. The database still turns listing off if approval is ever set back to false by SQL, as a safeguard.
- **Listing is separate from approval.** `listed_status` is the farm's own choice and only controls farm browsing. A farm can list itself only while it's approved, and listing is off by default.
- **Farm browsing is for signed-in community members only, for now**, from the community home's Farms tab:
  - a list of farm cards (name, city and state, product categories, and valid badges);
  - search by farm name or city, on the device over every listed farm (project owner, 2026-11-16, keeping GLE-157's search; it was "by name" on the server), and filters for product category, badge type, and state;
  - a detail page with the description, products, and valid badges.
  - Only valid badges are shown, not expired or revoked ones.
  - Farms get a `public_id` for detail links, so internal IDs stay hidden.
  - There are no designs, so these screens are built from the existing farm card and marked `TODO(design)`.
- **Badge progress counts approved criteria only.** Submitted criteria show as pending review.
- **No "in progress" medal for now.** The Badges tab follows its frame: earned badges, and upcoming badges with "x of y criteria approved". The style guide's three-state medal (Earned, In progress, Locked; [ui-spec](../design/ui-spec.md) §3.6) waits until a screen uses it.
- **Badge types are managed by administrators only, for now.** Letting reviewers help manage badge types or criteria was suggested; that would change [api.md](../api.md) §8 and is for the admin plan to decide.
- **The reviewer's bottom bar is Home, Criteria, and Profile.**
  - The History item the frames show is left out, because History is already the Queue/History toggle inside Home.
  - Criteria is a read-only list of the criteria and their rubrics.
  - Profile shows the reviewer's name, email, and role, with Sign out, for now.

**Out of scope:** the admin screens (see Admin to-do); badge display codes and QR codes; notifications; the audit log; browsing for other roles or while signed out.

## Left out for now

Recorded so they aren't lost:

- **Approval summary on verification.** [API §5.2](../api.md#52-public-badge-verification) used to include a public "approval summary". It's left out until someone decides what it says and who writes it: the reviewer's approval notes, which only the farm sees today, or the farm's own summary (`evidence_submissions.summary`, which has no field on the form).
- **Browsing while signed out.** Signed-out users open to Landing (role selection), so there's nowhere for them to browse. Allowing it means redoing that part of the app: a signed-out home of its own with farm browsing, a launch flow that doesn't start at sign-in or sign-up, and opening the browsing functions to signed-out callers.
- **A photo or logo on farm cards.** The designed card has a logo, but nothing stores one. A farm photo would need its own upload and storage work.
- **Browsing for farms, reviewers, and administrators.**

## Waiting on the client

- **The real criteria,** their fields and rubrics, and which badge type each belongs to. The placeholders stand in until then.
- **Consent text for listing,** before real farms are listed (agreed 2026-11-11). The farm disclosure says the public profile is "intended" to show the farm's name, location, products, and badges ([consent disclosures](../design/consent-disclosures.md)). With listing opt-in, the client approves wording that says the profile appears only once the farm lists itself. Changing the text means a new consent version.

## Overview

Every step includes its own tests.

| Step | Needs |
|---|---|
| **1. Database** | |
| 1.1 Badge tables | |
| 1.2 Issuing badges on approval | 1.1 |
| 1.3 Revoking and verifying badges | 1.1 |
| 1.4 Farm approval and listing | |
| 1.5 Farm browsing | 1.1, 1.4 |
| 1.6 Seed data | 1.1–1.5 |
| **2. Services** | |
| 2.1 Badge and criteria services | 1.2, 1.3 |
| 2.2 Farm listing and browsing services | 1.4, 1.5 |
| **3. Screens** | |
| 3.1 Badges tab and dashboard badge row | 2.1 |
| 3.2 Badge page | 2.1 |
| 3.3 Verify a badge | 2.1 |
| 3.4 Approval in the farm's screens | 2.2 |
| 3.5 Farms tab and farm detail | 2.2 |
| 3.6 Reviewer Criteria and Profile tabs | 2.1 |
| **4. Docs and final check** | Everything |

## Steps

### 1. Database

Schema changes go in new migrations; merged migrations aren't edited. Regenerate the TypeScript types after each one (`npm run db:types`).

**1.1 Badge tables · Done.** Migration `20261111232318_badge_tables.sql`, with `badge_tables.test.sql` (31 checks). The criteria inserts in ten existing database tests, and the seed's, now give a badge type. The `badge_types`, `badges`, and `badge_submissions` tables ([data model](../data-model.md#badge_types)):
- **Badge types:** the migration creates the six, each with its icon and a 12-month duration. They're needed in every environment until administrators can manage them, so they belong in the migration rather than the seed.
- **Criteria:** `criteria.badge_type_id` replaces the empty `badge_type` enum column, and the enum is dropped. The migration gives the seeded placeholder criteria their types by ID, then makes the column required.
- **Badges:**
  - At most one valid badge per farm and badge type at a time: an exclusion constraint on overlapping `granted_at`–`expires_at` periods for `valid` badges, which needs the `btree_gist` extension.
  - Deleting a farm deletes its badges and their links.
- Access:
  - signed-in users read active badge types; administrators read all;
  - a farm reads its own badges and their links; administrators read all;
  - community members see badges only through farm browsing (1.5), and everyone else only through verification (1.3);
  - nobody writes any of these from the app.
- Tests: the six types and their order, the required badge type on criteria, the checks on each table, cascades on farm deletion, and read access by role.

**1.2 Issuing badges on approval · Done.** Migration `20261111233602_issue_badges.sql`, with `issue_badges.test.sql` (27 checks). Simultaneous approvals were checked with two database sessions on 2026-11-11: one badge, both approvals linked. There's no token table yet, so "no tokens are credited" has no test. A new migration replaces `record_review_decision()` ([api.md](../api.md) §6.3).
- After an approval, the function checks the submission's badge type for the farm. A type is complete when every active criterion has an approval decided within the type's duration and after the farm's last revocation of that type.
- If the type is complete, the function either issues a badge or renews the current one, in the same transaction:
  - with no valid, unexpired badge of the type, it issues one and links the approvals it used;
  - with one, it moves that badge's expiry date and switches its links to these approvals.
- It locks the farm's badges of that type first, so two reviewers approving the last two criteria at once issue one badge.
- A retried decision returns the finished decision and issues nothing more. Rejections and clarification requests issue nothing.
- Tests:
  - the last approval issues a badge, and an earlier one doesn't;
  - inactive criteria are ignored;
  - an approval against an older criterion version counts;
  - an approval older than 12 months doesn't count;
  - a criterion added later doesn't affect an existing badge;
  - simultaneous approvals issue one badge;
  - a retry issues nothing more;
  - no tokens are credited;
  - completing the type again before expiry moves the expiry date and keeps the ID;
  - completing it after expiry issues a new badge;
  - approvals from before a revocation don't count.

**1.3 Revoking and verifying badges · Done (GLE-148).** Migration `20261111234223_revoke_and_verify_badges.sql`, with `revoke_and_verify_badges.test.sql` (24 checks). An unknown ID returns nothing (null), and a badge already revoked can't be revoked again (`INVALID_STATE_TRANSITION`).
- **Revoking:** `revoke_badge(p_badge_id, p_reason)` ([api.md](../api.md) §6.7). Administrators only, a reason is required, and a badge can't be revoked twice. There's no screen yet; it's called by SQL.
- **Verifying:** `get_public_badge(p_public_id)` ([api.md](../api.md) §5.2), for anyone, signed in or out.
  - It returns the status (`valid`, `expired`, or `revoked`), the badge type's name, the dates, the farm's name, city, and state, and the criteria the badge was issued for.
  - An unknown ID and a deleted farm's badge give the same not-found result.
- Tests:
  - revoking: roles, a missing reason, revoking twice, and that the farm must resubmit to earn the type again;
  - verifying: each status, not found, and that no internal ID, street address, contact detail, reason, or reviewer appears.

**1.4 Farm approval and listing · Done (GLE-155 and GLE-150).** `farms.public_id`, the listing rules, and what approval allows ([data model](../data-model.md#farms)). Approval/listing gates are in `20261112120000_farm_approval_controls.sql`; the server-owned public ID is in `20261114120000_farm_browsing.sql`.
- `approval_status` stays server-only, set by SQL for now.
- **Evidence:** a new migration changes the evidence plan's rules so that starting a draft and `submit_evidence()` both require an approved farm ([api.md](../api.md) §6.2).
- **Volunteer opportunities:** posting requires an approved farm. Volunteering isn't built yet, so this is recorded for that plan ([data model](../data-model.md#volunteer_opportunities)).
- **Listing:** a farm can turn `listed_status` on or off itself, only while `approval_status` is true. Approval is one-way, but if it's ever set back to false by SQL, listing turns off too.
- Tests:
  - an unapproved farm can't start or submit evidence, and an approved one can;
  - an unapproved farm can't list itself, an approved one can, and setting approval back to false by SQL unlists it;
  - farms still can't change their own approval.

**1.5 Farm browsing · Done (GLE-150).** Migration `20261114120000_farm_browsing.sql`, with `farm_browsing.test.sql`. `list_public_farms()` and `get_public_farm(p_public_id)` ([api.md](../api.md) §5.1) are for signed-in community members only.
- The list returns approved, listed farms, sorted by name with `public_id` as the tiebreaker, one page at a time ([api.md](../api.md) §2.3).
- Pages contain 20 farms in the app; the database accepts 1–50. The opaque app cursor carries the last farm's name and public ID, the same two values used by the database's deterministic order.
- It searches by name (trimmed and length-limited) and filters by product category, badge type, and state.
- The detail adds the description and products. Both show valid badges only.
- Tests:
  - only community members get results;
  - unapproved and unlisted farms never appear;
  - filters, search, and paging work;
  - expired and revoked badges are left out;
  - no internal ID, contact detail, or street address appears.

**1.6 Seed data · Done.** In `supabase/seed.sql`; the accounts, badge IDs, and approval SQL are in [dev-env-setup.md](../dev-env-setup.md#test-accounts).
- The four placeholder criteria have their badge types, and a placeholder criterion is added for No-Till and one for Community, so all six types can be earned.
- Fern Valley Farm and a second farm, Willow Creek Orchard, are approved by the seeded administrator and listed, with products. Every seeded farm with submissions is approved, and one finished farm, Juniper Ridge Farm, is left waiting for approval.
- Fern Valley Farm has a valid badge with its approval, an expired badge, and a revoked badge, for testing verification. Willow Creek Orchard has a valid badge of another type, so the badge filter has two farms to tell apart.
- `farm_browsing.test.sql` now unlists the farms already in the database before it counts, since the seed lists two.
- Loading the seed needs `npx supabase db reset`, which clears local data. `migration up` doesn't load it.

### 2. Services

Typed services in `src/services`, mapping database rows to app types ([api.md](../api.md) §10), with the shared error model.

**2.1 Badge and criteria services · Done (GLE-151).** `src/services/badge-service.ts` (`badge-service.test.ts`, 18 tests) and the criteria service's badge type.
- Progress comes from a new database function, `my_badge_progress()` (migration `20261112212916_badge_progress.sql`, `badge_progress.test.sql`, 17 checks), because farms can't read decision dates and the count has to match what issues a badge. It shares `counting_badge_approvals()` with `issue_badge_if_complete()`.
- `verifyBadge()` returns nothing for an unknown ID, and rejects a blank ID or one that isn't a badge ID before asking the server.
- Every `Criterion` now carries `badgeTypeId`, including those in evidence and review details.

The badge page needs both:
- **Badge service:**
  - `listBadgeTypes()`;
  - `getMyBadgeProgress()`: for each badge type, its active criteria, how many are approved within the duration, which are pending review, and the farm's current badge (valid or expired);
  - `verifyBadge(publicId)`.
- **Criteria service:** criteria include their badge type, and `listActiveCriteria()` can be filtered by badge type.

**2.2 Farm listing and browsing services · Done (GLE-155 and GLE-152).** Browsing is in `src/services/farm-discovery-service.ts`, tested by `farm-discovery-service.test.ts`.
- **Listing:** `setListed(listed)` in the farm service, with a clear error when the farm isn't approved. The farm type includes approval and listing.
- **Browsing:** `listFarms({ search, productCategory, badgeTypeId, state, after })` and `getFarm(publicId)`, with a fixed page size.

### 3. Screens

Follow [ui-spec.md](../design/ui-spec.md) §7: don't invent screens, fields, or copy. Mark anything undesigned `TODO(design)` and use the §8 fallbacks.

Four of these screens already exist with labeled sample data, so steps 3.1–3.3 connect them and keep their layouts:
- the Badges tab (`farm-badges.tsx`, PR #18, refreshed 2026-11-08);
- the dashboard's badge row (`farm-dashboard.tsx`);
- the badge pages (`/submit-evidence?practice=`, GLE-139 and the 2026-11-08 updates);
- Verify a badge (`/verify-badge`).

Steps 3.4 and 3.5 add what's missing.

**3.1 Badges tab and dashboard badge row · Done.** Both show `getMyBadgeProgress()`, loaded once by the dashboard. As built:
- An earned card shows "Valid until" its expiry date and opens the badge's verification result (3.3).
- A badge type with no active criteria can't be earned, so its card is greyed out and reads "Criteria coming soon" (`TODO(design)`). No-Till and Community are like this until they're given criteria.
- "Pending review · Check submission status" opens the submission when one is waiting, and the badge page when several are.
- Renewing a valid badge early has no way in from the screens yet. An expired badge needs none: its approvals have aged out, so every criterion can be submitted again.
- Loading and load-failure states are `TODO(design)`.

The plan was:
- **Badges tab:**
  - The six practice cards come from the badge types instead of the hard-coded list, as in the frame: earned badges, and upcoming badges with "x of y criteria approved".
  - An earned card opens the badge's verification result; an upcoming card opens the badge page (3.2).
  - An expired badge shows as upcoming, with an "Expired" note and the way to renew (`TODO(design)`).
  - The labeled sample preview stays.
- **Dashboard badge row:** its six circles show the farm's real badges instead of all unearned.

**3.2 Badge page · Done.** At `/submit-evidence?badge={badge type ID}`. As built:
- A criterion with a draft shows "Draft" with `Continue draft`, and one with a clarification request shows "Needs more info" with `Respond to reviewer` (`TODO(design)`). A rejected criterion shows as not started.
- The statuses come from the farm's badge progress, so an approval that no longer counts toward the badge shows as not started.
- A badge the farm holds shows "Badge earned" with its expiry date and badge ID; an expired one says when it expired (`TODO(design)`).
- `/submit-evidence` with no parameters goes to the Badges tab; the interim Program criteria list and its `All program criteria` button are gone.
- The sample badge pages stay behind the Badges tab's sample preview.

The plan was to connect the existing sample badge page. It keeps its header (the badge's name and description) and lists the badge's real criteria through the live criteria screen (GLE-147), filtered to the badge. Both already use the same criterion cards.
- Each criterion card shows its status: approved, pending review, needs info, draft, or not started.
- Submit evidence opens the live form. Its confirmation returns to the badge; today it says "Back to home".
- This becomes the farm's way to start a submission, as the badge cards are in the latest designs ([evidence plan](evidence-review-plan.md), Submission screen design update). It replaces the Badges tab's interim `All program criteria` link (2026-11-11), which can then go.

**3.3 Verify a badge · Done.** `/verify-badge` calls `verifyBadge()`. As built:
- **The result** follows the Valid and Expired frames. Its rows are the farm, its city and state when it has given them, the badge, the badge ID, the issue date, and the date it's valid until or expired.
- **The criteria** the badge was issued for take the place of the frames' evidence summary, which is left out for now ([api.md](../api.md) §5.2). Their version numbers aren't shown.
- **Revoked** (`TODO(design)`) uses the error colors, with the date it was revoked and never the reason.
- **Not found, a bad ID, and a failed lookup** (`TODO(design)`) show under the Badge ID field. While a lookup runs, the button reads "Verifying…".
- **A link to a badge:** `/verify-badge?id={badge ID}` looks the badge up as the page opens. The Badges tab's earned cards use it, and farm detail will (3.5).
- **From a farm's own badge,** the result has `View criteria and submissions`, which opens the badge page.
- **Samples:** the entry page's three preview links are gone. The Badges tab's sample preview still opens a labeled sample result.
- QR scanning stays disabled.

The plan was to connect the existing screen, replacing its sample previews, with Valid and Expired following the frames and the rest as `TODO(design)`.

**3.4 Approval in the farm's screens (GLE-155).** Implemented using existing components; each remains `TODO(design)` pending designs:
- **Dashboard:** a waiting-for-approval notice until the farm is approved.
- **Evidence:** Submit evidence on the badge pages is disabled until approval, with a line saying why. A farm's existing drafts still open.
- **Volunteer opportunities:** `+ Post a volunteer opportunity` is disabled the same way.
- **Farm settings:** the "Public farm profile" switch saves through `setListed()` once the farm is approved. Until then it's disabled, with a line explaining that the farm can be listed once an administrator approves it.

**3.5 Farms tab and farm detail.** Neither is designed, so both are `TODO(design)`.
- **Farms tab:**
  - The community home's Farms tab opens a list of farm cards, with search, the three filters, paging, and loading, empty, and error states.
  - The card is pulled out of the setup Profile preview, as planned in the [registration plan](farm-registration-plan.md) (Later work), without the logo.
- **Farm detail:** the farm's name, city and state, description, products (name, category, and token value), and valid badges, each opening its verification result.
- **Progress, 2026-11-16:**
  - The Farms tab (GLE-157's screen) is connected. `use-farm-discovery.ts` loads every page of `listFarms()` and gives each valid badge its medal by its type's icon, and `?preview=sample` keeps the labeled sample farms.
  - Search stays GLE-157's, by farm name or city on the device (project owner, 2026-11-16). So the list loads every page, and the screen has no paging of its own: a pilot exception to "screens must not fetch unbounded tables", recorded in [api.md](../api.md) §2.3.
  - **GLE-198 and GLE-199 (2026-11-18):** the Figma-style map remains a deliberately drawn placeholder because farms have no coordinates. When live results are empty, the existing `Map` control opens five clearly labeled sample locations without writing data. Product category, earned badge type, and state filters use the existing public discovery fields and update the list and map together. A real geographic map still needs coordinates, geocoding, and a provider decision.
  - **The real map (2026-12-04):** the [farm map plan](farm-map-plan.md) adds farms' points, geocoding, a map on phones and on web, and Farms near me, replacing the placeholder and its sample locations.
  - Farm detail and the card's details are a teammate's work.

**3.6 Reviewer Criteria and Profile tabs · Implemented (GLE-160 and GLE159).** Both follow the supplied reviewer references. The bottom bar is Home, Criteria, and Profile; History remains in Home’s Queue/History toggle.
- **Criteria:**
  - a read-only list of active criteria, grouped by badge type;
  - each opens its description, rubric, and evidence fields (type, required or optional, and help text);
  - the data comes from `listActiveCriteria()`, which reviewers can already read;
  - Home's "View criteria rubrics" link opens the same screen;
  - the admin's criteria frames (`regenerative-criteria-list` and `-detail`) can serve as the layout.
- **Profile (implemented, GLE159):** the reviewer's name, email, and "Authorized Reviewer" role tag ([ui-spec](../design/ui-spec.md) §3.4), and Sign out, moved from the end of the home page.

### 4. Docs and final check

**Spec updates,** in the same branch:
- user-flows:
  - Flow 6, where the badge page becomes the way in;
  - Flow 13, with Revoked and the criteria list;
  - the farm browsing note, turned into a flow once the screens exist.
- ui-spec:
  - the live Badges tab, badge page, Farms tab, listing switch, and the reviewer's Criteria and Profile tabs;
  - §3.6 medal states.
- The [codebase guide](../codebase-guide.md).

**By hand:**
- As a reviewer, approve every criterion of one badge type for a farm. The farm sees the badge earned on the Badges tab and the dashboard, and its ID verifies as Valid, listing the criteria.
- The seeded expired and revoked badges verify as Expired and Revoked. Signed out, verification still works.
- As an unapproved farm, see the waiting notice, and find Submit evidence, posting an opportunity, and the listing switch all disabled.
- Approve the farm by SQL. Submit evidence, then list the farm and find it as a community member by name, category, badge type, and state. Unlist it and it disappears.
- Farms, reviewers, and administrators can't browse farms.
- Delete a farm, and its badge IDs no longer verify.
- As a reviewer, open Criteria from the bottom bar and from "View criteria rubrics", read a rubric, then sign out from Profile.

Then `npm run verify` and CI pass. Update this plan's status.

**Progress, 2026-11-16:**
- **Spec updates:** most landed with their screens (user-flows Flows 6 and 13, and the ui-spec's live badge screens, listing switch, and reviewer tabs). This pass added:
  - user-flows: the farm browsing note as built, and the Badges tab and reviewer Profile in the navigation map;
  - ui-spec: the live Farms tab, §3.6's earned medal on farm cards, and §9 item 18;
  - the codebase guide: the live Farms tab, its tests, and the reviewer screens' live data.
- **Walkthroughs, server side:** all seven passed (34 checks) on a throwaway local stack loaded from the seed, through the app's own services signed in as the seeded accounts. Posting an opportunity has nothing to check yet: there's no opportunities table. The database tests (625 checks) passed on the same stack with a fresh seed.
- **Left:** the walkthroughs by hand in the app, and the farm browsing flow, once farm detail is built. The browsing walkthrough's filters have no screen yet; they were checked through the service only.

## Admin to-do (separate plan)

Admin work this plan relies on or defers, collected for its own plan:

- **Badge types:** add, edit, reorder, and deactivate them, with the icon and duration. Not designed. Decide whether reviewers help manage them ([api.md](../api.md) §8 says administrators only).
- **Criteria, rubrics, and evidence fields** (user-flows Flows 16–17; the Figma `[ADMIN] regen criteria creation` frames). Open questions:
  - whether a draft criterion is simply inactive;
  - whether editing a criterion that has submissions increases its version;
  - delete or retire, since Flow 17 asks whether delete should be blocked while submissions are pending;
  - choosing the badge type;
  - the Add Evidence Field interaction, which isn't designed.
- **Approving farms.** The database side is done (GLE-149, [api.md](../api.md) §6.12): `farms_awaiting_approval()` and `approve_farm()`, with `approved_at` and `approved_by` on the farm. The screens aren't built, so it's SQL until then. Approval is one-way for now. Not designed.
  - A list of farms waiting for approval: setup finished, not yet approved.
  - "N farms awaiting approval" under the admin home's Needs Attention.
  - The farm's details: decided 2026-11-13 (name, contact details, full address, bio, and sign-up date).
- **Hiding a farm from browsing**, for moderation.
- **Revoking a badge** with a reason, through `revoke_badge()` (1.3).
- **Releasing a stuck review.** The database and service support it ([evidence plan](evidence-review-plan.md)), but there's no screen.
- **Real numbers on the admin home and in reports**, such as pending evidence, badges issued, and the "Badges issued by criterion" chart (ui-spec §3.10), which becomes per badge type.
- **The audit log** (user-flows Flow 18), including badge changes.

## Notes

- Specs updated with these decisions on 2026-11-11:
  - [data-model.md](../data-model.md): the `badge_types`, `badges`, `badge_submissions`, `criteria`, and `farms` tables and the `badge_status` enum.
  - [api.md](../api.md) §4, §5, §6.3, §6.7, §8, and §9.
  - [security.md](../security.md) and [architecture.md](../architecture.md).
  - user-flows: Flows 1, 6, 9, 11, and 13, a farm browsing note, and the navigation map.
  - The [evidence plan](evidence-review-plan.md)'s Decisions, for approval before evidence.
  - ui-spec §3.6, §4.1, and §9.
  - The [evidence plan](evidence-review-plan.md)'s open items.
- The API previously described a `public_farms` view as built (GLE-44). No migration creates it, so that note was removed.

### Reviewer Criteria implementation (2026-11-15)

Step 3.6's Criteria portion is implemented using the supplied reviewer list,
detail, loading, error, and empty reference screens. The supplied screens were
adapted to Home, Criteria, and Profile per the owner's
2026-11-15 decision to remove the redundant History shortcut. Review history
remains accessible through the existing Queue/History toggle inside Home.

`/reviewer-criteria` loads active criteria through `listActiveCriteria()` and badge
types through `listBadgeTypes()`. Both Home's Criteria item and View criteria
rubrics link open it; Profile also links to it. Criteria are grouped by badge
type, with one reusable read-only detail view selected by `?id=`. Description,
rubric, ordered field types, required status, and help text come from the services.
The list includes loading, empty, and retry states; unavailable criteria and missing
descriptions or rubrics have explicit fallbacks. No schema or dependency changes.
Program content remains seeded placeholders; the screen does not embed the
illustrative rubrics from the design.
