# Wundergrow User Flows

**Status:** Draft
**Source:** Figma: https://www.figma.com/design/71eciBQGwqJCFIfHGeeJ85/Mid-Level-Prototype?node-id=127-1163&t=4BtXbpCKyKW5rfLs-1 . Shared components and tokens are in `docs/design/ui-spec.md`.

The numbered flows below document the prototype and implementation notes. A step marked **(assumed)** needs team confirmation. A **Gap** records missing design work. The companion Mermaid files describe the proposed consistent experience.

## Roles

| Role | How they get in | Main goal |
|---|---|---|
| Farm | Self-registers | Earn badges by submitting evidence. Post volunteer opportunities. |
| Community Member | Self-registers | Volunteer. Verify badges. Track tokens. |
| Reviewer | Invited by an admin | Review evidence and decide. |
| Admin | First admin created at setup. Others invited. | Run the pilot: users, criteria, audit, reports. |

## Companion diagrams

The proposed flows use one Log in entry, role-specific onboarding, and a Home
tab for each role. Account lives in the Home header across all four roles.
Account details and Sign out share labels and placement. Farm settings holds
farm-specific controls, and account editing follows each role's existing permissions.

Open an item from a list to see its details and available actions. Back returns
to the parent view. Cancel exits the current edit or confirmation. Save changes
keeps edits, and errors keep entered values available for retry. Use specific
confirmation labels for decisions that affect other users.

- [Farm](farm-user-flow.mmd) covers setup, approval, farm settings, evidence and badges, and managing volunteer opportunities. The proposed setup keeps an optional map pin on Location and Products as step 3. Farms can manage products from Home after setup. The map pin backend is planned.
- [Community member](community-user-flow.mmd) covers farm discovery, badge verification, volunteering, wallet, notifications, and account details.
- [Reviewer](reviewer-user-flow.mmd) covers the Queue and History views in Home, evidence decisions, criteria reference, and account details.
- [Admin](admin-user-flow.mmd) covers farm approvals, users and invitations, criteria and badge types, audit, and account details.

| Action | What other roles see |
|---|---|
| Admin sends an invitation | The Reviewer or Admin follows **Accept invitation**. A revoked or expired invitation shows the same unavailable-invitation message for both roles. |
| Admin approves a farm | Farm Home refreshes its **Awaiting approval** status. The farm can submit evidence, post opportunities, and enable its public listing. Community members can find the farm once its listing is on. |
| Reviewer records a decision | The farm sees **Approved**, **Needs more info**, or **Rejected**. The farm can respond to a clarification request or start a new submission after rejection. Approval updates badge progress. When every required criterion is approved, the badge is issued and can be verified. |
| Admin turns reviewing off | The reviewer can still log in and open Account. Reviewer Home shows an access notice, and in-progress reviews return to the Queue. |
| Farm changes or cancels an opportunity | Members with active signups see an in-app notification. A cancellation appears as **Cancelled by farm** in **My volunteering**. |
| Farm marks a signup complete or incomplete | **Completed** credits tokens automatically and updates Wallet. **Incomplete** shows the reason in the member's signup details. |

These dependencies follow the [API specification](../api.md).

---

## Part 1: Entry and authentication

### Flow 1: Farm sign-up and setup
**User:** Farm owner.
1. Open the app. Land on **Landing**.
2. Tap `I'm a Farm`. Go to **Register**.
3. Enter name (the account holder's), email, password, confirm password. Check the consent box. (The name field is retained by project-owner decision, 2026-11-08, alongside the updated farm registration wireframes because every account needs a name.)
4. Tap `CREATE FARM ACCOUNT`.
5. See **Welcome**. Tap `SET UP MY FARM →`.
6. **Setup:** Contact → Location → Profile. Use `NEXT STEP →` and `Back`. (The prototype's Products step moved to the farm dashboard, team decision 2026-11-03.)
   - **Is this your farm?** After the Location step saves the address, the same step looks it up and shows the farm's pin on a map with the address as matched ([farm map plan](../plans/farm-map-plan.md) step 5). Tapping the map moves the pin, and on phones it can be dragged too. With no match, the map opens on the farm's state for the farm to place its pin. "Show my exact location on the public map" is off by default. The pin is optional here: `NEXT STEP →` goes on either way, and it can be placed later in Farm settings, which has the same map.
7. On the Profile step, review the public farm card preview. Add an optional short bio.
8. Tap `FINISH SETUP →`. Land on **Farm dashboard**, the Home tab of the farm's bottom bar (Home, Badges, Farm settings).

**Leaving setup partway:** signing in or reopening the app returns to the next unfinished step: Contact if no farm has been saved, Location if the address is incomplete, and Profile otherwise.
**Products:** added afterwards from the dashboard's **Your products** section, not during setup.
**Approval (decided 2026-11-11):** after setup, the farm waits for an administrator to check that it actually exists and approve it. Until then it can't submit evidence, post volunteer opportunities, or list itself for browsing. There's no declined state. The waiting state isn't designed ([badges plan](../plans/badges-and-discovery-plan.md), step 3.4).
**Gaps:** setup validation messages are provisional (`TODO(design)`). The map pin step isn't designed (`TODO(design)`).

### Flow 2: Community member sign-up
**User:** Community member.
1. **Landing** → `I'm a Community Member`.
2. **Register:** name, email, password, confirm, consent.
3. `CREATE ACCOUNT` stays disabled until the form is valid and consent is checked.
4. See **Welcome**. Tap `EXPLORE WUNDERGROW →`.
5. Land on **Community home**, from the Figma "new main community screens" frames (restyled 2026-12-08; [UI spec](ui-spec.md#december-community-design-update)): the token total, My volunteering, the Profile and bell icons, and the bottom bar's Home, Farms, Volunteer, and Wallet.

### Flow 3: Log in
**User:** Any role. Reviewers and Admins use the same Login screen as Farms and Community members; their accounts are created only through an invitation (Flow 4) or first-run setup (Flow 5).
1. **Landing** → `Log in`, or any "Log in" link.
2. **Login:** email, password.
3. Tap `LOG IN`.
4. On failure: grey box "Incorrect email or password. Please try again." Stay on the screen.
5. On success: go to the role's home: **Farm dashboard**, **Community home**, **Reviewer home**, or **Admin home**. A farm that hasn't finished setup goes to its next setup step instead (Flow 1).

**Returning users:** reopening the app with a saved session goes straight to the same place, skipping Landing. Signed-in users never see Landing, Login, or Register.
**Forgot password** ([api.md §3.1](../api.md#31-reset-a-password)):
1. **Login** → `Forgot password?`.
2. **Forgot password:** enter the email address, tap `Send reset link`. See "Check your email", which reads the same whether or not the address has an account. `Back to log in`.
3. Open the link from the email, on the same computer while the app only runs locally. Land on **Choose a new password**, with the email shown and locked.
4. Enter a new password and confirm it. Tap `Save password`. Other devices are signed out.
5. Go to the role's home, as after logging in. An expired or used link shows "This reset link is invalid or has expired." with `Send a new link`, which returns to step 2.

**Gaps:** account lockout. While signing in, the screen shows "Loading…" (`TODO(design)`). Forgot password and Choose a new password aren't designed; they follow the Login screen (`TODO(design)`).

### Flow 4: Reviewer or admin accepts an invitation
**User:** Invited reviewer or administrator.
1. Open the invitation link from email. Land on **Accept Invitation**.
2. Name and email are prefilled and locked. See the `Authorized Reviewer` pill.
3. Enter password and confirm.
4. Tap `ACTIVATE ACCOUNT`.
5. Land on the role's home: **Reviewer home** (its Queue tab) or **Admin home**.

**Rule shown:** the link is unique and expires in 24 hours (changed from the 7 days shown in the prototype, to match Supabase's invitation links; the prototype's text needs updating).
**Gaps:** the expired or reused link messages are provisional (`TODO(design)`). The review queue shows sample data until evidence review is connected.

### Flow 5: First-run admin setup
**User:** First administrator.
1. Open the app while no administrator exists. Land on **Create Admin Account**. Once an administrator exists, the screen can't be reached again.
2. Enter name, email, password, confirm. Role is fixed as Administrator.
3. Tap `CREATE ADMIN ACCOUNT`.
4. Land on **Admin home**, from the Figma `admin-home` frame, with `Invite user`.

**Gaps:** no separate success screen; the admin lands directly on the home. The home's figures are sample data until their services exist.

### Delete your account (decided 2026-12-07)
**User:** Any signed-in role, once a farm has finished setup ([api.md §3.2](../api.md#32-delete-your-account)).
1. Open `Delete account`: on the community member's **Profile** (the home's Profile icon), at the end of the **Farm dashboard**'s account details, on the reviewer's **Profile**, or on the administrator's **More** tab.
2. **Delete your account:** "This can't be undone." and what is deleted for the role. A note says the activity log keeps that changes were made, by whom, and when, but not the person's details.
3. Enter the password and tap `Delete my account` (disabled until a password is entered). `Back` returns without deleting anything.
4. On a wrong password: the message shows on the password field. Stay on the screen.
5. A reviewer who has finished a review, or an administrator who has revoked or expired a badge, is told why the account has to stay and that an administrator can turn off their access instead. So is the last administrator. Nothing is deleted.
6. On success: signed out, on **Landing**, with "Your account has been deleted." until the next sign-in.

**Gaps:** Delete your account and Landing's notice aren't designed; they follow the Login screen (`TODO(design)`). No frame places it, so the member's and reviewer's links sit near Sign out on their Profiles (`TODO(design)`).

---

## Part 2: Farm flows

### Flow 6: Submit evidence for a criterion
**User:** Farm owner, once the farm is approved (Flow 1). **Goal:** earn a badge.
1. On **Farm dashboard**, open the `Badges` tab and tap a badge under **Keep growing**. Its page lists the badge's criteria, each with where the farm stands: not started, draft, pending review, needs more info, or approved.
2. Tap `Submit evidence` on a criterion. A criterion with a draft or a clarification request shows `Continue draft` or `Respond to reviewer` instead, and it also opens from its dashboard row.
3. **Submit evidence:** read the criterion description. Fill every required field: photo, date, practice statement. Add photos with `Take photo` or `Choose photo`, and PDFs with `Choose PDF`, up to 5 per field. Answers save as you go, so a draft can be finished later.
4. Tap `Continue`, check the evidence, and tap `Submit for review`.
5. See "Submission received". `Back to badge` returns to the badge's page, which shows the criterion as submitted. Dashboard shows `{Criterion} — awaiting review`.

**Rule shown:** required fields must be answered; others are optional. The screen shows "First submission • Not yet reviewed" for a first-time submit.
**Gaps:** the draft and clarification rows on the badge's page and the upload pickers are built with fallbacks (`TODO(design)`).

### Flow 7: Respond to a clarification request
**User:** Farm owner.
1. Dashboard shows an amber row: `{Criterion} — needs more info`.
2. Tap the row.
3. See the reviewer's clarification request above the editable evidence (**Not designed**; built with a fallback card).
4. Update the evidence and resubmit.
5. Reviewer sees the submission with a `Resubmitted` pill.

**Gaps:** the farm's view of the request is a fallback card. The amber dashboard row and the reviewer-side `Resubmitted` pill are designed.

### Flow 8: Respond to a rejection
**User:** Farm owner.
1. The reviewer rejects with a reason. The farm owner opens the rejected row and sees the reason.
2. A rejection is final (team decision, 2026-11-04). Tap `Start a new submission` to begin a new draft for the same criterion.

**Gaps:** the farm-side rejection view and the new-submission entry point are Not designed; both are built with fallbacks.

### Flow 9: Post a volunteer opportunity
**User:** Farm owner, once the farm is approved (Flow 1). Implemented in GLE-178.
1. On **Farm dashboard**, tap `+ Post a volunteer opportunity`.
2. Fill Opportunity basics, Schedule, Safety & access, and Token terms. Enter one date and select start/end times from 5-minute dropdowns in 12-hour format in the displayed farm time zone. See [API §6.13](../api.md#613-a-farms-own-volunteer-opportunities) for posting rules.
3. Tap `Post opportunity`. Validation and service failures keep the entered values available for correction or retry. Posting publishes immediately; there are no drafts or recurring opportunities.
4. The posted opportunity opens in the editing form with success feedback; Back to opportunity opens its Manage page. An unlisted farm sees a notice to enable its public profile before volunteers can discover it.
5. Return to the dashboard to see real opportunities, their zone-labeled schedules, status, and filled spots. More results load one page at a time; samples remain opt-in.
6. In **Farm settings**, select a US time zone. A changed state is detected on save. A warning explains that existing opportunities keep their stored instants and should be checked after saving.

### Flow 10: Manage an opportunity
**User:** The approved farm that owns the opportunity. Uses existing farmer styles (`TODO(design)` for final frames).
1. Tap `Manage` on a real dashboard opportunity row. A separate **Manage opportunity** page shows saved settings, a zone-labeled schedule, spots filled, tokens, requirements, safety/accessibility, and volunteers. It reloads saved details when returning from editing.
2. Tap `Edit opportunity` to open the existing form. Save changes, then use `Back to opportunity` to return to Manage. The schedule, token amount, and completion requirements are read-only while terms are locked; capacity cannot fall below occupied spots. See [API §6.13](../api.md#613-a-farms-own-volunteer-opportunities) for server enforcement.
3. On Manage, stop or restart accepting volunteers. Ended opportunities cannot restart from this screen.
4. Delete is shown only when nobody has ever signed up, with a permanent-deletion confirmation. Otherwise stop accepting volunteers or, before the start, choose Cancel opportunity (GLE-190). Cancellation asks for final confirmation and an optional reason of up to 500 characters shown to volunteers. It gives no tokens and opens read-only afterward, showing its cancellation date and reason. Once it has started, an opportunity with signups cannot be cancelled.
5. The Volunteers section shows names and signup status, excluding withdrawn signups. From the opportunity's start, Complete asks for final confirmation and credits the farm's tokens; Incomplete requires a reason shown to the volunteer. Both decisions are final; marked signups show the decision time and have no further decision actions. The list identifies the terms version each volunteer accepted. Loading, empty, retry, saving, and error states use existing farmer components.
6. Return to the dashboard to see the latest opportunity list and signup counts.

Scheduling rejects nonexistent spring-forward times and asks for another time during the repeated fall-back hour. Unchanged stored instants are preserved when editing.
Ended dashboard opportunities show “N volunteers to confirm” while unmarked signups remain. The count reloads when returning to Home and disappears once every signup has been marked.

---

## Part 3: Reviewer flows

### Flow 11: Review a submission
**User:** Reviewer.
1. Open **Queue**. Read the stats strip. Filter by criterion or sort order if needed.
2. Tap a submission card.
3. **Review Submission:** read the approval rubric. Open each piece of submitted evidence (`View` on files).
4. Choose a decision. Each is a full screen:
   - **Approve:** write the rationale, which is required and which the farm sees. Tap `CONFIRM APPROVAL`, which stays disabled until there's text.
   - **Request clarification:** write the request (required). Tap `SEND REQUEST`.
   - **Reject:** write the reason (required). Tap `CONFIRM REJECTION`.
5. `Cancel` returns to the review screen.
6. After confirming, return to the queue (assumed). The app does this and shows a toast, such as "Approval recorded" (`TODO(design)`).

**Rules shown:**
- An approval that completes every criterion of a badge type issues the farm's badge (decided 2026-11-11; [badges plan](../plans/badges-and-discovery-plan.md)). Farms get no tokens.
- Clarification keeps the submission open. It is not a rejection.
- Rejection and its reason are visible to the farm. A rejection is final; the farm can start a new submission (team decision, 2026-11-04).
- Approval notes are visible in the audit trail.
- Only the reviewer who started the review can decide. Others see "In review by {name}" (decided 2026-11-09).

**Gaps:** where the three decision buttons sit on the Review Submission screen, loading, confirmation message, failure. The app fills these with fallbacks (`TODO(design)`; [ui-spec](ui-spec.md) Section 9, item 16).

### Flow 12: Look at past decisions
1. On **Queue**, tap the `History` tab.
2. Filter by criterion or sort order.
3. Read outcome pill, criterion, short note, review date.

**Built so far:** a plain list of farm, criterion, outcome, and date, newest first. The outcome pill, short note, and filters aren't built yet ([evidence plan](../plans/evidence-review-plan.md) 4.8).
**Gaps:** history detail, empty state.

---

## Part 4: Community flow

### Flow 13: Verify a badge
**User:** Community member, or anyone given a badge ID.
1. Open **Verify a badge**. A farm's earned badge card opens it with the badge already looked up.
2. Type the Badge ID. The scan button is disabled (scan flow Not designed).
3. Tap `Verify`.
4. See the result:
   - **Valid:** Farm, Location, Badge, Badge ID, Issue date, Valid until, and the criteria the badge was issued for.
   - **Expired:** same details, with an amber "Badge inactive" box. A badge an administrator expired early looks the same.
   - **Revoked:** same details, with a red "Badge revoked" box giving the date. The reason is never shown.
   - **Not found, or not a badge ID:** an error under the Badge ID field.
   - **The farm's own badge,** opened from its Badges tab, also shows "Approved by": each criterion with its approving reviewer and the date, and a note that only the farm sees reviewers' names (iteration plan 4B, decided 2026-11-17). Nobody else sees reviewers' names here.
5. Tap `Verify another badge` to start over.

**Rule shown:** only public badge details appear.
**Decided (2026-11-11):**
- Badges are per practice, so the result shows the badge's name and the criteria it was issued for, plus its expiry date.
- The evidence summary is left out for now ([API §5.2](../api.md#52-public-badge-verification)).
- Anyone can verify, signed in or out.

**Gaps:** ID not found, revoked badge, bad ID format, and loading are built with fallbacks (`TODO(design)`). Where this screen lives in the app isn't designed.

### Browsing farms (decided 2026-11-11)
Signed-in community members browse approved farms that have turned their listing on, from the community home's `Farms` tab ([API §5.1](../api.md#51-farm-browsing)). Browsing while signed out is deferred.

**Built so far** (GLE-157's frames, on live data since 2026-11-16):
1. Tap `Farms` in the community bottom bar.
2. See "Discover Farms": a card per farm with its name, city and state, a seal for each valid badge (up to six, then "+N"), and "Volunteers needed" when an upcoming opportunity has a spot left. The badge count is read in the card's spoken label.
3. Type in `Search farms` to narrow the list by farm name or city, or use Products, Badges, and State filters. The same result set is used by the list and map. No match shows "No farms found" with a clear action.
4. Tap `Map` to see the same farms on a map, and `List` to return. Each farm with a point has a pin: green where it's exact, dark where it's approximate (within about 1 km, circled when zoomed in). Tapping a pin shows the farm's card, which opens its page. A line under the map says how many farms aren't on it yet.
5. Tap a farm to open its page: its name, city and state, its valid badges, each with `Verify` opening its verification result, and up to two upcoming opportunities, each opening its sign-up page, with `See all volunteer opportunities`.

Search covers every listed farm, by name or city (decided 2026-11-16; [badges plan](../plans/badges-and-discovery-plan.md) 3.5).
6. Tap `Near me` to sort by distance ([farm map plan](../plans/farm-map-plan.md) step 6). The phone, or the browser, asks for location once. Cards come nearest first with "About 12 mi", and farms without a point come last. Tap the pill again to show only farms within 10, 25, 50, or 100 miles, or to turn Near me off. The map marks the member with a blue dot. If location is refused or unavailable, a line says why and the list works as before. The location is used only on the device: it's never sent or saved.

**Gaps:** the web map's tile provider is still to be chosen ([farm map plan](../plans/farm-map-plan.md)). A farm's page doesn't show its description or products yet, though browsing returns them ([remaining work plan](../plans/remaining-work-plan.md), section 4).

### Find and join an opportunity (admin and volunteering plan entry 5.3)
**User:** Community member.
1. Tap `Volunteer` in the community bottom bar, or `See all Opportunities` under My volunteering on Home (`Find opportunities` when nothing is planned). The member's own upcoming signups come first, soonest first, above the open opportunities.
2. Tap an opportunity. Its page shows the farm, the date and times in the farm's time zone, the spots left, the tokens, the completion requirements, and safety and accessibility.
3. Tap `Sign up` to accept the terms shown. If the farm has changed them since the page opened, the sign-up is refused, the page says so and shows the new terms, and signing up again accepts them. A full opportunity shows `Full`.
4. Until it starts, `Cancel sign-up` withdraws and frees the spot.
5. On Home, My volunteering shows each signup's standing: upcoming, awaiting confirmation, completed with the tokens earned, not completed with the farm's reason, or cancelled by the farm with its reason.

A member can be signed up at several farms at once (decided 2026-11-18). A farm's page lists its next two opportunities, and `See all volunteer opportunities` opens the tab narrowed to that farm.

### Wallet (admin and volunteering plan entry 6.3)
**User:** Community member.
1. Tap `Wallet` in the community bottom bar. Each farm where the member has tokens has a card with the balance and when tokens were last earned there.
2. Tap a card to open that farm's wallet: its balance and its history, newest first, each credit named by its opportunity.

**Redeeming** (decided 2026-12-08; [API](../api.md) §6.8): Redeem on a product's card opens the sheet, and confirming spends the tokens at once. The redemption then waits for pickup in the member's activity, and the farm marks it handed over from its Redemptions list on the dashboard when the member collects it (§6.23); the activity then says "Collected". There's no undo yet ([remaining work plan](../plans/remaining-work-plan.md), Decisions needed first).

### Volunteer change notifications (GLE-191)
1. When a farm changes or cancels an opportunity a member joined, the community bell shows the unread count. Withdrawn members receive no later updates for that opportunity.
2. Opening `Notifications` lists the changed fields or cancellation reason, newest first.
3. Tapping an unread notice marks it read. `Mark all read` marks every notice read, and `Load more` retrieves older notices.

---

## Part 5: Admin flows

### Approve a farm (admin and volunteering plan entry 1.2)
**User:** Administrator.
1. On the admin home, Needs attention shows "N farms awaiting approval". Tap it.
2. The list shows each waiting farm's name, city and state, and sign-up date, oldest first.
3. Tap a farm to see its contact person, phone, email, full address, bio, and sign-up date.
4. Tap `Approve` and confirm. The confirm step says approval can't be undone. The farm sees the approval the next time its dashboard opens, without signing out, and can then submit evidence, post opportunities, and list itself.

### Flow 14: Invite a user
1. Open `Users`. Tap `+ INVITE USER`.
2. **Invite modal:** enter email. Pick Reviewer or Admin.
3. Tap `SEND INVITE`.
4. See "Invite Sent!", confirming the invitation was emailed. Tap `DONE`.
   - Or tap `CREATE INVITE LINK` instead of `SEND INVITE`: "Invite Link Ready" shows the invitation link to copy and send privately, for addresses the project can't email yet. Not designed (`TODO(design)`).
5. The user shows as Invited on the Users tab until they accept (the frame's card, with an Invited chip).

**Rule shown:** only Reviewer and Admin roles can be invited.

### Flow 15: Find a user
1. Open `Users`. Search by name or email. Use the role and status filters.
2. Tap `•••` on a card (menu Not designed; built as a sheet, `TODO(design)`). It offers what fits the card:
   - **Re-send invitation**, on an expired or revoked invitation for a reviewer or admin.
   - **Revoke invitation**, on a pending one. A confirm step says the link will stop working.
   - **Turn off reviewing** or **Turn on reviewing**, on a reviewer. Turning off says they can still sign in but can't review, and that their in-progress reviews go back to the queue.
   - **View badges**, on a farm account once its farm has started setup (entry 9.2). It opens the farm's badges, each with its status, its dates, and its history: what changed, when, by whom, and why. A valid badge's `•••` offers `Expire early` and `Revoke badge`, and an expired one's `Revoke badge`. Each asks for a required reason and confirms that the farm must submit evidence again to earn it back.
3. A notice above the list says what happened, and the card shows its new status. A reviewer whose reviewing is off sees why on their home.

**Rules shown:** only an open invitation can be revoked, only a reviewer's reviewing can be turned off, and a revoked badge can't be changed again ([admin and volunteering plan](../plans/admin-volunteering-plan.md) steps 8 and 9).

### Flow 16: Create a criterion
1. Open `Criteria`. Tap `+ Add Criterion`.
2. **Add New Criterion:** name, description, evidence fields, rubric.
3. Status stays Draft unless toggled.
4. Tap `ADD CRITERION`.

**Rules shown:** new criteria are Draft until activated. Draft criteria are not visible to farms.
**Gaps:** Add Evidence Field interaction, validation.

### Flow 17: Edit or turn off a criterion
1. Open `Criteria`. Tap a card to open **Criterion detail**.
2. Until a farm first submits evidence for it, edit the name, description, rubric, badge type, and fields. Tap `Save Changes`.
3. After the first submission it's read-only, and can only be turned on or off. Turning it on needs a badge type, at least one evidence field, and a rubric, and notes that farms working toward that badge will need it too.

**Decided (2026-11-16):** the frames' `Delete Criterion` isn't offered; turning a criterion off stands in for it. Versions and deleting wait ([admin and volunteering plan](../plans/admin-volunteering-plan.md), Later admin work).

### Flow 18: Investigate an audit event
1. Open `Audit`. Search, filter by type or date range.
2. Tap an event. Read Log Detail.
3. Follow the farm or evidence link (destinations belong to other screens). Not built yet: Log Detail names the farm and evidence, and links come once those screens exist (decided 2026-11-17).
4. `← Back to Audit Log`.

**Event types:** every change in the log is shown, narrowed by type, a person or farm, and a date range (decided 2026-11-17). The design's Evidence Review, Badge Change, and Token Transaction are three of the ten types; the others are Accounts, Invitations, Farms, Products, Criteria and badge types, Evidence, and Volunteering ([api.md](../api.md) §6.17).

### Flow 19: Check program health
1. Land on **Dashboard**. Read Key Metrics. Scan Recent Activity and Needs Attention.
2. Tap `See more` to open the **Activity Log**.

**Where Needs Attention leads:** "farms awaiting approval" opens the waiting list (see Approve a farm), and "invites not accepted" opens the Users tab filtered to Invited. "Evidence submissions waiting 5+ days" has no list to open yet.

### Flow 20: Review and export reports
1. Open `Reports`. Pick a range.
2. Read Farm Registration and Evidence & Badges.
3. Tap `EXPORT REPORT`.

**Gaps:** custom range, export format, success and failure.

---

## Cross-role: the evidence-to-badge loop

This is the core product loop. Several screens support it.

1. Admin creates and activates a **criterion** with evidence fields and a rubric (Flow 16).
2. Farm submits **evidence** (Flow 6).
3. Reviewer reads the rubric and decides (Flow 11).
   - Approve → once every criterion of a badge type is approved, the badge is issued. No tokens.
   - Clarify → farm updates and resubmits (Flow 7).
   - Reject → farm may resubmit (Flow 8).
4. Admin sees every step in the **audit log** (Flow 18).
5. Anyone can **verify the badge** by ID (Flow 13).

The largest design gaps sit on the farm side of step 3 (clarification and rejection views). Resolve these before implementation of the loop.

---

## Navigation map

```
Landing
 ├─ I'm a Farm ─► Register ─► Welcome ─► Setup: Contact ─► Location ─► Profile ─► Farm dashboard
 ├─ I'm a Community Member ─► Register ─► Welcome ─► Community home
 └─ Log in ─► role home (or a farm's next setup step)

Farm dashboard (bottom bar: Home · Badges · Farm settings)
 ├─ Badges ─► Badge page ─► Submit evidence
 │         └─ Earned badge ─► Verify a badge result
 ├─ Submit evidence
 ├─ Create opportunity
 ├─ Your products: add, edit, remove
 └─ Manage opportunity [shared creation form; final design pending]

Community home (bottom bar: Home · Farms · Volunteer · Wallet)
 ├─ Profile: name (editable), email, Sign out, Delete account
 ├─ Notifications
 ├─ Farms ─► Farm page ─► Verify a badge result
 │                     └─ Opportunity ─► Sign up
 ├─ Volunteer ─► Opportunity ─► Sign up / Cancel sign-up
 └─ Wallet ─► Farm wallet

Invitation link ─► Accept Invitation ─► Reviewer home or Admin home
Reviewer home (bottom bar: Home · Criteria · Profile; History is available through the toggle inside Home, updated 2026-11-15)
 Queue ─► Review Submission ─► Approve / Clarify / Reject
 History tab
 Criteria ─► Criterion detail, read-only
 Profile: name, email, role, Sign out

Create Admin Account ─► Admin home (bottom bar: Home · Users · Criteria · Audit log · More) ─► See audit log ─► Audit log
 Users (─► Invite modal) · Criteria (─► Criterion detail ─► Delete modal, Add New Criterion) · Audit log (─► Log Detail)
 Reports [placement in the bottom bar: not designed]

Verify a badge ─► Valid / Expired / Revoked   [placement in app: not designed]
```

Farm name identity decision (2026-11-08): account holder and Contact Person
are one name. Setup and Settings require the contact name and saving it updates
the profile atomically; existing contact names take precedence during migration.
Phone and contact email remain optional.

### Reviewer account (GLE159)

Reviewer Home → Profile → read own name, email, and Authorized Reviewer role → Sign out → signed-out landing. While signing out, the action is disabled; failure leaves the account visible with a safe message and allows retry. From Profile, Home returns to Queue, where the Queue/History toggle provides review history. Criteria opens the read-only program reference; notifications remain unavailable.

### Reviewer Criteria reference (2026-11-15)

From reviewer Home, choose Criteria in the bottom bar or View criteria rubrics.
Profile's Criteria item opens the same list. Active criteria appear grouped by
badge type. Open a criterion to read its description, approval rubric, and ordered
evidence requirements; All criteria returns to the list. No editing is available.
Loading, empty, retryable error, and unavailable-criterion states are supported.
Home returns to Queue, with History available through its toggle; Profile opens the
reviewer's account.
