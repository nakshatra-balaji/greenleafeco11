# Implementation Plan: Admin and Volunteering

**Status:** Draft, written 2026-11-13 as the admin plan and widened on 2026-11-15 to volunteering and tokens. It covers only what isn't built: the database side of farm approval is already built (GLE-149, [api.md](../api.md) §6.12) and isn't repeated here. Progress is recorded in the individual entries below. Its decisions were made by the project owner on 2026-11-15; the specs are updated to match as each step is built. On 2026-11-16 the project owner cut the admin part down to approving farms, adding criteria and badge types, and viewing farms, and split each step into separate database and services, and screens, entries. The rest of the admin work waits under [Later admin work](#later-admin-work). Exchanging tokens for products, formerly step 7, waits under [Later volunteering work](#later-volunteering-work). Work starts once the [badges plan](badges-and-discovery-plan.md) is finished. This plan takes over that plan's "Admin to-do" list. On 2026-11-17 the project owner brought cancelling an opportunity that has signups into the plan, as entry 4.3, to meet the iteration plan's 3A, and accepted terms versions and final decisions, as entry 5.4, to meet 3B and 3C.

**Progress, 2026-11-30:** every entry in steps 1 to 6 and 8 to 10 is built, and all of it is merged into `main` (PR #51). Step 7's docs and seed are done; its by-hand list hasn't been run as one pass (step 7). [Later admin work](#later-admin-work) and [Later volunteering work](#later-volunteering-work) haven't started.

## Goal

- **Admin:** an administrator approves farms, adds criteria and badge types, views every farm, and finds and manages users from the app, without SQL. Managing users means re-sending and revoking invitations, and turning a reviewer's access off and on. Revoking a badge or expiring it early is done from a farm's account on the Users tab (entry 9.2). Releasing a stuck review, correcting ledger mistakes, and real numbers on the admin home come later ([Later admin work](#later-admin-work)).
- **Volunteering and tokens:** an approved farm posts volunteer opportunities, and community members sign up or withdraw. The farm confirms who came, which credits that farm's tokens. Members see their tokens at each farm. Exchanging tokens for a farm's products comes later ([Later volunteering work](#later-volunteering-work)).

The audit log has its own plan, the [audit log plan](audit-log-plan.md). It was to be written last, but was built on 2026-11-17, alongside this plan's remaining screens.

## Where things stand

**Admin.** Updated 2026-11-30. The admin home was built from the Figma `admin-home` frame (GLE-114); its figures are now real, apart from tokens credited (see [Later admin work](#later-admin-work)). Every tab in its bottom bar works: Home, Users, Criteria, Audit log, and More.

| Task | Today |
|---|---|
| Approve a farm | Needs attention, the waiting list, and the farm's page with `Approve` (entry 1.2, GLE-169) |
| Create or edit criteria, evidence fields, and rubrics | The Criteria tab, a criterion's page, and Add New Criterion (entries 2.1 and 2.2) |
| Add or edit badge types | In the Criteria tab (entries 2.3 and 2.4) |
| Revoke a badge | From a farm account on the Users tab, with Expire early and each badge's history (entry 9.2, 2026-11-18) |
| Release a stuck review | The database function and service exist ([evidence plan](evidence-review-plan.md)); no screen ([Later admin work](#later-admin-work)) |
| Find a user | The Users tab, with search and the role and status filters (entries 8.1 and 8.2) |
| Revoke an invitation, or turn a reviewer's access off | From the Users tab's `•••` menu (entries 8.3 to 8.5) |
| Home numbers, Needs attention | Real, apart from tokens credited, which shows a dash. Recent activity is live from the audit log ([audit log plan](audit-log-plan.md)) |
| Audit log | Built in its own plan: the log, reading it as events, the Audit log tab, and Log Detail ([audit log plan](audit-log-plan.md)) |
| Reports | Not built |

Before steps 1 and 2, a new farm couldn't be approved and criteria couldn't be added without SQL. Both are done in the app now. The seed's six criteria are still placeholders until the client supplies the real ones.

**Volunteering and tokens.** Specified in the [data model](../data-model.md#volunteer_opportunities) (`volunteer_opportunities`, `volunteer_signups`, `token_transactions`, `profile_token_balances`), [api.md](../api.md) §5.3 and §6.4 to §6.9, and [architecture.md](../architecture.md) §6.4. The database and services are implemented as recorded below; GLE-178 also connects farm opportunity publishing and management.

| Task | Today |
|---|---|
| Post an opportunity | Approved farms can publish and manage opportunities (GLE-178) |
| The farm's opportunities and `Manage` | Real paged dashboard rows, separate saved-detail Manage page, and edit form (GLE-178); Manage layout follows the supplied mobile reference |
| Find and join opportunities | The Volunteer tab, an opportunity's page, and a signup's page, connected (entry 5.3, 2026-11-18) |
| My volunteering and the token figure on the community home | Real signups and the total across farms (entries 5.3 and 6.3, 2026-11-18) |
| "Volunteers needed" on the Farms tab's cards | Shown since entry 5.2: on a farm with an upcoming opportunity that has a spot left |
| Wallet | A card per farm and each farm's history, connected (entry 6.3, 2026-11-18); no Redeem for real farms |
| Tokens | The ledger and balances (entry 6.1); completing a signup credits the farm's tokens |
| Exchanges and corrections | Exchanges built 2026-12-08: members redeem at once, as the Wallet's frames show ([API](../api.md) §6.8; [remaining work plan](remaining-work-plan.md) §2). Corrections not built |

## Decisions

Project-owner decisions, 2026-11-15. Several settle points where the existing specs disagreed or were silent; those specs change when the step that depends on them is built (step 7 lists them).

### Admin

**Simplified for now: decided 2026-11-16.** The admin entries cover approving farms, adding criteria and badge types, and viewing farms. The decisions below still stand; what isn't in entries 1.1 to 3.2 waits for [Later admin work](#later-admin-work).
- A criterion can be edited until its first submission, then only turned on or off. So versions, the answered-field rules, the badge type lock, and `Delete` wait.
- Badge types can be added, edited, and turned on or off. Reordering waits.
- Farms are view only. Revoking a badge and hiding a farm wait.
- Reviews in progress, corrections, and the admin home's numbers wait, apart from the waiting-farms row. Users waited too, until 2026-11-17 (step 8).
- The More tab holds Farms and Sign out for now.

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
- **Revoking a badge** happens on the farm's badges page, reached from the farm's account on the Users tab (changed 2026-11-18 from an administrator's list of all farms; entries 3.2 and 9.2). A reason is required, and a confirm step says the farm must resubmit to earn the badge again.
- **Badge records: decided 2026-11-17** (step 9, for the iteration plan's 4B and 4C):
  - each criterion a badge was earned from records its approving reviewer. The farm and administrators see the reviewers' names; public verification doesn't;
  - every manual status change is kept in an append-only history, with the administrator, the reason, and the date, which is when the administrator acts;
  - administrators can also expire a valid badge early, with a reason. As with revoking, the farm's earlier approvals stop counting, so it resubmits; the badge verifies as expired, not revoked.
- **A rationale for every review decision: decided 2026-11-17** (step 10, for the iteration plan's 2B, "every decision requires a rationale"). Approving needs a reason too, which the farm sees as the reviewer's notes. Approvals already recorded without one are left as they are.
- **Hiding a farm from browsing** is a separate administrator-only setting on the farm, since listing is the farm's own choice and removing approval would also block its evidence.
  - No reason is asked for or stored. The farm records when it was hidden and by whom.
  - A hidden farm is left out of farm browsing, farm detail, and volunteer opportunities. Its badges still verify by ID.
  - The farm sees a line in Farm settings saying it isn't shown in browsing and to contact the program.
  - An administrator can unhide it at any time.

**Users: decided 2026-11-15** (Flow 15), **widened 2026-11-17**
- A user card shows the name, email, role, and status, for every role, to administrators only.
- Changing a user's role and deleting an account are left out. [api.md](../api.md) §3 lets administrators change another user's role, but nothing builds it.
- **Revoking a pending invitation** was left out on 2026-11-15 and is in from 2026-11-17, for the iteration plan ("only admins send, revoke, or resend invitations"; "revoked invitations grant nothing").
  - Sending an invitation already creates the invitee's login and profile, so revoking deletes that unused login, and its link stops working. The invitation is kept and shows as Revoked.
  - The email can be invited again later.
- **Turning a reviewer's access off** is in from 2026-11-17, for the iteration plan ("an admin can disable a reviewer").
  - The reviewer can still sign in, but can't start or decide a review. An administrator can turn their access back on.
  - Their past decisions are kept, since reviews record who made them.
  - Only reviewers can be turned off, not administrators or other roles.
- **One role per account** (iteration plan, reworded 2026-11-17). An administrator who also wants to review uses a second, reviewer account, invited to a different email address. Administrators can't review.
- **Statuses:** Active, Invited, Invitation expired, Revoked, and Disabled.
- **The `•••` menu:**
  - "Re-send invitation" on an expired or revoked invitation;
  - "Revoke invitation" on a pending one;
  - "Turn off reviewing", or "Turn on reviewing", on a reviewer.

**Admin home: decided 2026-11-15**
- A real build never shows samples. Each part says what it's waiting for, or is hidden:
  - Tokens credited shows a dash until tokens exist (entry 6.1);
  - Recent activity is live from the audit log, and `See audit log` opens it ([audit log plan](audit-log-plan.md) step 3);
  - Pilot feedback is hidden, since nothing stores feedback.

**Navigation: decided 2026-11-15**
- The More tab is a short menu: Farms, Reviews in progress, and Sign out, which moves there from the end of the home page.

**Program-policy access: decided 2026-11-15**
- Administrators get no access to editing a farm's products, editing evidence drafts, or confirming volunteer completion. The three "Program-policy only" cells in [api.md](../api.md) §8 become "No".

### Volunteering

**Simplified for now: decided 2026-11-16.** Exchanges wait for [Later volunteering work](#later-volunteering-work). The exchange decisions under Tokens below still stand for when they're built.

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
- **Cancelling an opportunity that has signups** was left out on 2026-11-15 and is in from 2026-11-17 (entry 4.3), for the iteration plan's 3A:
  - only before it starts. Once it has started, the farm marks each volunteer instead;
  - the reason is optional, at most 500 characters, and shown to the volunteers;
  - it's final, with no undo: it stops accepting volunteers, and can't be edited or reopened;
  - its signups are kept, and the volunteers see it as cancelled by the farm. Nobody can join or withdraw, and nobody is marked or credited for it;
  - deleting is unchanged: only while nobody has ever signed up.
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
- **Signups close** when the opportunity starts, when the farm stops accepting volunteers or cancels it, or when every spot is taken. This is checked when joining, not only when the list loads.
- **No other limits.** A member can sign up at several farms, even for overlapping times.
- **The terms the member accepted** are kept with the signup (decided 2026-11-17, entry 5.4, for the iteration plan's 3B):
  - an opportunity's terms are numbered versions: the schedule, token amount, completion requirements, safety information, and accessibility. The title, description, and capacity aren't terms;
  - joining sends the version the member read, and is refused if the farm has changed the terms since;
  - completing credits the token amount of the accepted version (3D).
- **Joining again after withdrawing** is allowed while there's room. It reuses the member's one signup: back to signed up, with the cancelled time cleared and a new sign-up time. A member the farm has marked complete or incomplete can't join again.
- **What a farm sees of its volunteers:** each one's name and signup status, and nothing else. The community [consent disclosure](../design/consent-disclosures.md) already covers this. Volunteers who withdrew aren't listed.
- **What members see of each other:** nothing, only the spots left.
- **Contacting volunteers** isn't possible in the app.

**Confirming completion: decided 2026-11-15**
- **When.** The farm can mark a signup from the opportunity's start time onward, with no deadline. Nothing completes or fails by itself. Only an active signup can be marked.
- **A reminder.** The dashboard row of a past opportunity shows "N volunteers to confirm" until every signup is marked.
- **Complete is final,** because it credits tokens and the ledger is never edited. `Complete` asks the farm to confirm. A wrong Complete is fixed by an administrator's correction ([api.md](../api.md) §6.9), which is refused if the member has already spent the tokens.
- **Incomplete is final too** (changed 2026-11-17, entry 5.4, for the iteration plan's 3C: "one final completed or not-completed decision"). It was changeable to Complete from 2026-11-15, because a correction needs a ledger row and an incomplete signup has none. Now a wrong Incomplete can't be fixed in the app; it's fixed outside it, as deleting a farm is.
- **Who decided and when** is kept on the signup (decided 2026-11-17), as well as in the audit log.
- **The incomplete reason** is required, at most 500 characters, and shown to the volunteer. The farm's form says so.
- **What the member sees** under My volunteering, worked out and not stored:
  - Upcoming: signed up, and the opportunity hasn't ended;
  - Awaiting confirmation: the opportunity has ended and the farm hasn't marked the signup;
  - Completed, with the tokens earned;
  - Not completed, with the farm's reason;
  - Cancelled by the farm, with its reason if it gave one (decided 2026-11-17, entry 4.3).
- Withdrawn signups aren't shown on the home.

**Tokens: decided 2026-11-15**
- **Balances.** Tokens are per farm and can't be combined ([data model](../data-model.md#token_transactions)).
  - The Wallet has a card for each farm the member has tokens or history with: the farm's name and balance, linking to the farm's page for its products.
  - Below is the history, newest first: credits with the opportunity, exchanges with the product and quantity, and corrections as "Adjustment by Wundergrow".
  - The community home keeps the frame's one figure, the total, labeled "across N farms", and it opens the Wallet.
  - A farm that has since unlisted or been hidden still appears in the member's own Wallet.
- **Corrections** are made on a community member's page, opened from the Users tab.
  - The page shows the member's balance at each farm and their ledger rows, newest first.
  - `Correct` on a row asks for the adjustment, shows the balance that would result, and asks to confirm. No reason is asked.
  - Administrators only. Farms can't correct their own exchanges.
- **Exchanges: the farm picks the member from its own volunteers.** There's no member code. (Built later: [Later volunteering work](#later-volunteering-work).)
  - **Replaced 2026-12-08:** redeeming is instant. The member redeems a product from the farm's wallet and the tokens are spent at once, with no step for the farm. Each product gets an ID in the public farm detail so the member can name it ([remaining work plan](remaining-work-plan.md) §2). The points below about the farm picking the member no longer apply. The farm still never sees the balance.
  - Only someone who has completed an opportunity at a farm can hold that farm's tokens, so everyone who could pay is among the people the farm has marked complete.
  - `Record an exchange` lists them, searchable, each with their name and their most recent opportunity and date, so two people with the same name can be told apart.
  - The farm sends that completed signup, and the server works out the member from it. The exchange function stops taking the member's profile ID ([api.md](../api.md) §6.8).
  - The farm never sees the member's balance or internal ID. If the balance is too low, it's told only that.
  - A farm could record an exchange for a past volunteer who isn't there. The member sees every exchange in their Wallet, and an administrator can correct it.
  - If that's ever misused, the next step is exchanges the member starts and the farm confirms.

## Out of scope

- Changing another user's role, and deleting users or farms. A farm that shouldn't be in the program is still deleted outside the app.
- [Later admin work](#later-admin-work), until it's fleshed out: revoking badges, hiding farms, reviews in progress, corrections, the admin home's numbers, and the fuller criteria and badge type rules.
- [Later volunteering work](#later-volunteering-work): exchanging tokens for a farm's products.
- The audit log, including the admin home's Recent activity ([audit log plan](audit-log-plan.md)).
- Reports and export (Flow 20), and pilot feedback.
- Notifications, including reminders before an opportunity.
- Recurring opportunities, and saved drafts of an opportunity.
- QR codes, and member codes for exchanges.
- Browsing farms or opportunities while signed out.

## Waiting on the client

Nothing here blocks the plan.

- **The real criteria,** their fields and rubrics, and which badge type each belongs to. They're left for the handover to the client (decided 2026-11-15). The placeholder criteria stand in until then, and once step 2 is built an administrator enters the real ones in the app.
- **Consent wording,** only if farms should later see more of their volunteers than their names, such as an email address.

## Overview

The admin part and the volunteering part don't depend on each other, so they can be built side by side.

The admin part is cut down to what the pilot needs: approving farms, adding criteria and badge types, and viewing every farm (project owner, 2026-11-16). The rest waits under [Later admin work](#later-admin-work), to be fleshed out once these are done. Exchanges wait too, under [Later volunteering work](#later-volunteering-work).

Each entry is either **database and services** work or **screens**, so each can be its own ticket:
- A screens entry needs the entries listed under Needs, which include the database and services it's built on.
- Each entry includes its own tests: database tests (pgTAP) and service tests, or screen tests.
- Nothing has a design unless noted, so the screens use existing components and are marked `TODO(design)`.

| Entry | Kind | Needs |
|---|---|---|
| **Admin** | | |
| **1. Farm approval** | | |
| 1.1 Farm approval service | Database and services | |
| 1.2 Waiting list, farm page, and Approve | Screens | 1.1 |
| 1.3 The farm sees its approval without signing out | Screens | |
| **2. Criteria and badge types** | | |
| 2.1 Saving criteria and their fields | Database and services | |
| 2.2 Criteria tab, criterion page, and Add New Criterion (designed) | Screens | 2.1 |
| 2.3 Saving badge types | Database and services | |
| 2.4 Badge types in the Criteria tab | Screens | 2.2, 2.3 |
| **3. Viewing farms** | | |
| 3.1 Listing every farm | Database and services | |
| 3.2 More menu (its Farms list dropped, 2026-11-18) | Screens | 1.2, 3.1 |
| **Volunteering and tokens** | | |
| **4. Opportunities** | | |
| 4.1 Opportunities and posting rules | Database and services | |
| 4.2 Create opportunity, the dashboard's list, and Manage | Screens | 4.1 |
| 4.3 Cancelling an opportunity that has signups | Database, services, and screens | 4.1, 4.2 |
| **5. Signing up** | | |
| 5.1 Joining and withdrawing | Database and services | 4.1 |
| 5.2 Finding opportunities | Database and services | 4.1 |
| 5.3 Volunteer tab, opportunity page, and My volunteering | Screens | 5.1, 5.2, 5.4 |
| 5.4 Accepted terms versions and final decisions | Database and services | 5.1, 6.1 |
| **6. Completion and tokens** | | |
| 6.1 The ledger, balances, and confirming completion | Database and services | 5.1 |
| 6.2 The farm's volunteers on Manage | Screens | 4.2, 6.1 |
| 6.3 Wallet and the community home's token figures | Screens | 6.1 |
| **Users** | | |
| **8. Users** | | |
| 8.1 Listing users | Database and services | |
| 8.2 The Users tab (designed) | Screens | 8.1 |
| 8.3 Revoking a pending invitation | Database, services, and the invite function | 8.1 |
| 8.4 Turning a reviewer's access off and on | Database and services | 8.1 |
| 8.5 Revoke and reviewer access on the Users tab | Screens | 8.2, 8.3, 8.4 |
| **Badges** | | |
| **9. Badge records** | | |
| 9.1 Approving reviewers and status history | Database, services, and the farm's badge page | |
| 9.2 Revoke and Expire early from the Users tab, with each badge's history | Database, services, and screens | 8.2, 9.1 |
| **Reviews** | | |
| **10. A rationale for every decision** | Database, services, and the decision screen | |
| **7. Docs and final check** | | Everything |

## Steps

Rules for every step:
- Schema changes go in new migrations; merged migrations aren't edited. Regenerate the TypeScript types after each one (`npm run db:types`).
- Every protected action is checked in the database, by a policy or by a function that refuses the wrong caller (42501). A screen's route guard is not the check.
- Everything runs as the signed-in user. No elevated key goes in the app.
- Database tests cover each role and signed-out callers, not only the intended one.
- Workflows that must hold under retries or simultaneous requests get a test for that, and a check with two database sessions: capacity, credits, exchanges, and corrections.
- Farm columns are read by name, never `select *` (GLE-149).

### 1. Farm approval

These build on the database functions GLE-149 added, `farms_awaiting_approval()` and `approve_farm()` ([api.md](../api.md) §6.12).

**1.1 Farm approval service** · Database and services · **Done (2026-11-16).** In `src/services/admin-service.ts`, tested by `admin-service.test.ts` (9 tests).
- A new admin service with `listFarmsAwaitingApproval()` (setup finished, not approved, oldest first) and `approveFarm(id)`.
- No database changes. `farms_awaiting_approval()` already returns the details the farm's page shows, up to 50 farms a page. `approve_farm()` already records when and by whom, and is safe to repeat.
- Tests: the service's mapping and each refusal (not an administrator, setup not finished).
- **As built:**
  - A page is 50 farms. The service asks for 51 to tell whether another page follows, and returns an opaque `nextAfter` cursor for it.
  - The cursor keeps `setup_at` as the database's own text, since a JavaScript date would drop its microseconds and repeat or skip a farm.
  - Every farm detail except the name and dates may be null, since the table allows it.
  - Approving has its own messages: "This farm hasn't finished setup yet, so it can't be approved", and, for an unknown farm, that it may have been removed. The database gives an unknown farm the same refusal as a caller who isn't an administrator.
  - Checked against a throwaway seeded stack: the administrator lists and approves Juniper Ridge Farm; the member and the farm are refused; and the cursor resumes exactly after a real row.

**1.2 Waiting list, farm page, and Approve** · Screens, over 1.1 · **Implemented (GLE-169).**
- Needs attention on the admin home gets a real "N farms awaiting approval" row, which opens the list. The rest of the home stays as it is ([Later admin work](#later-admin-work)).
- The list shows each waiting farm's name, city and state, and sign-up date, oldest first. It shows the first page of 50, which is plenty for the pilot.
- A farm's page shows the farm's name, contact person, phone, email, full address, bio, and sign-up date (decided 2026-11-13), with `Approve` and a confirm step that says approval can't be undone. It takes the farm from the screen that opens it, so 3.2 can reuse it.
- Loading, empty ("No farms are waiting"), and failure states. Home shows “50+” when the queue exceeds the first page. The queue refreshes after approval, and Home reloads the count when it comes back into view.

**1.3 The farm sees its approval without signing out** · Screens · **Done (2026-11-16).** Today the app reads `approval_status` once, at sign-in. The farm dashboard reloads the farm when it opens, through the farm service's existing `getMyFarm()`. No database or service changes.
- **As built:** `useFarmApprovalRefresh()` in `src/hooks/use-farm-approval-refresh.ts`, called by the farm dashboard, tested by `farm-approval-refresh.test.tsx` (7 tests).
  - While the farm is waiting, it reads the farm whenever the dashboard comes into view, and also whenever the app returns to the foreground, since a farm waiting on its phone usually leaves the app open in the background. Once approved, it stops.
  - It takes only the approval and its time from what it reads, through the auth provider's `setFarm()`, so a settings edit saved in the meantime isn't replaced, and the screen doesn't reload.
  - A failed read changes nothing; the next one tries again.

### 2. Criteria and badge types

Simplified (2026-11-16): a criterion can be edited until its first submission, and after that only turned on or off. Versions, the answered-field rules, and deleting wait ([Later admin work](#later-admin-work)).

**2.1 Saving criteria and their fields** · Database and services · **Done (2026-11-17, GLE-171).**
- One function saves a criterion and its fields together, so a criterion is never left half-saved: a new one, or one that has never had a submission.
- A second turns a criterion on or off, whether or not it has submissions.
- Rules: the name isn't blank; field positions are unique; a criterion needs a badge type, a field, and a rubric to be turned on; a criterion with a submission can't be changed, only turned on or off.
- Turning a criterion off keeps the decided effects: its drafts can't be submitted (`submit_evidence()` already refuses), submissions waiting for review can still be decided, and its approvals stop counting toward a badge.
- The criteria service gets the administrator's reads (inactive criteria too) and these writes.
- Tests: each role; a change to a criterion with a submission; turning one on without a field or rubric; a draft in progress when its criterion is turned off; the badges plan's rule that only active criteria count.
- **As built:**
  - Migration `20261117100000_criteria_management.sql`, tested by `criteria_management.test.sql` (41 checks); the criteria service's `listAllCriteria()`, `saveCriterion()`, and `setCriterionActive()` (7 more tests).
  - `save_criterion()`, `set_criterion_active()`, and `admin_criteria()` ([api.md](../api.md) §6.14). A new criterion starts inactive, as a draft.
  - **A farm's unsubmitted draft counts as a submission,** so it locks the criterion too: a draft already holds answers to its fields. It matches the decided labels, where Draft means never had a submission.
  - **Saving replaces the fields,** since nothing answers them yet; their IDs change on each save.
  - **An active criterion keeps a rubric and a field** when it's edited, as turning it on needs.
  - **`admin_criteria()`** gives each criterion's `has_submissions`, for the Draft and Inactive labels and for knowing when editing is locked, since administrators can't read farms' drafts.
  - Checked through the service on a throwaway seeded stack, as the seeded administrator, reviewer, and farm.

**2.2 Criteria tab, criterion page, and Add New Criterion** · Screens, over 2.1 · **Implemented (GLE-172).** From the Figma frames (`regenerative-criteria-list`, `-detail`, and the creation frames).
- The list groups criteria by badge type and shows which are drafts (inactive and never submitted) and which are inactive.
- Add New Criterion edits the name, description, rubric, badge type, and fields. The criterion page edits the same until the criterion's first submission; after that it's read-only, with a way to turn it on or off.
- Turning a criterion on shows the administrator a note that farms working toward that badge will need it too.
- The frames' `Delete` isn't offered yet; turning a criterion off stands in for it.
- Add Evidence Field opens an inline editor for the name, type, help text, and required setting, with inline validation for a missing name or type. The form saves new criteria as drafts, and status changes apply to the saved version.
- The home's `Manage criteria` button opens the tab.
- The reviewer's read-only Criteria screen (GLE-160) may share its list and detail views.

**2.3 Saving badge types** · Database and services · **Done (2026-11-17, GLE-173).** Today badge types change only by migration.
- Administrators add a badge type, edit its name, description, icon, and duration, and turn it on or off, through the badge service. The icon is one of the six the app has.
- A new type goes after the others. Reordering waits.
- Badge types aren't deleted, only turned off.
- A changed duration applies from the next issue or renewal; badges already issued keep their expiry date.
- Tests: each role; a duplicate name; an icon outside the six; an issued badge's expiry after its type's duration changes.
- **As built:**
  - Migration `20261117110000_badge_type_management.sql`, tested by `badge_type_management.test.sql` (29 checks); the badge service's `listAllBadgeTypes()`, `saveBadgeType()`, and `setBadgeTypeActive()` (7 more tests).
  - `save_badge_type()` and `set_badge_type_active()` ([api.md](../api.md) §6.15).
  - **A new type starts turned off,** like a new criterion, so its criteria can be added before farms see it.
  - **Adds are serialized,** so two administrators adding at once can't take the same position.
  - Checked through the badge and criteria services on a throwaway seeded stack: a new type, given a criterion and turned on, reached farms' Badges tab; Willow Creek's Soil Health badge still verified while Soil Health was off.

**2.4 Badge types in the Criteria tab** · Screens, over 2.3 · **Done (2026-11-17, GLE-174).** Not designed.
- The Criteria tab lists the badge types, with a way to add one and an edit page for each.
- Saving a changed duration asks the administrator to confirm that farms' progress toward the badge may change.
- **As built:** `criteria.tsx`, `badge-type.tsx`, and their presentation components list active and inactive types, add and edit each field, select one of the six icons, turn a type on or off, and show loading, empty, retry, validation, and saving states. `admin-badge-types.test.tsx` covers the list, actions, states, fields, icons, and duration confirmation. The admin home's Manage criteria action opens the tab. The Criteria tab links to the badge-type list and editor alongside the criterion groups.

### 3. Viewing farms

**3.1 Listing every farm** · Database and services · **Done (2026-11-17, GLE-175).**
- A new administrator-only function lists every farm by name, with its approval and listing state and the details the farm's page shows.
- The admin service gets it, and the farm's badges with their status. Administrators already read every badge.
- Tests: each role, and that a farm still reads only its own row.
- **As built:** migration `20261117120000_admin_farm_listing.sql` adds `admin_farms()` ([api.md](../api.md) §6.16), with stable name-and-ID cursor pages and all farm-page details. `admin_farm_listing.test.sql` has 17 role, privacy, mapping, ordering, and paging checks. `admin-service.ts` adds `listFarms()` and `listFarmBadges()`, covered with five focused service tests; badge status is derived as valid, expired, or revoked. Entry 3.2 will place these services on screen.

**3.2 More menu** · Screens, over 1.2 and 3.1. **Done (2026-11-18).**
- The More tab opens `admin-more.tsx` from every admin page, and Sign out has moved there from the admin home (`admin-more.test.tsx`).
- **The Farms list is dropped** (project owner, 2026-11-18). The Users tab already lists every farm account, so a farm's badges open from its account there instead (entry 9.2). Waiting farms keep their own list and `Approve` (entry 1.2). `admin_farms()` and `listFarms()` stay, for the admin home's farm count.

### 4. Opportunities

**4.1 Opportunities and posting rules** · Database and services · **Done (2026-11-16, GLE-177).** `volunteer_opportunities` as in the [data model](../data-model.md#volunteer_opportunities), with the decided columns and limits.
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
- **Services:**
  - a new volunteer service with the farm's own opportunities (with signup counts), and posting, editing, deleting, and changing status;
  - `farm-service` saves the farm's own time zone, for 4.2's Farm settings field.
- Tests: each role; an unapproved farm; another farm's opportunity; each rule; the locks with a signup, and after everyone withdraws; the zone for a one-zone state, a two-zone state, and a changed state; a zone outside the list.
- **As built:**
  - Migrations `20261116200000_farm_time_zones.sql` and `20261116200100_volunteer_opportunities.sql`, tested by `farm_time_zones.test.sql` (19 checks) and `volunteer_opportunities.test.sql` (50). `src/services/volunteer-service.ts` (15 tests), `farm-service.ts`'s time zone, and `src/constants/us-time-zones.ts`.
  - **The signups table is created here,** with no access from the app, because the locks, the delete rule, and the signup counts depend on it. Entry 5.1 adds joining, withdrawing, and who reads signups.
  - **The zones** are Eastern, Central, Mountain, Arizona, Pacific, Alaska, and Hawaii. A state's name or two-letter code finds its zone. A state with no known zone keeps the zone the farm had.
  - **A zone picked in the same save as a new state wins.** Farm settings saves every field at once, so sending the farm's current zone with a new state sets the new state's zone.
  - **The start must be in the future when rescheduling, as well as when posting.**
  - **The farm's list** is `my_volunteer_opportunities()` ([api.md](../api.md) §6.13): latest start first, 50 a page, with the spots taken, whether the terms are locked, and whether it can be deleted.
  - **Deleting a farm deletes its opportunities and their signups** (project owner, 2026-11-16), as it does its badges. The data model had them restrict the delete, which would have kept a farm with opportunities from being deleted at all. A farm still can't delete one opportunity that anyone signed up for.
  - Checked against a throwaway seeded stack through both services, as an approved farm, a waiting farm, another farm, and a member.

**4.2 Create opportunity, the dashboard's list, and Manage** · Screens, over 4.1 · **Implemented (2026-11-17, GLE-178).**
- `Post opportunity` saves through the service. The weekly repeat toggle, `Save as draft`, and the form's preview-only notes go.
- The service takes the start and end as instants, so the screen turns the date and times the farm typed, in the farm's zone, into them.
- The form says which zone its times are in, and every screen that shows an opportunity's times labels them with the farm's zone.
- Farm settings gets a Time zone field with the detected zone. Changing it warns the farm to check the times of opportunities it has already posted, since they keep their exact moment.
- After posting, an unlisted farm is told volunteers can't see the opportunity until it lists itself.
- The dashboard's "Your volunteer opportunities" shows the farm's real opportunities: status (`Active`, `Full`, or ended), date, and "x of y spots filled". The sample rows stay behind the sample toggle.
- `Manage` opens the opportunity, not designed: its details, editable in the same form as far as the locks allow, `Stop accepting volunteers` or `Start accepting volunteers`, and `Delete` while nobody has signed up. Entry 6.2 adds its volunteers.

- **As built:** the `create-opportunity.tsx` route posts and edits opportunities by ID; the dashboard now opens a separate `manage-opportunity.tsx` saved-detail page with an Edit opportunity action and volunteer management; `farm-opportunities.tsx` lists real paged records and reloads on focus. Farm settings saves the selected US zone. `opportunity-time.ts` converts wall-clock input independently of device zone, rejects invalid/repeated daylight-saving times, and preserves unchanged event instants through the form. Manage uses existing farmer styles pending final designs; GLE-183's volunteer actions remain separate.
- **Verification:** screen tests cover posting, unlisted feedback, validation/retry, approval restrictions, locked edits, status changes, confirmed deletion, dashboard paging/navigation, and time-zone settings. Time conversion tests cover seasonal offsets, Arizona, invalid dates, and daylight-saving transitions. Browser/device visual testing remains a manual follow-up. The initial local database run found missing repository migrations. Applied the pending migrations with `supabase migration up --local --include-all` without resetting local data; all 37 database test files (954 checks) then passed.

**4.3 Cancelling an opportunity that has signups** · Database, services, and screens, over 4.1 and 4.2 · **Implemented (2026-11-17, GLE-190).** Added by the project owner's decisions of 2026-11-17, under [Volunteering](#volunteering) above, for the iteration plan's 3A. One ticket, since it's small.
- **Database:** `cancelled_at` and an optional `cancelled_reason` on `volunteer_opportunities`, and `cancel_volunteer_opportunity()` ([api.md](../api.md) §6.13) for the owning, approved farm, before the start. Cancelling again returns it unchanged.
- **Final:** a trigger refuses any change to a cancelled opportunity, whichever way the row is changed. Joining, withdrawing, and marking are refused on it, so nothing is credited.
- **Its signups** keep their status. `my_volunteer_signups()` says when the farm cancelled and why, and `my_volunteer_opportunities()` gives the farm the same.
- Finding opportunities and "volunteers needed" already show only opportunities accepting volunteers, and cancelling stops that, so they're unchanged.
- **Services:** the volunteer service's `cancelOpportunity()`, a cancelled opportunity's fields, and a "cancelled by the farm" standing for My volunteering. The audit log reads it as "Opportunity cancelled", with the reason as its notes.
- **Screens:** Manage gets `Cancel opportunity` where Delete isn't allowed, before the start, with an optional reason and a confirm step. A cancelled one opens read-only, marked Cancelled, with the date and reason, and its dashboard row says Cancelled. Members see the standing once entry 5.3 builds My volunteering.
- **As built:**
  - Migration `20261117150000_cancel_volunteer_opportunities.sql`, tested by `cancel_volunteer_opportunities.test.sql` (38 checks). It redefines `check_volunteer_opportunity()`, `withdraw_volunteer_signup()`, and `verify_volunteer_completion()`, and drops and recreates `my_volunteer_opportunities()` and `my_volunteer_signups()` with the new columns.
  - The volunteer service (7 more tests), the audit wording (2 more), and Manage and the dashboard's list (5 more screen tests).
  - **Checked** with two database sessions on a throwaway stack: a cancel that arrived during a join waited, then cancelled with the signup kept; a join that arrived during a cancel waited, then was refused.

### 5. Signing up

**5.1 Joining and withdrawing** · Database and services · **Done (2026-11-16, GLE-179).** `volunteer_signups` as in the [data model](../data-model.md#volunteer_signups), with `join_volunteer_opportunity()` and `withdraw_volunteer_signup()` ([api.md](../api.md) §6.4 and §6.5). Entry 4.1 already created the table, with no access from the app; this entry adds the functions and who reads it.
- Community members only, on opportunities they can see (5.2) that are accepting volunteers, haven't started, and have room.
- **Capacity:** joining locks the opportunity, so simultaneous joins can't overfill it. Tested with two database sessions as well as in pgTAP.
- **Retries:** joining twice returns the existing signup. Joining again after withdrawing reuses it, with a new sign-up time, if there's room.
- **Withdrawing:** the owner only, before the opportunity starts. It sets `cancelled` and `cancelled_at` and deletes nothing.
- **Access:** members read their own signups. A farm reads its opportunities' signups that aren't cancelled, with each volunteer's name and status only, through a function, since farms can't read profiles.
- **Deleting a member deletes their signups** (project owner, 2026-11-16), as a farm's do.
- **Service:** joining, withdrawing, the member's own signups, and the farm's view of its volunteers, in the volunteer service.
- **As built:**
  - Migration `20261116220000_volunteer_signups.sql`, tested by `volunteer_signups.test.sql` (43 checks); the volunteer service's `joinOpportunity()`, `withdrawSignup()`, `listMySignups()`, and `listOpportunityVolunteers()` (12 more tests).
  - **Who can join** is decided here, not by 5.2's function: approved, listed farms only. Hidden farms join the rule when hiding is built ([Later admin work](#later-admin-work)).
  - **A full opportunity** raises its own database code, `GL001`, which the app shows as `CAPACITY_REACHED`: "This opportunity is full."
  - **A signup marked complete or incomplete** can't rejoin or withdraw (confirmed 2026-11-16).
  - **Reading:** members read their own signups directly. `my_volunteer_signups()` gives My volunteering each opportunity and farm, with its zone, and leaves out withdrawn signups; `opportunity_volunteers()` gives a farm its volunteers' names and statuses ([api.md](../api.md) §6.4 and §6.5). The service works out each signup's standing: upcoming, awaiting confirmation, completed, or not completed.
  - **Checked:**
    - with two database sessions on a throwaway stack: two members taking the last spot at once, where the second waited for the first, then was told it was full; and one member joining twice at once, which left one signup;
    - through the service, as the seeded farm and member.

**5.2 Finding opportunities** · Database and services · **Done (2026-11-16, GLE-180).**
- A function in the style of farm browsing (GLE-150), and its service: upcoming opportunities of approved, listed farms, for signed-in community members, a page at a time.
- Each row has the farm's name, city, and state, the schedule, the token amount, the spots left, whether it's full, and whether the caller has signed up. The server works out fullness; joining still checks it again.
- Farm detail's list of a farm's upcoming opportunities (5.3) needs them by farm: a farm filter here, or `get_public_farm()` carrying them.
- The Farms tab's "volunteers needed" marker would need farm browsing's results to carry it. Needs a decision first: what counts, such as an upcoming opportunity with spots left.
- **As built:**
  - Migration `20261116230000_find_volunteer_opportunities.sql`, tested by `find_volunteer_opportunities.test.sql` (24 checks); the volunteer service's `findOpportunities()` (3 more tests).
  - `list_volunteer_opportunities()` ([api.md](../api.md) §5.3): soonest first, 20 a page, with each opportunity's public details, the spots left, full, the farm and its zone, and the caller's own active signup, for Withdraw.
  - **Farm detail** uses its farm filter (`p_farm_public_id`), rather than `get_public_farm()` carrying opportunities, so one function and one paging scheme serve both.
  - **"Volunteers needed"** (project owner, 2026-11-16): a farm has at least one upcoming opportunity accepting volunteers with a spot left. Farm browsing carries it as `volunteers_needed`, and the Farms tab's cards show it.
  - Checked through the services on a throwaway seeded stack: the marker came and went as spots filled, a member withdrew, and an opportunity stopped.

**5.3 Volunteer tab, opportunity page, and My volunteering** · Screens, over 5.1 and 5.2. From the Figma `community-volunteer*` frames (GLE-181). · **Implemented (2026-11-18).**
- The community home's Volunteer tab, and `Find volunteer opportunities`, open the list: loading, empty, and error states, and paging.
- An opportunity's page has its details, the farm, the spots left, and `Sign up` or `Withdraw`. `Sign up` accepts the terms shown, sending their version (entry 5.4); if the farm has changed them since, the page says so and shows the new terms.
- My volunteering on the community home shows the member's real signups: upcoming, awaiting confirmation, completed with the tokens earned, not completed with the farm's reason, or cancelled by the farm with its reason (entry 4.3).
- Farm detail (badges plan 3.5) lists the farm's upcoming opportunities. **Done 2026-11-17:** the community farm page (from GLE-157-farm-discovery) shows the farm, its valid badges, and its first two opportunities from `getFarm()` and `findOpportunities({ farmPublicId })`.
- **As built:**
  - GLE-181 built the screens over labeled samples; `use-volunteer.ts` now reads `findOpportunities()`, `listMySignups()`, and `getOpportunityTerms()`, and writes through `joinOpportunity()` and `withdrawSignup()`. The samples stay as previews in development builds: the tab's `?preview=sample`, and any `sample-` ID.
  - A member can hold several signups, as [Volunteering](#volunteering) decided ("No other limits"). GLE-181's one-at-a-time rule, which only the screens enforced, is gone (confirmed by the project owner, 2026-11-18): the tab shows a card for each signup that isn't decided yet, soonest first, above the open opportunities the member hasn't joined, and each card opens that signup's page by its ID. `TODO(design)`: the cards say "Your opportunity", not the frame's "Your current opportunity".
  - An opportunity's page finds it by reading the list a page at a time (there's no single-opportunity read for members), narrowed to the farm when its page opened it. A refused sign-up shows the server's reason above the button and reloads the page, so changed terms show at once; signing up again accepts them.
  - A signup's page shows the opportunity's times now and the terms version the member accepted, which is the version members can read (api.md §6.4). Its status is the server's standing; an upcoming one shows Today on its day in the farm's zone. Withdraw shows only while it's upcoming, and an outcome line gives the tokens earned or the farm's reason.
  - Times are in the farm's zone. Opportunities don't repeat, so the frames' Repeats row says "Does not repeat".
  - The farm page's opportunity rows open the opportunity, and "See all" opens the tab narrowed to that farm ("Showing opportunities at …", with "Show every farm"); the member's own cards are left out there.
  - My volunteering shows the latest five signups, each standing in words. The home loads whenever it comes into view, with Try again after an error.
  - Each screen loads when it comes into view; reload calls the loader directly (`use-focused-load.ts`), since the React Compiler drops a counter that's only a dependency.
  - Tests: `volunteer.test.tsx` (29) and `community-home-data.test.tsx` (4), with the services mocked. Checked in the web app on a throwaway stack as the seeded member: the home's total and My volunteering, signing up, a farm changing the terms mid-sign-up, two signups at once, withdrawing, the farm page's rows and "See all", and the Wallet (30 checks, no page errors).

**5.4 Accepted terms versions and final decisions** · Database and services, over 5.1 and 6.1 · **Implemented (2026-11-17, GLE-194 and GLE-195).** Added by the project owner's decisions of 2026-11-17, under [Volunteering](#volunteering) above, for the iteration plan's 3B, 3C, and 3D.
- **Terms versions:** `volunteer_opportunity_terms` keeps each version of an opportunity's terms ([data model](../data-model.md#volunteer_opportunity_terms)), and `volunteer_opportunities.terms_version` the current one. Triggers number and record them whichever way the row changes; a version is never changed.
- **Joining** takes the version the member read, `join_volunteer_opportunity(p_opportunity_id, p_terms_version)` ([api.md](../api.md) §6.4), refused with `GL002` (`CONFLICT`) if the terms have changed since. The signup keeps the version and when it was accepted; rejoining accepts the version current then.
- **Final decisions:** complete and incomplete are both final, enforced by a trigger as well as `verify_volunteer_completion()`. The signup records `decided_at` and `decided_by`.
- **The credit** is the accepted version's token amount, and the ledger's own check now compares a credit against it.
- **Reading:** finding opportunities gives each one's version; the farm's list, My volunteering, and the farm's volunteers give the versions and decision times; `volunteer_opportunity_terms_version()` reads one version.
- **Services:** `joinOpportunity(id, termsVersion)`, `getOpportunityTerms()`, and the new fields, in the volunteer service. The audit log shows a version as part of its opportunity's event, and a change to the terms as "Opportunity terms changed".
- **As built:**
  - Migration `20261117160000_volunteer_terms_versions.sql`, tested by `volunteer_terms.test.sql` (47 checks). Existing opportunities' terms became their version 1, existing signups accepted it when they signed up, and existing decisions were dated by the signup's last change and credited to the farm's account.
  - It drops the one-argument `join_volunteer_opportunity()`, and drops and recreates `list_volunteer_opportunities()`, `my_volunteer_opportunities()`, `my_volunteer_signups()`, and `opportunity_volunteers()` with the new columns. `admin_audit_events()` counts a version as part of its opportunity.
  - The earlier tests now join with a version, expect Incomplete to be final, and list the versions table among those a farm's deletion empties.
  - The volunteer service (5 more tests, with the join tests reworked) and the audit wording (2 more).
  - **Checked** with two database sessions on a throwaway stack: a join with version 1 that waited on the farm's edit was refused as changed; a join that got in first kept version 1 while the opportunity moved to version 2.

**5.5 Notify signed-up volunteers of changes** · Database, service, and community notification center · **Implemented (2026-11-17, GLE-191).**
- An update trigger creates one durable notification for every still-signed-up member when a farm changes user-facing opportunity details. Multiple fields saved together stay one notice; internal timestamps do not notify. Withdrawal excludes the member, while cancellation creates a distinct notice with its reason.
- RLS and protected functions limit listing, unread counts, and read state to the recipient. Exact timestamp-and-ID cursors keep paging stable.
- The community Home bell shows the unread count and opens `/notifications`, with loading, retry, empty, unread/read, mark-one, mark-all, and load-more states. Inner pages and other roles do not show the bell. The empty state offers a clearly labeled, local-only demo preview that can be marked read without writing to Supabase.
- This is in-app delivery only; email, SMS, push notifications, and preferences remain deferred.
- Migration `20261117200000_volunteer_notifications.sql`, pgTAP coverage in `volunteer_notifications.test.sql`, the typed `notification-service.ts`, and screen/service tests implement and verify the feature.

### 6. Completion and tokens

**6.1 The ledger, balances, and confirming completion** · Database and services · **Done (2026-11-16, GLE-182).**
- `token_transactions` and the `profile_token_balances` view, as in the [data model](../data-model.md#token_transactions): append-only, with each row's columns matching its kind.
- `verify_volunteer_completion()` ([api.md](../api.md) §6.6): the owning farm marks an active signup complete or incomplete, once the opportunity has started. Incomplete needs a reason of at most 500 characters.
- Complete is final. Incomplete could be changed to complete, and to nothing else, until entry 5.4 made it final too (2026-11-17).
- Complete inserts the credit in the same transaction, for the opportunity's token amount in the posting farm's tokens. The amount comes from the opportunity, never the request.
- Repeating the request returns the existing outcome and never credits twice; the unique `volunteer_signup_id` is the backstop.
- **Access:** members read their own ledger rows and balances; farms read neither ([api.md](../api.md) §6.8).
- **Services:** a new token service with the member's balances per farm and their history, a page at a time, and completion in the volunteer service.
- Tests: each role; before the start; a withdrawn signup; complete can't be changed; incomplete changed to complete credits once; a double request; two sessions completing the same signup.
- **Deleting a farm, or a member, once tokens are credited** (project owner, 2026-11-16): their ledger rows go with them, the one exception to the append-only ledger, since a farm's tokens can be spent nowhere else.
- **As built:**
  - Migration `20261116235000_token_ledger.sql`, tested by `token_ledger.test.sql` (46 checks); `src/services/token-service.ts` (5 tests) and the volunteer service's `completeSignup()` and `markSignupIncomplete()` (4 more).
  - **The whole ledger table,** with its exchange and correction columns and rules, as the data model has it (confirmed 2026-11-16). Only credits are written for now.
  - **A trigger checks each row against the records behind it:** the member, the farm, and a credit's or exchange's amount. A trigger also keeps rows from being changed, or deleted except with their farm or member.
  - **The balance view reads as the caller** (`security_invoker`), so its row rules apply.
  - **A zero-token opportunity** records a credit of 0 (confirmed 2026-11-16).
  - **A different reason** for a signup already marked incomplete is refused (confirmed 2026-11-16).
  - **Administrators** get no ledger access until the later admin work (confirmed 2026-11-16).
  - **For the Wallet,** `my_token_balances()` and `my_token_history()` give each farm's public details, which members can't read from the farms table. `my_volunteer_signups()` gains `tokens_earned` ([api.md](../api.md) §6.6).
  - **Checked:**
    - with two database sessions completing the same signup at once: the second waited, then returned it, with one credit;
    - through the services on a throwaway seeded stack, as the seeded farm and member.

**6.2 The farm's volunteers on Manage** · Screens, over 4.2, 5.1, and 6.1. **Frontend implemented:** the separate Manage page has the volunteer list and completion/incomplete controls with screen tests. Ended dashboard cards read the existing roster service and show the unmarked signup count, omitting completed, incomplete, and withdrawn volunteers; the count reloads on return to Home. Live completion-to-token testing was done on 2026-11-30, in the web app on a throwaway database with the seed: the dashboard showed last week's opportunity with a volunteer to confirm, `Complete` and its confirm step marked them, the database held exactly one credit of the opportunity's 10 tokens, and the volunteer's Wallet showed them. The Manage layout follows the supplied mobile reference; decision-dialog designs remain unspecified.
- The list of signups with each volunteer's name and status. Volunteers who withdrew aren't listed.
- From the opportunity's start onward, each signup gets `Complete`, which asks the farm to confirm, or `Incomplete`, which asks for the reason and says the volunteer will see it.
- Both decisions are final (entry 5.4), so each confirm step says so, and a marked signup shows its decision and when it was made, with no actions.
- The dashboard row of a past opportunity shows "N volunteers to confirm" until every signup is marked.

**6.3 Wallet and the community home's token figures** · Screens, over 6.1. From the Figma `community-wallet*` frames (the `wallet` branch). · **Implemented (2026-11-18).**
- The Wallet tab has a card per farm with the member's balance, linking to the farm's page, and their history: credits, newest first, a page at a time. Exchanges ([Later volunteering work](#later-volunteering-work)) and corrections, as "Adjustment by Wundergrow" ([Later admin work](#later-admin-work)), show there once they exist.
- The community home's token figure is the total, labeled "across N farms", and opens the Wallet. It and the recent token activity come from the token service.
- **As built:**
  - `use-wallet.ts` reads `listMyBalances()` and every page of `listMyHistory()`. Each farm's card shows its balance and when tokens were last earned there, and opens that farm's wallet (the frames' design), not the farm's page. There's no total on the Wallet tab.
  - A farm's wallet shows its balance and its rows, newest first: credits by opportunity title, exchanges by product and quantity, and corrections as "Adjustment by Wundergrow".
  - **Redeem:** the frames let a member redeem a farm's items, but exchanges are recorded by the farm and are [later work](#later-volunteering-work), and members can't read farms' products. Decided 2026-12-08 and built the same day: members redeem real farms' products, at once, as the frames show ([API](../api.md) §6.8). The labeled samples (`?preview=sample`, `sample-` farm IDs) still redeem in memory.
  - The community home shows the total, "across N farms", "Open your wallet", and the two latest rows. Since the December community design (2026-12-08) it shows the total alone, which isn't a link; the Wallet opens from the bottom bar ([UI spec](../design/ui-spec.md#december-community-design-update)).
  - Tests: `wallet.test.tsx` (24) and `community-home-data.test.tsx`, with the token service mocked; the web app check under 5.3.

### 7. Docs and final check

**Progress, 2026-11-30:**
- **Specs:** api.md, data-model.md, security.md, ui-spec.md, and the codebase guide were updated with each entry, as its "As built" notes record. User flows now have Approve a farm, Find and join an opportunity, and Wallet, Flow 15's View badges, and Flows 17 and 19 as built; confirming volunteers is Flow 10's step 5. Viewing farms was dropped with 3.2's Farms list. dev-env-setup.md's SQL for approving a farm is gone.
- **The seed** has Fern Valley's upcoming "Weekend garden workday" (two spots, one taken) and last week's "Fall cover crop planting", where one member is complete with their 10-token credit and a second member, `volunteer@greenleaf.test`, is still to be marked. Members join, and the farm completes, through the app's own functions. `volunteer_opportunities.test.sql` no longer assumes an empty table, so the database tests pass on a seeded database.
- **By hand:** most items below were checked in the web app as their entries were built (each entry's "As built" notes). The list hasn't been run as one pass on a freshly seeded database.

**Spec updates,** in the same branches as the work:
- [api.md](../api.md): a section for each new function, and §4, §5.3, §6.4 to §6.6, and §8 where they change, including §8's "Program-policy only" cells.
- [data-model.md](../data-model.md) and [security.md](../security.md): the new columns, the agreed opportunity statuses, the policies, and per-farm time zones in place of the single fixed one.
- [user-flows.md](../design/user-flows.md):
  - Flows 9, 10, 16, and 17, as simplified;
  - new flows for approving a farm, viewing farms, finding and joining an opportunity, confirming volunteers, and the Wallet.
- [ui-spec.md](../design/ui-spec.md), the [codebase guide](../codebase-guide.md), and [dev-env-setup.md](../dev-env-setup.md), whose SQL for approving a farm can go.
- The seed: an opportunity with signups, and a completed signup with its credit.
- For step 8: [api.md](../api.md) sections for listing users, revoking an invitation, and turning a reviewer's access off, and §6.10, §6.11, and §8 where they change; the new columns in [data-model.md](../data-model.md); [security.md](../security.md)'s role table; and user-flows Flows 14 and 15.

**By hand:**
- Register a farm and finish setup. As an administrator, see it under Needs attention, open it, and approve it. The farm can then submit evidence without signing out.
- Create a criterion for No-Till, add fields, and turn it on. A farm sees it on the No-Till badge's page, beside the seed's placeholder, and the badge now needs both approved. Once the farm submits evidence for it, the criterion can only be turned on or off.
- Add a badge type and a criterion for it. Farms see the new badge on their Badges tab.
- From a farm's account on the Users tab, open its badges. Expire a valid one early and revoke another, each with a reason; each shows in its history, and verifies as expired or revoked.
- As an approved, listed farm, post an opportunity with two spots. Two community members sign up; a third can't. One withdraws, and the third can.
- After it starts, the farm marks one volunteer complete and one incomplete with a reason. The first sees the farm's tokens in their Wallet; the second sees the reason. Neither decision can be changed.
- A member opens an opportunity, the farm changes its safety information, and the member's `Sign up` is refused until they see the new terms. Their signup keeps the version they accepted.
- Post another with a signup, and cancel it from Manage before it starts, with a reason. It's read-only and says Cancelled; the member sees it as cancelled by the farm, with the reason, and can't withdraw; nobody can join it.
- As each other role, and signed out, none of the admin screens or functions can be reached, and farms, reviewers, and administrators can't join opportunities.
- Open Users and find people by name and by email, and by role and status.
  - Re-send an expired invitation.
  - Revoke a pending one: its link stops working, it shows as Revoked, and the email can be invited again.
  - Turn a reviewer's access off: they can sign in, but can't start a review or see submissions. Turn it back on, and they can.

Then `npm run verify` and CI pass. Update this plan's status.

### 8. Users

Added 2026-11-17 by the project owner's decision, to meet the iteration plan: only administrators send, revoke, or re-send invitations (Global); revoked invitations grant nothing (1C); an administrator can turn off a reviewer (1D). The decisions are under [Users](#admin) above. Its docs and by-hand checks are part of step 7.

**8.1 Listing users** · Database and services · **Implemented (2026-11-17, GLE-201).**
- An administrator-only function returns every account and every invitation not yet accepted, one row each: name, email, role, status, and when they joined or were invited.
  - Statuses: Active, Invited (pending), and Invitation expired. Entries 8.3 and 8.4 add Revoked and Disabled.
  - An invitation that hasn't been accepted is one row, whether or not its unused login exists. An accepted one is just the account.
  - Search by name or email, without regard to case; filter by role and by status; ordered by name, a page at a time, with the total the filters match.
- It reads email addresses from Supabase's account table and the invitations themselves, so neither becomes readable from the app.
- **Services:** the admin service's `listUsers()`, with the filters and a cursor.
- Tests: each role and signed-out callers; each status; search by name and by email; each filter; paging and the total; no other data leaks, such as a farm's private details.
- **Decided 2026-11-17:** a farm account is listed under its farm's name, with its contact person beside it, and search covers both; farms awaiting approval are active, since the approval queue covers them; an open invitation's date is when it was last sent.
- **As built:**
  - Migration `20261117190000_admin_users.sql`: `admin_users()` ([api.md](../api.md) §6.18), tested by `admin_users.test.sql` (32 checks).
  - The admin service's `listUsers({ search, role, status, after })`, 10 a page with the total, checking the search, filters, and cursor first (5 more tests).
  - An invitee's account is matched to its invitation by email, since sending one creates the login with the same address.

**8.2 The Users tab** · Screens, over 8.1. From the Figma `admin-user-management` frame. · **Implemented (2026-11-17, GLE-203).**
- The Users tab on the admin bottom bar, from every admin screen.
- `+ INVITE USER` opens the existing invite screen, which keeps its name field; the frame's invite modal doesn't have one.
- Search by name or email, and `All Roles` and `All Statuses` pills that open the same choice sheet as the audit log's filters.
- Cards with the name, email, role chip, and status chip.
- "Showing 1–10 of N users" and Load more, as on the audit log, in place of the frame's numbered pages. The frame's "View All" goes.
- The `•••` menu with "Re-send invitation", on an expired invitation, through the existing `sendInvitation()`. Entry 8.5 adds the rest.
- The app's bottom bar, not the frame's top tabs. Loading, empty, and error states.
- **As built:**
  - Route `src/app/(app)/(admin)/users.tsx`, with `AdminUsersView` (`src/components/admin-users-view.tsx`) and `useAdminUsers()` (`src/hooks/use-admin-users.ts`): the search waits 300 ms after typing, and the list loads again whenever the tab comes into view and after each action. Labels and the menu's rules are in `src/utils/admin-users.ts`.
  - A farm account's card shows its farm's name with "Contact:" and its contact person. Re-send is offered on an expired or revoked invitation for a reviewer or administrator, and its result shows as a notice above the list.
  - `adminHomeNav()` takes `onUsers`, so the Users item works from the home, Criteria, badge types, farm approvals, and the audit log.
  - Tests: `src/__tests__/admin-users.test.tsx` (25).

**8.3 Revoking a pending invitation** · Database, services, and the invite function, over 8.1 · **Implemented (2026-11-17, GLE-202).**
- `invitations` gets `revoked_at`. A revoked invitation grants nothing:
  - the sign-up trigger and accepting refuse it;
  - inviting the same email again starts a new invitation and clears `revoked_at`.
- The `invite-user` Edge Function gains a revoke action, administrators only. It deletes the invitation's unused login first, so its link stops working, then marks the invitation revoked. Repeating it is safe.
- Only a pending invitation can be revoked; an expired one already grants nothing. If the unused login has already done something that has to be kept, such as a review decision, revoking is refused.
- The audit log records the revocation against the administrator.
- **Services:** the invitation service's `revokeInvitation()`.
- Tests: each role; pending versus expired, accepted, or already revoked; the link no longer works; the email can be invited again; repeating it.
- **Changed 2026-11-17 (project owner):** the database marks the invitation revoked and deletes the invitee's profile in one transaction, so they lose the role at once, and the Edge Function then deletes the login. Deleting the login first could delete an account accepted at that moment, or leave an invitation that looks pending if marking failed.
- **As built:**
  - Migration `20261117220000_revoke_invitations.sql`: `invitations.revoked_at`, `revoke_invitation()` (Edge Function only), and the sign-up trigger, `prepare_invitation()`, `complete_invitation()`, `invitation_pending()`, `restore_invitation()` (which takes `revoked_at` too), and `admin_users()` (a `revoked` status) updated. Tested by `revoke_invitations.test.sql` (32 checks); `restore_invitation.test.sql` passes the new argument.
  - Whether the invitee has records that must be kept is found by trying to delete their profile: any record that keeps it, now or added later, refuses the revocation.
  - The `invite-user` Edge Function's `{ action: 'revoke', invitationId }` (9 more handler tests), the invitation service's `revokeInvitation()` (3 more), the Revoked status in the admin service, and "Invitation revoked" in the audit log.
  - **Checked:** with two database sessions, a revoke and an acceptance at the same moment: whichever came first won, and the other changed nothing or was refused. Through the real Edge Function on a throwaway stack: a revoked link stopped working while another invitation's still worked, revoking again was fine, an accepted invitation was refused with the reason, and the email could be invited again.

**8.4 Turning a reviewer's access off and on** · Database and services, over 8.1 · **Implemented (2026-11-17, GLE-202).**
- `profiles` gets `disabled_at`, set only through an administrator-only function that turns a reviewer's access off or on. Other roles are refused.
- A reviewer whose access is off:
  - can't start or decide a review;
  - doesn't read submissions, their evidence, or the queue;
  - has their in-progress reviews released, so those submissions go back to the queue for others.
- Their past decisions are untouched.
- Turning access back on restores all of that. The audit log records both against the administrator.
- **Services:** the admin service's `setReviewerAccess()`, and the profile service reports when the signed-in reviewer's access is off.
- Tests: each role; only reviewers; each review function refused while off; submissions and evidence unreadable while off; in-progress reviews released; back on restores access; repeating either.
- **As built:**
  - Migration `20261117230000_reviewer_access.sql`: `profiles.disabled_at`, `set_reviewer_access()` ([api.md](../api.md) §6.19), and `can_read_submitted_evidence()`, which the submissions and review decisions read rules, `submission_farm_details()`, and `review_holders()` now use in place of a bare role check. Answers, files, and the evidence storage rule read submissions as the caller, so they follow. `start_review()`, `release_review()`, and `record_review_decision()` refuse a reviewer whose access is off, and `admin_users()` shows them as disabled. Tested by `reviewer_access.test.sql` (37 checks).
  - A reviewer still invited can't be turned off; their invitation is revoked instead (8.3).
  - Starting and deciding a review hold the reviewer's profile, so turning them off at that moment waits, then releases what they started.
  - The admin service's `setReviewerAccess()` (6 more tests), the profile service's `getMyReviewerAccess()` (3 more), and "Reviewing turned off" and "Reviewing turned on" in the audit log.
  - **Checked:** with two database sessions, turning a reviewer off while they started a review, both ways round: either the review was released or the start was refused. Through the API with the seeded accounts: the reviewer read 7 submissions, none while off, was refused a review, and read 7 again once back on.

**8.5 Revoke and reviewer access on the Users tab** · Screens, over 8.2, 8.3, and 8.4. · **Implemented (2026-11-17, GLE-203).**
- The `•••` menu gains "Revoke invitation" on a pending one, and "Turn off reviewing" or "Turn on reviewing" on a reviewer, each with a confirm step.
  - Revoking says the link will stop working.
  - Turning off says the reviewer can still sign in but can't review, and that their in-progress reviews go back to the queue.
- The Revoked and Disabled status chips.
- A reviewer whose access is off sees a line on their home saying an administrator has turned off their reviewing, in place of the queue.
- **As built:**
  - The confirm step is a sheet with Cancel, and a refusal shows inside it, so the administrator can read it and cancel. After an action, a notice above the list says what happened; turning a reviewer off also says how many reviews went back to the queue.
  - The reviewer home reads `getMyReviewerAccess()` through `useMyReviewerAccessOff()` (`src/hooks/use-reviewer-access.ts`) whenever it comes into view. If that check fails, the home shows the queue as usual, which the database refuses anyway.
  - Tests are in `admin-users.test.tsx` with 8.2's.
  - **Checked:** in the web app on a throwaway stack with the seeded accounts: the Users tab listed everyone, with farms by their farm's name; a pending invitation revoked from the `•••` menu showed as Revoked, and its login was deleted; the reviewer turned off showed as Disabled and saw the notice on their home; turning them back on worked. No page errors.

### 9. Badge records

Added 2026-11-17 by the project owner's decisions, under [Admin](#admin) above, to meet the iteration plan's 4B (a badge records its approving reviewer) and 4C (manual status changes recorded with the administrator, the reason, and the date, and an administrator can expire as well as revoke).

**9.1 Approving reviewers and status history** · Database, services, and the farm's badge page · **Implemented (2026-11-17, GLE-196 and GLE-197).**
- **Reviewers:** `badge_submissions` records each link's approving review, reviewer, and date, filled by a trigger from the submission's approved review ([data model](../data-model.md#badge_submissions)). Existing links got theirs.
- **Who sees them:** `badge_approvals()` gives the badge's own farm and administrators each criterion's reviewer by name ([api.md](../api.md) §6.7); farms still can't read reviewer IDs. Public verification is unchanged.
- **The farm's badge:** opening its own badge from the Badges tab shows "Approved by", each criterion with its reviewer and date, and says only the farm sees the names.
- **History:** `badge_status_changes`, append-only. `revoke_badge()` now records each revocation there; existing revocations were added, with the administrator from the audit log where it had one.
- **Expiring early:** `expire_badge()`. Issuing and the farm's progress now count only approvals after the farm's last revocation or early expiry of the type.
- **Services:** the badge service's `getBadgeApprovals()`, and the admin service's `revokeBadge()`, `expireBadge()`, and `listBadgeStatusHistory()`, each by the badge's public ID. The audit log shows a status change as part of its badge's event, and an early expiry as "Badge expired early".
- **As built:**
  - Migration `20261117170000_badge_reviewers_and_status_history.sql`, tested by `badge_reviewers_and_status.test.sql` (35 checks). It redefines `revoke_badge()`, `issue_badge_if_complete()`, `my_badge_progress()`, and `admin_audit_events()`.
  - `badge_tables.test.sql` now gives its linked submission a real approval, and checks that a link records the reviewer, refuses an unapproved submission, and hides the reviewer's ID from farms (3 more checks).
  - The badge and admin services (8 more tests), the verification screen (3 more), and the audit wording (2 more).

**9.2 Revoke and Expire early from the Users tab, with each badge's history** · Database, services, and screens, over 8.2 and 9.1. Not designed. **Implemented (2026-11-18).** Reached from the Users tab in place of 3.2's Farms list (project owner, 2026-11-18). Completes the iteration plan's 4C in the app.
- A farm account's `•••` menu on the Users tab gets View badges, once the farm has started setup. It opens the farm's badges.
- A valid badge gets `Expire early` and `Revoke badge`, and an expired one `Revoke badge`, as the database allows. Each asks for a required reason and confirms that the badge verifies as expired or revoked from now, and that the farm must submit evidence again to earn it back. A revoked badge shows its reason.
- Each badge shows its history: what changed, when, by whom, and why.
- It replaces the revoking item under [Later admin work](#later-admin-work).
- **As built:**
  - Migration `20261118120000_admin_users_farm_id.sql` adds `farm_id` to `admin_users()` ([api.md](../api.md) §6.18): administrators can't read farms directly, and a profile ID doesn't find the farm. `admin_users.test.sql` checks a farm account carries it and nobody else does (2 more checks).
  - The admin service's `AdminUser` gets `farmId`, and `listFarmBadges()` gets each revoked badge's reason, for revocations from before the history was kept, like the seed's.
  - The route `(admin)/admin-farm-badges.tsx` (`?farm=<id>&name=<shown name>`), `admin-farm-badges-view.tsx`, `use-admin-farm-badges.ts` (history is asked for only for expired and revoked badges, since a valid one has none), and the wording in `utils/admin-farm-badges.ts`. It reuses the Users tab's bottom sheet.
  - Tests: `admin-farm-badges.test.tsx` (9), and View badges in `admin-users.test.tsx` and the service tests. Checked by hand in the web app on a throwaway database with the seed: Fern Valley's badges open from its row, Expire early is refused without a reason and then works, an expired badge is revoked, and each shows in its history with the administrator.

### 10. A rationale for every decision

**10.1 Approvals need a reason** · Database, services, and the decision screen · **Implemented (2026-11-17, GLE-189).** Added by the project owner's decision of 2026-11-17, under [Admin](#admin) above, for the iteration plan's 2B.
- **Database:** `record_review_decision()` refuses any decision without a reason (`VALIDATION_FAILED`), approval included ([api.md](../api.md) §6.3). The table's check now requires a reason on every finished decision. It's added `NOT VALID`, so approvals already recorded without one stay as they are; finished decisions never change, so they're never checked again.
- **Service:** `recordDecision()` refuses a blank reason for any outcome before calling Supabase.
- **Screen:** Confirm approval's notes are required, with "Your rationale will be visible to the farm owner." and an error when left blank, as reject and clarify have. `TODO(design)`: the frame has optional notes.
- **The seed's** four approvals have rationales now.
- **As built:** migration `20261117180000_approval_rationale.sql`. The database tests that approve now give a reason, `review_decisions.test.sql` and `submit_and_review.test.sql` check that an approval without one is refused (2 more checks), and the review service and decision screen tests cover it (3 more).

## Later admin work

Decided on 2026-11-15 (see [Decisions](#decisions)) but left for a later pass, to be fleshed out once the entries above are done (project owner, 2026-11-16). Until then, each stays as it is today.

- **Criteria, in full.**
  - Editing a criterion after farms have submitted for it: versions, the answered-field rules, and the badge type lock.
  - `Delete` for a criterion that has never had a submission.
  - The Deactivate warning with the number of submissions pending.
- **Badge types:** reordering, and deleting a type that has never issued a badge.
- **Farms.**
  - **Revoking a badge** moved to step 9 on 2026-11-17, with expiring early and the status history, and is built (entry 9.2). The Farms list it was to sit on was dropped on 2026-11-18 (entry 3.2).
  - **Hiding a farm from browsing:** an administrator-only setting recording when and by whom, with no reason, and a function that hides and unhides. Farm browsing, farm detail, and finding opportunities leave hidden farms out; badge verification is unchanged. The farm's badges page from the Users tab (entry 9.2) gets a switch, and the farm reads that it's hidden, but not by whom, from a line in Farm settings.
- **Reviews in progress, with Release:** a list of submissions a reviewer has started and not decided, with who holds each and since when, joining Sign out in the More menu. It uses administrators' existing read of review decisions, `review_holders()`, and `release_review()`. Until then, an administrator releases a review by SQL or through the review service.
- **Users** moved into this plan as step 8 on 2026-11-17. The home's "invites not accepted" row opens the Users tab filtered to Invited, once the home's numbers are real.
- **Corrections:**
  - `correct_token_transaction()` ([api.md](../api.md) §6.9), for administrators only, with the same balance lock and retry rules as exchanges ([Later volunteering work](#later-volunteering-work)). It points to the row it fixes, and the profile and farm come from that row.
  - Administrators read a member's balances and ledger rows for it. [api.md](../api.md) §8 allows them aggregate figures only today.
  - A member's page from the Users tab shows their balance at each farm and their ledger rows, with `Correct` on each, which asks for the adjustment, shows the resulting balance, and asks to confirm.
  - Until then, a wrong Complete is fixed by adding a correction row by SQL. The ledger is never edited.
- **Real numbers on the admin home:**
  - One administrator-only function, and its service, return the counts: farms, farms awaiting approval, pending evidence, evidence waiting five or more days, badges issued, tokens credited, and invitations not accepted.
  - `useAdminHomeData()` calls it in place of the sample, and each Needs attention row opens its list.
  - Recent activity is already live from the audit log, and Pilot feedback is hidden.
  - **Mostly real since 2026-11-18:** the admin service's `getHomeCounts()` gives farms (from `listFarms()`), pending evidence and evidence waiting five or more days (administrators read submitted submissions), badges issued (administrators read every badge), and open invitations (`listUsers()`'s total for Invited). The "invites not accepted" row opens the Users tab filtered to Invited (`/users?status=invited`); the waiting-evidence row has no list to open yet. Tokens credited shows a dash ("not connected yet") until this function exists, since administrators can't read the ledger. The sample figures and Pilot feedback row are gone.

## Later volunteering work

Exchanging tokens for products, formerly step 7, moved here on 2026-11-16 by the project owner's decision. It's built once the entries above are done, as two entries again. On 2026-12-08 the exchange decision under Tokens in [Decisions](#decisions) changed: redeeming is instant, by the member, with no step for the farm. The two entries below describe the earlier plan; the [remaining work plan](remaining-work-plan.md) §2 has the current one.

Until then, members earn tokens and see them in their Wallet, but can't spend them in the app. A farm's products keep their token values for when exchanges arrive.

**Exchanges** · Database and services. Needs 6.1. `exchange_tokens_for_product()` ([api.md](../api.md) §6.8).
- **The balance lock:** it locks the member's balance at that farm and refuses an exchange that would make it negative.
- **Retries:** a repeated `request_id` returns the first row without applying it again.
- **Amounts and owners from the server:** nothing from the request decides whose tokens move.
- **An exchange** is recorded by the farm that offers the product. The farm passes one of its own completed signups, and the member comes from that signup, never from an ID in the request. The cost is the product's token value times the quantity. A refusal says only that the balance is too low.
- **The farm's list of who can pay:** a function returns the members with a completed signup at the farm, each with their name and most recent opportunity and date, and that signup's ID.
- **Services:** exchanges and the list of who can pay, in the token service.
- **Tests:** each role; another farm's product; another farm's signup; a signup that isn't complete; a balance that's too low; a retry; two sessions spending the same balance at once.

**Recording an exchange** · Screens, over Exchanges. On the farm dashboard, near Your products. Not designed.
- The farm searches its past volunteers, picks the member by name and most recent opportunity, and picks a product and quantity.
- It confirms the cost, then records the exchange.
- The member sees it in their Wallet.

**Its docs and check,** when it's built: [api.md](../api.md) §6.8, a user flow for recording an exchange, an exchange in the seed, and by hand: the farm records an exchange for a member, picked from its past volunteers; their balance drops, and an exchange beyond it is refused.
