# Implementation Plan: Admin and Volunteering

**Status:** Draft, written 2026-11-13 as the admin plan and widened on 2026-11-15 to volunteering and tokens. It covers only what isn't built: the database side of farm approval is already built (GLE-149, [api.md](../api.md) §6.12) and isn't repeated here. Nothing in this plan is started. Its decisions were made by the project owner on 2026-11-15; the specs are updated to match as each step is built. Work starts once the [badges plan](badges-and-discovery-plan.md) is finished. This plan takes over that plan's "Admin to-do" list.

## Goal

- **Admin:** an administrator runs the program from the app, without SQL. They approve farms, manage criteria and badge types, revoke a badge, release a stuck review, find users, and see real numbers on the admin home.
- **Volunteering and tokens:** an approved farm posts volunteer opportunities, and community members sign up or withdraw. The farm confirms who came, which credits that farm's tokens. Members see their tokens at each farm, farms record exchanges of tokens for their products, and administrators correct ledger mistakes.

The audit log has its own plan, the [audit log plan](audit-log-plan.md), to be written last, once the database this plan produces is settled.

## Where things stand

**Admin.** The admin home was built from the Figma `admin-home` frame with labeled sample data (GLE-114). Its bottom bar is Home, Users, Criteria, Audit log, and More; only Home works.

| Task | Today |
|---|---|
| Approve a farm | No screens, so SQL meanwhile. The database functions exist (GLE-149) |
| Create or edit criteria, evidence fields, and rubrics | SQL only. Administrators can read every criterion, but nothing lets them write one |
| Add or edit badge types | Migration only. Administrators can read every badge type |
| Revoke a badge | `revoke_badge()` exists ([api.md](../api.md) §6.7); called by SQL |
| Release a stuck review | The database function and service exist ([evidence plan](evidence-review-plan.md)); no screen |
| Find a user | Not built. Profiles are readable only by their owner, and invitations are server-only |
| Home numbers, Needs attention, Recent activity | Sample data |
| Audit log | Not built, and not in this plan ([audit log plan](audit-log-plan.md)) |
| Reports | Not built |

Two of these block ordinary use. A new farm can do nothing until it's approved, and the No-Till and Community badges can't be earned until they have criteria.

**Volunteering and tokens.** Specified in the [data model](../data-model.md#volunteer_opportunities) (`volunteer_opportunities`, `volunteer_signups`, `token_transactions`, `profile_token_balances`), [api.md](../api.md) §5.3 and §6.4 to §6.9, and [architecture.md](../architecture.md) §6.4. None of it is built.

| Task | Today |
|---|---|
| Post an opportunity | **Create opportunity** is a preview: its fields work, but `Post opportunity` is disabled. Approved farms only (GLE-155) |
| The farm's opportunities and `Manage` | Sample rows on the dashboard; Manage isn't designed |
| Find and join opportunities | The community home's `Find volunteer opportunities` and the Volunteer tab are disabled. Nothing is designed |
| My volunteering and the token figure on the community home | Sample data |
| Wallet | Tab disabled. Not designed |
| Tokens | No ledger. Products already have token values |
| Exchanges and corrections | Not built. Not designed |

## Decisions

Project-owner decisions, 2026-11-15. Several settle points where the existing specs disagreed or were silent; those specs change when the step that depends on them is built (step 10 lists them).

### Admin

**Criteria: decided 2026-11-15** (user-flows Flows 16 and 17; the Figma `[ADMIN] regen criteria creation` frames)
- **A draft is an inactive criterion.** There's no new column. The list shows "Draft" for an inactive criterion that has never had a submission, and "Inactive" for one that has.
- **Turning a criterion on** needs a badge type, at least one evidence field, and a rubric.
- **Versions.** A save that changes the name, description, rubric, or fields increases the version by one. Turning the criterion on or off doesn't, and neither does a save that changes nothing. Earlier versions' wording isn't kept; the audit log will record it once it exists.
- **Deactivate, not delete.** The frames' Delete becomes `Deactivate`, with the frames' warning of how many submissions are pending.
  - A farm's draft for an inactive criterion stays but can't be submitted.
  - Submissions waiting for review can still be decided.
  - An approval for an inactive criterion doesn't count toward a badge.
  - `Delete` is offered only for a criterion that has never had a submission.
- **Answered fields.** A field that farms have answered can't be removed or change its type. Its label, help text, and required setting stay editable.
- **Badge type.** Editable until the criterion's first submission, then fixed, because issued badges link to approvals of their own type.
- **Administrators only.** Reviewers don't manage criteria or badge types ([api.md](../api.md) §8); they have the read-only Criteria screen.
- **Activating a criterion on a badge type** shows the administrator a note that farms working toward that badge will need it too.

**Badge types: decided 2026-11-15**
- **Changing a type's duration** applies from the next issue or renewal; badges already issued keep their expiry date.
- The duration also decides how recent an approval must be to count, so a change can alter farms' progress straight away. Saving a new duration asks the administrator to confirm that.
- Badge types are managed inside the Criteria tab, where criteria are already grouped by badge type.

**Farms and badges: decided 2026-11-15**
- **Revoking a badge** happens on the farm's page, reached from an administrator's list of all farms. A reason is required, and a confirm step says the farm must resubmit to earn the badge again.
- **Hiding a farm from browsing** is a separate administrator-only setting on the farm, since listing is the farm's own choice and removing approval would also block its evidence.
  - No reason is asked for or stored. The farm records when it was hidden and by whom.
  - A hidden farm is left out of farm browsing, farm detail, and volunteer opportunities. Its badges still verify by ID.
  - The farm sees a line in Farm settings saying it isn't shown in browsing and to contact the program.
  - An administrator can unhide it at any time.

**Users: decided 2026-11-15** (Flow 15)
- **The `•••` menu** has one action, "Re-send invitation", on an expired invitation only.
- Changing a user's role, deleting an account, and cancelling a pending invitation are left out.
- A user card shows the name, email, role, and status, for every role, to administrators only.

**Admin home: decided 2026-11-15**
- A real build never shows samples. Each part says what it's waiting for, or is hidden:
  - Tokens credited shows a dash until tokens exist (step 7);
  - Recent activity and `See audit log` keep "Recent activity will appear here" until the audit log exists ([audit log plan](audit-log-plan.md));
  - Pilot feedback is hidden, since nothing stores feedback.

**Navigation: decided 2026-11-15**
- The More tab is a short menu: Farms, Reviews in progress, and Sign out, which moves there from the end of the home page.

**Program-policy access: decided 2026-11-15**
- Administrators get no access to editing a farm's products, editing evidence drafts, or confirming volunteer completion. The three "Program-policy only" cells in [api.md](../api.md) §8 become "No".

### Volunteering

**Posting an opportunity: decided 2026-11-15**
- **Fields.** The table gets what the Create opportunity form asks for:
  - `completion_requirements` and `safety_info`, both optional text;
  - the three accessibility choices (wheelchair accessible, moderate physical activity, outdoor terrain) as a list limited to those values, beside the existing `accessibility_info` text;
  - a title of at most 100 characters, and long text fields of at most 1,000.
- **Removed from the form:** the weekly repeat toggle, since recurring opportunities are deferred, and `Save as draft`.
- **Capacity** is required, from 1 to 500. The data model's "no capacity means never full" rule goes.
- **The schedule** is one date with a start and an end time, all required. The end is after the start, and the start is in the future when posting. Times are typed and validated, as on the evidence form.
- **Time zones are per farm, picked from the farm's state.** This replaces the data model's single fixed time zone.
  - Each farm stores a standard zone name, such as `America/Chicago`, so daylight saving is handled.
  - The server sets it from the address's state when the farm saves its address, and again if the state changes. A state that spans two zones gets the one most of the state uses.
  - Farm settings shows the detected zone, and the farm can change it to any US zone, including Arizona's, which has no daylight saving.
  - A farm's opportunity times are entered in its zone and shown to everyone in that zone, with a label such as "9:00 AM CT".
  - By ZIP code or by an address lookup service were considered. A ZIP table can replace the state table later without changing anything else.
- **No drafts.** Posting publishes at once. If the farm isn't listed, the confirmation says volunteers can't see it yet.
- **Two stored states:** accepting volunteers and not accepting volunteers, which the farm switches between. Ended is worked out from the end time, so `ended` stops being a stored state.
- **Deleting** is allowed only while nobody has ever signed up.
- **Cancelling an opportunity that has signups** is left out. The farm stops signups and marks each volunteer incomplete with a reason.
- **Editing while anyone is signed up:**
  - the token amount, the date and times, and the completion requirements are locked;
  - capacity can go up, but not below the number signed up;
  - the title, description, safety information, and accessibility details stay editable;
  - the locks lift if everyone withdraws.
- **Who sees opportunities:** signed-in community members, for farms that are approved, listed, and not hidden. This replaces [api.md](../api.md) §8's "anyone, signed in or out" until browsing while signed out is taken up.
  - The list shows upcoming opportunities that are accepting volunteers; full ones stay, marked Full.
  - A stopped or started opportunity leaves the list, but its volunteers still see it under My volunteering.
  - A farm sees its own. Reviewers and administrators see none for now.

**Signing up: decided 2026-11-15**
- **Withdrawing.** A member can withdraw any time before the opportunity starts, with no earlier cutoff, penalty, or limit. The spot reopens at once. The signup is kept as cancelled, with the time. This defines the "approved withdrawal window" in [api.md](../api.md) §6.5.
- **Signups close** when the opportunity starts, when the farm stops accepting volunteers, or when every spot is taken. This is checked when joining, not only when the list loads.
- **No other limits.** A member can sign up at several farms, even for overlapping times.
- **Joining again after withdrawing** is allowed while there's room. It reuses the member's one signup: back to signed up, with the cancelled time cleared and a new sign-up time. A member the farm has marked complete or incomplete can't join again.
- **What a farm sees of its volunteers:** each one's name and signup status, and nothing else. The community [consent disclosure](../design/consent-disclosures.md) already covers this. Volunteers who withdrew aren't listed.
- **What members see of each other:** nothing, only the spots left.
- **Contacting volunteers** isn't possible in the app.

**Confirming completion: decided 2026-11-15**
- **When.** The farm can mark a signup from the opportunity's start time onward, with no deadline. Nothing completes or fails by itself. Only an active signup can be marked.
- **A reminder.** The dashboard row of a past opportunity shows "N volunteers to confirm" until every signup is marked.
- **Complete is final,** because it credits tokens and the ledger is never edited. `Complete` asks the farm to confirm. A wrong Complete is fixed by an administrator's correction ([api.md](../api.md) §6.9), which is refused if the member has already spent the tokens.
- **Incomplete can be changed to Complete** by the farm, which credits once, like any Complete. A correction needs a ledger row to point at, and an incomplete signup has none, so there'd be no other way to fix a wrong Incomplete.
- **The incomplete reason** is required, at most 500 characters, and shown to the volunteer. The farm's form says so.
- **What the member sees** under My volunteering, worked out and not stored:
  - Upcoming: signed up, and the opportunity hasn't ended;
  - Awaiting confirmation: the opportunity has ended and the farm hasn't marked the signup;
  - Completed, with the tokens earned;
  - Not completed, with the farm's reason.
- Withdrawn signups aren't shown on the home.

**Tokens: decided 2026-11-15**
- **Balances.** Tokens are per farm and can't be combined ([data model](../data-model.md#token_transactions)).
  - The Wallet has a card for each farm the member has tokens or history with: the farm's name and balance, linking to the farm's page for its products.
  - Below is the history, newest first: credits with the opportunity, exchanges with the product and quantity, and corrections as "Adjustment by Green Leaf".
  - The community home keeps the frame's one figure, the total, labeled "across N farms", and it opens the Wallet.
  - A farm that has since unlisted or been hidden still appears in the member's own Wallet.
- **Corrections** are made on a community member's page, opened from the Users tab.
  - The page shows the member's balance at each farm and their ledger rows, newest first.
  - `Correct` on a row asks for the adjustment, shows the balance that would result, and asks to confirm. No reason is asked.
  - Administrators only. Farms can't correct their own exchanges.
- **Exchanges: the farm picks the member from its own volunteers.** There's no member code.
  - Only someone who has completed an opportunity at a farm can hold that farm's tokens, so everyone who could pay is among the people the farm has marked complete.
  - `Record an exchange` lists them, searchable, each with their name and their most recent opportunity and date, so two people with the same name can be told apart.
  - The farm sends that completed signup, and the server works out the member from it. The exchange function stops taking the member's profile ID ([api.md](../api.md) §6.8).
  - The farm never sees the member's balance or internal ID. If the balance is too low, it's told only that.
  - A farm could record an exchange for a past volunteer who isn't there. The member sees every exchange in their Wallet, and an administrator can correct it.
  - If that's ever misused, the next step is exchanges the member starts and the farm confirms.

## Out of scope

- Changing another user's role, deleting users or farms, and cancelling a pending invitation. A farm that shouldn't be in the program is still deleted outside the app.
- The audit log, including the admin home's Recent activity ([audit log plan](audit-log-plan.md)).
- Reports and export (Flow 20), and pilot feedback.
- Notifications, including reminders before an opportunity.
- Recurring opportunities, saved drafts of an opportunity, and cancelling an opportunity that has signups.
- QR codes, and member codes for exchanges.
- Browsing farms or opportunities while signed out.

## Waiting on the client

Nothing here blocks the plan.

- **The real criteria,** their fields and rubrics, and which badge type each belongs to. They're left for the handover to the client (decided 2026-11-15). The placeholder criteria stand in until then, and once step 2 is built an administrator enters the real ones in the app.
- **Consent wording,** only if farms should later see more of their volunteers than their names, such as an email address.

## Overview

The admin part and the volunteering part don't depend on each other, so they can be built side by side. The admin home's real numbers come after both. Each database step includes its service, and every step includes its own tests. Nothing has a design unless noted, so the screens use existing components and are marked `TODO(design)`.

| Step | Needs |
|---|---|
| **Admin** | |
| **1. Farm approval screens** | |
| 1.1 Waiting list and farm page | |
| 1.2 The farm sees its approval without signing out | |
| **2. Criteria and badge types** | |
| 2.1 Saving criteria and their fields | |
| 2.2 Criteria tab, criterion page, and Add New Criterion (designed) | 2.1 |
| 2.3 Badge types | |
| **3. Farms, badges, and stuck reviews** | |
| 3.1 All farms, a farm's page, and revoking a badge | |
| 3.2 Hiding a farm from browsing | 3.1 |
| 3.3 Reviews in progress, with Release | |
| **4. Users** (designed, except the menu) | |
| 4.1 Listing users and invitations | |
| 4.2 Users tab | 4.1 |
| **Volunteering and tokens** | |
| **5. Opportunities** | |
| 5.1 The opportunities table and posting rules | |
| 5.2 Create opportunity, the dashboard's list, and Manage | 5.1 |
| **6. Signing up** | |
| 6.1 Joining and withdrawing | 5.1 |
| 6.2 Finding opportunities | 5.1 |
| 6.3 Volunteer tab, opportunity page, and My volunteering | 6.1, 6.2 |
| **7. Completion and tokens** | |
| 7.1 The ledger, balances, and confirming completion | 6.1 |
| 7.2 The farm's volunteers on Manage | 7.1, 5.2 |
| 7.3 Wallet and the community home's token figures | 7.1 |
| **8. Exchanges and corrections** | |
| 8.1 Exchanges and corrections in the database | 7.1 |
| 8.2 Recording an exchange | 8.1 |
| 8.3 A user's ledger, with Correct | 8.1, 4.2 |
| **Admin home** | |
| **9. Real numbers on the admin home** | 7.1 |
| **10. Docs and final check** | Everything |

## Steps

Rules for every step:
- Schema changes go in new migrations; merged migrations aren't edited. Regenerate the TypeScript types after each one (`npm run db:types`).
- Every protected action is checked in the database, by a policy or by a function that refuses the wrong caller (42501). A screen's route guard is not the check.
- Everything runs as the signed-in user. No elevated key goes in the app.
- Database tests cover each role and signed-out callers, not only the intended one.
- Workflows that must hold under retries or simultaneous requests get a test for that, and a check with two database sessions: capacity, credits, exchanges, and corrections.
- Farm columns are read by name, never `select *` (GLE-149).

### 1. Farm approval screens

These build on the database functions GLE-149 added, `farms_awaiting_approval()` and `approve_farm()` ([api.md](../api.md) §6.12).

**1.1 Waiting list and farm page.**
- A new admin service with `listFarmsAwaitingApproval()` (setup finished, not approved, oldest first) and `approveFarm(id)`.
- Needs attention on the admin home gets a real "N farms awaiting approval" row, which opens the list. The rest of the home stays as it is until step 9.
- The list shows each waiting farm's name, city and state, and sign-up date.
- A farm's page shows the farm's name, contact person, phone, email, full address, bio, and sign-up date (decided 2026-11-13), with `Approve` and a confirm step that says approval can't be undone.
- Loading, empty ("No farms are waiting"), and failure states.

**1.2 The farm sees its approval without signing out.** Today the app reads `approval_status` once, at sign-in. The farm dashboard reloads the farm when it opens.

### 2. Criteria and badge types

**2.1 Saving criteria and their fields.**
- One function saves a criterion and its fields together, so a criterion is never left half-saved. It increases the version as agreed.
- A second turns a criterion on or off.
- Rules: the name isn't blank; field positions are unique; a criterion needs a badge type, a field, and a rubric to be turned on; an answered field can't be removed or change type; the badge type is fixed after the first submission.
- Deleting is allowed only for a criterion with no submissions.
- The criteria service gets the administrator's reads (inactive criteria too) and these writes.
- Tests: each role; version changes; a draft in progress when its criterion changes; the badges plan's rule that only active criteria count.

**2.2 Criteria tab, criterion page, and Add New Criterion.** From the Figma frames (`regenerative-criteria-list`, `-detail`, and the creation frames).
- The list groups criteria by badge type and shows which are drafts.
- Add New Criterion and the criterion page edit the name, description, rubric, badge type, and fields.
- The Add Evidence Field interaction and validation aren't designed (`TODO(design)`).
- The home's `Manage criteria` button opens the tab.
- The reviewer's read-only Criteria screen (GLE-160) may share its list and detail views.

**2.3 Badge types.** Not designed.
- Add, edit (name, description, icon, and duration), reorder, and turn on or off, through the badge service. The icon is one of the six the app has.
- A type with badges can't be deleted, only turned off.
- Inside the Criteria tab: a list with reorder, and an edit page.
- Saving a changed duration asks the administrator to confirm that farms' progress toward the badge may change.

### 3. Farms, badges, and stuck reviews

**3.1 All farms, a farm's page, and revoking a badge.**
- The More tab becomes a menu: Farms, Reviews in progress (3.3), and Sign out, moved from the end of the home page.
- Farms is a searchable list of every farm with its approval and listing state, through a new administrator-only function.
- The farm's page from 1.1 adds its badges with their status.
- `Revoke` on a valid badge asks for a reason, which is required, confirms that the farm must resubmit to earn the badge again, and calls the existing `revoke_badge()`. The badge then shows as revoked with its reason. Verification never shows the reason.

**3.2 Hiding a farm from browsing.**
- An administrator-only setting on the farm, recording when it was hidden and by whom, with no reason. A function hides and unhides, and the farm's page gets a switch.
- Farm browsing (`list_public_farms()` and `get_public_farm()`, GLE-150) leaves hidden farms out, and so does finding opportunities (6.2). Badge verification is unchanged.
- The farm reads that it's hidden, but not by whom. Farm settings shows a line saying it isn't shown in browsing and to contact the program.

**3.3 Reviews in progress.** A list of submissions a reviewer has started and not decided, with who holds each and since when, and `Release`. It uses the existing `review_holders()` and `release_review()`.

### 4. Users

**4.1 Listing users and invitations.** An administrator-only function, and its service, return each account's name, email, role, and status (Active, Invited, or Invitation expired), with search and filters. Invitations stay server-only; the function reads them.

**4.2 Users tab.** From the Figma frame: search, role and status filters, user cards, and `+ INVITE USER`, which opens the existing invite screen. A card's `•••` menu has "Re-send invitation" on an expired invitation only. The home's "invites not accepted" row opens the tab filtered to Invited.

### 5. Opportunities

**5.1 The opportunities table and posting rules.** `volunteer_opportunities` as in the [data model](../data-model.md#volunteer_opportunities), with the decided columns and limits.
- **Posting and editing:** the owning farm only, once it's approved. The GLE-155 screens already disable posting until then; this adds the database check.
- **Farm time zones,** in the same migration or one before it:
  - `farms.time_zone`, limited to the US zones, with a table giving each state's zone;
  - a trigger sets it when the address's state is set or changed, and existing farms are filled in from their state;
  - a farm that has finished setup always has one, and the farm may change its own;
  - signed-in users read farm columns by name (GLE-149), so the new column needs its own read grant and a place in `farm-service`'s column list.
- **Rules:** the title isn't blank; capacity is 1 to 500; the end is after the start, and the start is in the future when posting; the token amount is zero or more; the accessibility choices are from the fixed list.
- **While anyone is signed up:** the token amount, schedule, and completion requirements are locked, and capacity can't drop below the signups. A trigger enforces this, whichever way the row is changed.
- **Status:** the farm stops or restarts accepting volunteers. Ended is worked out from `end_at`, and `ended` leaves the status enum.
- **Deleting:** only an opportunity nobody has ever signed up for.
- **Service:** a new volunteer service with the farm's own opportunities (with signup counts), and posting, editing, deleting, and changing status.
- Tests: each role; an unapproved farm; another farm's opportunity; each rule; the locks with a signup, and after everyone withdraws; the zone for a one-zone state, a two-zone state, and a changed state; a zone outside the list.

**5.2 Create opportunity, the dashboard's list, and Manage.**
- `Post opportunity` saves through the service. The weekly repeat toggle, `Save as draft`, and the form's preview-only notes go.
- The form says which zone its times are in, and every screen that shows an opportunity's times labels them with the farm's zone.
- Farm settings gets a Time zone field with the detected zone. Changing it warns the farm to check the times of opportunities it has already posted, since they keep their exact moment.
- After posting, an unlisted farm is told volunteers can't see the opportunity until it lists itself.
- The dashboard's "Your volunteer opportunities" shows the farm's real opportunities: status (`Active`, `Full`, or ended), date, and "x of y spots filled". The sample rows stay behind the sample toggle.
- `Manage` opens the opportunity, not designed: its details, editable in the same form as far as the locks allow, `Stop accepting volunteers` or `Start accepting volunteers`, and `Delete` while nobody has signed up. Step 7.2 adds its volunteers.

### 6. Signing up

**6.1 Joining and withdrawing.** `volunteer_signups` as in the [data model](../data-model.md#volunteer_signups), with `join_volunteer_opportunity()` and `withdraw_volunteer_signup()` ([api.md](../api.md) §6.4 and §6.5).
- Community members only, on opportunities they can see (6.2) that are accepting volunteers, haven't started, and have room.
- **Capacity:** joining locks the opportunity, so simultaneous joins can't overfill it. Tested with two database sessions as well as in pgTAP.
- **Retries:** joining twice returns the existing signup. Joining again after withdrawing reuses it, with a new sign-up time, if there's room.
- **Withdrawing:** the owner only, before the opportunity starts. It sets `cancelled` and `cancelled_at` and deletes nothing.
- **Access:** members read their own signups. A farm reads its opportunities' signups that aren't cancelled, with each volunteer's name and status only, through a function, since farms can't read profiles.
- **Service:** joining, withdrawing, the member's own signups, and the farm's view of its volunteers, in the volunteer service.

**6.2 Finding opportunities.** A function in the style of farm browsing (GLE-150), and its service: upcoming opportunities of approved, listed farms, for signed-in community members, a page at a time. Each row has the farm's name, city, and state, the schedule, the token amount, the spots left, whether it's full, and whether the caller has signed up. The server works out fullness; joining still checks it again.

**6.3 Volunteer tab, opportunity page, and My volunteering.** Not designed.
- The community home's Volunteer tab, and `Find volunteer opportunities`, open the list: loading, empty, and error states, and paging.
- An opportunity's page has its details, the farm, the spots left, and `Sign up` or `Withdraw`.
- My volunteering on the community home shows the member's real signups: upcoming, awaiting confirmation, completed with the tokens earned, or not completed with the farm's reason. The last two arrive with step 7.
- Farm detail (badges plan 3.5) lists the farm's upcoming opportunities.

### 7. Completion and tokens

**7.1 The ledger, balances, and confirming completion.**
- `token_transactions` and the `profile_token_balances` view, as in the [data model](../data-model.md#token_transactions): append-only, with each row's columns matching its kind.
- `verify_volunteer_completion()` ([api.md](../api.md) §6.6): the owning farm marks an active signup complete or incomplete, once the opportunity has started. Incomplete needs a reason of at most 500 characters.
- Complete is final. Incomplete can be changed to complete, and to nothing else.
- Complete inserts the credit in the same transaction, for the opportunity's token amount in the posting farm's tokens. The amount comes from the opportunity, never the request.
- Repeating the request returns the existing outcome and never credits twice; the unique `volunteer_signup_id` is the backstop.
- **Access:** members read their own ledger rows and balances; farms read neither ([api.md](../api.md) §6.8).
- **Service:** a new token service with the member's balances per farm and their history, and completion in the volunteer service.
- Tests: each role; before the start; a withdrawn signup; complete can't be changed; incomplete changed to complete credits once; a double request; two sessions completing the same signup.

**7.2 The farm's volunteers on Manage.** Not designed.
- The list of signups with each volunteer's name and status. Volunteers who withdrew aren't listed.
- From the opportunity's start onward, each signup gets `Complete`, which asks the farm to confirm, or `Incomplete`, which asks for the reason and says the volunteer will see it.
- A signup marked incomplete keeps `Complete`, to fix a mistake.
- The dashboard row of a past opportunity shows "N volunteers to confirm" until every signup is marked.

**7.3 Wallet and the community home's token figures.** Not designed.
- The Wallet tab has a card per farm with the member's balance, linking to the farm's page, and their history: credits, exchanges, and corrections ("Adjustment by Green Leaf"), newest first, a page at a time.
- The community home's token figure is the total, labeled "across N farms", and opens the Wallet. It and the recent token activity come from the token service.

### 8. Exchanges and corrections

**8.1 Exchanges and corrections in the database.** `exchange_tokens_for_product()` and `correct_token_transaction()` ([api.md](../api.md) §6.8 and §6.9). They share the same rules:
- **The balance lock:** each locks the member's balance at that farm and refuses a change that would make it negative.
- **Retries:** a repeated `request_id` returns the first row without applying it again.
- **Amounts and owners from the server:** nothing from the request decides whose tokens move. Only a correction's amount comes from the administrator.

What's particular to each:
- **An exchange** is recorded by the farm that offers the product. The farm passes one of its own completed signups, and the member comes from that signup, never from an ID in the request. The cost is the product's token value times the quantity. A refusal says only that the balance is too low.
- **The farm's list of who can pay:** a function returns the members with a completed signup at the farm, each with their name and most recent opportunity and date, and that signup's ID.
- **A correction** is for administrators only. It points to the row it fixes, and the profile and farm come from that row.

Also included:
- **Services:** exchanges in the token service, and corrections in the admin service.
- **Tests:** each role; another farm's product; another farm's signup; a signup that isn't complete; a balance that's too low; a retry; two sessions spending the same balance at once; an exchange and a correction at the same time.

**8.2 Recording an exchange.** On the farm dashboard, near Your products. Not designed.
- The farm searches its past volunteers, picks the member by name and most recent opportunity, and picks a product and quantity.
- It confirms the cost, then records the exchange.
- The member sees it in their Wallet.

**8.3 A user's ledger, with Correct.** From a community member's page on the Users tab: their balance at each farm and their ledger rows, and `Correct` on each, which asks for the adjustment, shows the balance that would result, and asks to confirm. Not designed.

### 9. Real numbers on the admin home

- One administrator-only function, and its service, return the counts: farms, farms awaiting approval, pending evidence, evidence waiting five or more days, badges issued, tokens credited, and invitations not accepted.
- `useAdminHomeData()` calls it in place of the sample.
- Each Needs attention row opens its list.
- Tokens credited is real by now. Recent activity keeps its "will appear here" line until the audit log exists, and Pilot feedback is hidden.

### 10. Docs and final check

**Spec updates,** in the same branches as the work:
- [api.md](../api.md): a section for each new function, and §4, §5.3, §6.4 to §6.9, and §8 where they change, including §8's "Program-policy only" cells.
- [data-model.md](../data-model.md) and [security.md](../security.md): the new columns, the agreed opportunity statuses, the policies, and per-farm time zones in place of the single fixed one.
- [user-flows.md](../design/user-flows.md):
  - Flows 9, 10, 15 to 17, and 19;
  - new flows for approving a farm, finding and joining an opportunity, confirming volunteers, the Wallet, and recording an exchange.
- [ui-spec.md](../design/ui-spec.md), the [codebase guide](../codebase-guide.md), and [dev-env-setup.md](../dev-env-setup.md), whose SQL for approving a farm can go.
- The seed: an opportunity with signups, a completed signup with its credit, and an exchange.

**By hand:**
- Register a farm and finish setup. As an administrator, see it under Needs attention, open it, and approve it. The farm can then submit evidence without signing out.
- Create a criterion for No-Till, add fields, and turn it on. A farm sees the No-Till badge with that criterion. Edit it, and its version increases.
- Revoke a farm's badge with a reason. It verifies as Revoked, and the farm's Badges tab no longer shows it as earned.
- Start a review as a reviewer, then release it as an administrator. Another reviewer can start it.
- Find an invited user on the Users tab, and re-send an expired invitation.
- As an approved, listed farm, post an opportunity with two spots. Two community members sign up; a third can't. One withdraws, and the third can.
- After it starts, the farm marks one volunteer complete and one incomplete with a reason. The first sees the farm's tokens in their Wallet; the second sees the reason.
- The farm records an exchange for that member, picked from its past volunteers. Their balance drops, and an exchange beyond it is refused.
- As an administrator, correct that member's credit. Their Wallet shows the correction.
- As each other role, and signed out, none of the admin screens or functions can be reached, and farms, reviewers, and administrators can't join opportunities.

Then `npm run verify` and CI pass. Update this plan's status.
