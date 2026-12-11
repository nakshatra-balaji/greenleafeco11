### Wundergrow, version 1.0

It's a mobile app (iPhone and Android through Expo Go, plus a web version, prior to approval and release on the App Store and Google Play Store) for WunderGrubs' regenerative-agriculture pilot. Farms submit evidence of regenerative practices and earn verified badges. Community members find farms, verify badges, volunteer, and earn nonfinancial tokens for each farm.

**To install and run Wundergrow, see the [installation guide](INSTALL.md).**

Stack: Expo SDK 57 (React Native 0.86, React 19, TypeScript, Expo Router) and Supabase (Postgres 17, Auth, Storage, Edge Functions).

### Features in 1.0

**Accounts and access (all roles)**
- Four roles: community member, farm, reviewer, and administrator. Members and farms sign up themselves. Reviewers and administrators join only through an administrator's invitation.
- Sign-up records consent against a versioned disclosure text. New sign-ups record `consent-disclosures-v3`. Its community member text says what a farm sees when a member redeems tokens. Its farm text says who sees the farm's street address and contact details (2026-12-09).
- Log in and sign out. A saved session opens straight to the person's own home, or to the next unfinished farm-setup step.
- First-run setup: while no administrator exists, the app opens a screen to create the first one.
- Forgot password: an emailed reset link opens "Choose a new password". Saving signs out the person's other devices, and a used or expired link offers a new one. (PR #53)
- Delete account, from each role's account area, confirmed with the password. It deletes the account and what belongs to it in one transaction. Reviews in progress go back to the queue. Reviewers or administrators with decisions on record are refused and told why, and the last administrator can't delete. App Store and Google Play both require this. (PR #54)
- Invitations: sent by email, or as a copyable link. The invitee accepts, sees their name, email, and role, and sets a password. Administrators can re-send or revoke them.

**Farms**
- Guided setup in four steps (Welcome, Contact, Location, Profile) that resumes where the farm left off. The Location step shows "Is this your farm?" with a map pin found from the address, and the farm can place its own pin.
- Administrator approval: a farm waits until approved, and its dashboard picks up the approval on its own, without signing out.
- Dashboard, Badges tab, and Farm settings, including an opt-in public profile, a time zone (set from the state, changeable), a map location card, and whether to show the exact location or a rounded one. Farm settings says who sees the street address and contact details.
- Products, each with a name, category, and token value. Each also gets an optional description (up to 500 characters), an optional quantity (blank means no limit; each redemption lowers it), and a Sold out switch. A product that's been redeemed can't be deleted: the app tells the farm to mark it sold out instead.
- A Redemptions list on the farm dashboard, with "Waiting for pickup" and "Handed over" tabs. Each redemption shows the member's name, the product, the quantity, and the time, but never the member's balance. The farm presses Handed over when the member collects it.
- Evidence submission against program criteria. Each criterion has a rubric, plus photo, PDF, date, or text fields, required or optional. Answers save as the farm types. The farm takes or chooses photos and chooses PDFs, then reviews and submits. It answers clarification requests and resubmits, and can start over after a rejection. Files are stored privately. Photos are resized and re-encoded on the phone, which removes their location data. The server checks each file's real contents: JPEGs up to 1000×1000 pixels, PDFs up to 10 MB, at most 5 files per field. Uploads that are abandoned get cleaned up every hour.
- Badges: progress toward each badge, earned badges with an "Approved by" box naming the reviewer and date, and badge pages.
- Volunteer opportunities: post, edit, stop and restart, delete (only if nobody ever signed up), and cancel with a reason that volunteers see. Times are shown in 12-hour format in 5-minute steps. Any change to the terms makes a new numbered version. The farm sees its volunteer list and marks each volunteer complete or incomplete; both decisions are final, and Complete credits that farm's tokens exactly once.

**Reviewers**
- A queue with stats, a criterion filter and sorting, and Awaiting review and Resubmitted cards. Others see "In review by {name}".
- Starting a review locks it to that reviewer, who can release it. Two reviewers can't take the same submission.
- The review screen shows the rubric, the answers, and the files (through 5-minute signed links), plus earlier decisions.
- Decisions: approve, reject, or ask for clarification. **Every decision needs a written rationale**, which the farm sees. Finished decisions never change.
- A History tab of the reviewer's own past decisions, a Profile, and a Criteria reference.
- If an administrator turns their reviewing off, the reviewer sees a "Reviewing turned off" card.

**Community members**
- Home shows a greeting, the token total, and My volunteering as date cards. Profile has an editable name, the email, Sign out, and Delete account.
- Farms tab: list and map views (Apple Maps or Google Maps on phones, Leaflet on the web), search by name or city, filters for products, badges, and state, and **Farms near me** by distance. The member's location stays on the phone and is never sent. Cards show a "volunteers needed" marker and a seal for each valid badge.
- A farm's page shows its badges, each with Verify, and its next opportunities. It also gets a Products section: name, description, tokens, and Sold out. Like the wallet cards, it doesn't show the product's category.
- **Verify a badge** works signed in or out, by badge ID, and shows the badge as valid, expired, or revoked.
- Volunteer tab: find upcoming opportunities, join one (accepting the terms version shown), and withdraw. Capacity holds even when people join at the same moment. If the farm changed the terms, the member is asked to review them again.
- **Where to go:** once signed up, the member's page for that signup shows the farm's street address, contact person, phone, and email, with Get directions (Apple Maps or Google Maps), Call, and Email. A farm's wallet shows the same as "Where to pick up" while a redemption is waiting. Browsing still shows only the city and state, and the details stop once nothing is open at the farm.
- Wallet: a balance for each farm, and history.
- **Redeem tokens for a farm's products** from that farm's wallet, following the Figma pop-up and success frames. A sheet shows Your balance, Cost, and Balance after, then "Redeemed" with the current balance. The tokens are spent at once, with no approval step for the farm. Each redemption shows "Waiting for pickup" until the farm hands the product over, then "Collected". Members see only whether a product is sold out, never how many are left. A member can redeem at an approved farm even after it stops listing itself, since they still hold its tokens.
- In-app notifications when an opportunity the member joined changes or is cancelled.

**Administrators**
- Home shows key figures, Needs attention (farms awaiting approval, invitations not accepted), and recent activity from the audit log.
- Farm approvals.
- Criteria tab: add and edit criteria, their evidence fields, and rubrics, and turn them on or off. Badge types can be added, edited, and turned on or off.
- Users tab: search, role and status filters, invite, re-send or revoke invitations, and turn a reviewer's access off and on. From a farm account, View badges, where a badge can be revoked or expired early with a required reason and a full status history.
- Audit log: every create, update, and delete in the database, shown as readable events with filters by type, person or farm, and date range, and a detail page for each event.
- More tab: Sign out and Delete account.

**Behind the scenes**
- Every permission is enforced in the database (row-level security, column permissions, triggers), not only in the app.
- Transactions keep concurrent and repeated requests correct: volunteer capacity, crediting tokens once, issuing badges, and review locks.  The same goes for redeeming. It locks the member's balance and the product, and refuses a redemption that would overspend, is for a sold-out product or more than are left, or uses a price that changed since the member looked. A retry spends tokens only once. Hand-overs appear in the audit log as "Redemption handed over".
- The audit log and the token ledger are append-only. The decided exceptions: deleting a farm or member deletes its ledger rows, and deleting your own account blanks the audit rows about it down to their IDs.
- Farm addresses become map points through the US Census Geocoder (no key needed). Browsing members only ever see a rounded point unless the farm chooses to show its exact one. Members signed up at a farm, or picking up there, get its address and exact point (unless it matched only the ZIP code), checked in the database on every request.
- Hourly server jobs clean up evidence files and geocode farms that don't have a point yet.
- The December 2026 visual redesign ("Wundergrow" style guide) covers the community, farm, and admin screens (PRs #55, #56).

### Bugs found and fixed during development

User-facing:

| Date | Bug | Fix | Source |
|---|---|---|---|
| 2026-10-28 | Opening the app from an invitation link went through the loading screen and landed on Landing, losing the link, so invitees never reached Accept Invitation. | The app returns to the address it was opened with once loading ends. | `436f483` |
| 2026-10-28 | If Supabase couldn't be reached (for example, a stale IP address in `.env.local`), the app waited on the loading screen forever. | Requests give up after 15 seconds and show the error with Try again. | `436f483` |
| 2026-10-28 | After a database reset or a deleted account, the app kept the old saved session and stuck on "Your profile could not be found." | That session is signed out, and the app shows Landing (or first-run setup). | `4b88301`, PR #11 |
| 2026-11-03 | A saved session opened role selection instead of the person's home; first run didn't open first-admin setup. | The "launch fix": first run opens first-admin setup, and a saved session opens the person's home or next setup step. | `docs/plans/farm-registration-plan.md` 3.1 |
| 2026-11-04 | Signed-in users couldn't open Verify a badge. | The screen moved outside the signed-out route group, at the same address. | `6f9a4da` |
| 2026-11-07 | Badge submission placeholders and the evidence status flow were wrong on the farm screens (no detail in the commit). | Fixed. | `2a05579` (nakshatra-balaji) |
| 2026-11-08 | Returning to the browser tab reset the app's screens. | Routine session refreshes no longer reload the signed-in state. | `106cdee`, PR #24 |
| 2026-11-11 | After "+ Submit evidence" was removed from the dashboard, farms had no way to start a real submission. | "All program criteria" was added to the Badges tab. | `b3ef0d0` |
| 2026-11-11 | When a re-sent invitation failed, only the invitation row was rolled back, leaving the invitee's profile with the changed role and name. | A new `restore_invitation()` restores both. | `b3ef0d0` |
| 2026-11-12 | Farms not yet approved could still submit evidence (a gap noted in PR #24). | The database refuses evidence from unapproved farms. | migration `20261112120000_farm_approval_controls.sql` (GLE-155) |
| 2026-11-15 | A bad merge-conflict fix declared `pageTitle` twice in `HomeShell`, so the app didn't build, type checking failed, and 11 test suites couldn't load. It also broke the reviewer's bottom bar (press feedback, and tapping the selected tab). | Restored. | `88ba1f7`, PR #28 |
| 2026-11-16 | A farm waiting for approval had to sign out and back in to see that it was approved. | The dashboard re-checks when it comes into view and when the app returns to the foreground. | `4a2ab46` |
| 2026-11-18 | The Users tab stuck on "Loading users…" after every action: the React Compiler dropped an unused reload counter. Jest doesn't run the compiler, so the tests passed anyway. | Hooks now call their loader directly. Other screens' reloads were moved to the same pattern (`use-focused-load.ts`). | PR #42, PR #46 |
| 2026-11-18 | On the web, the bottom bar's Home icon drew thick after navigating (duplicate SVG mask IDs). | Each copy of an icon gets its own mask ID. | `b88d171`, PR #43 |
| 2026-11-18 | The farm page's bottom-bar Wallet button didn't open the Wallet. | Fixed. | `b295d12` |
| 2026-11-18 | The farm dashboard's badge row showed six hard-coded practice names while loading or after a failure, and "sample" previews appeared in production builds. | It shows a loading or error message instead, and sample previews appear only in development builds. | `5d3c8ef`, PR #48 |
| 2026-12-08 | A redemption refused for one token said "You need 1 more tokens" or "The price has changed to 1 tokens". | The database says "token" for one, and its tests check both messages. | `0646649`, PR #57 |
| 2026-12-08 | A product's Redeem card always drew a description line, leaving an empty gap for a product without one. | The line shows only when the product has a description. | `0646649`, PR #57 |

### Known bugs and missing functionality

**Known bugs and limits in what's built**
- **Not yet tested outside of web browser/Expo Go.** The app has not been built as a real executable for iOS/Android. Everything has been tested using a web browser and Expo Go, including the map, Farms near me, and the camera. (`docs/plans/launch-plan.md`, `docs/dependencies.md`)
- **Invitation and password-reset links only work on the computer running the web app** at `localhost:8081`, until a web version is hosted. Each invitation link works once.
- Password reset: the hold on the reset screen lives only in memory, so refreshing the tab mid-reset leaves the person signed in without a new password. Someone already signed in who opens a reset link stays where they are. (PR #53)
- A farm partway through setup can't reach Delete account until setup is finished. (PR #54)
- The web map uses OpenStreetMap's own tile server, which allows development and demo use but not public traffic.
- Some rural addresses don't geocode; the farm then places its own pin.
- The seed's six badge criteria are placeholders until WunderGrubs supplies the real ones.
- The consent disclosures are still a draft: a placeholder contact address, and no rules yet for withdrawing consent or keeping data. WunderGrubs needs to supply these before real sign-ups.
- Accounts that agreed to an earlier consent version aren't asked to accept `consent-disclosures-v3`. That includes every seed account and farms whose text didn't yet say volunteers see their address. Whether they must is undecided.

**Promised or planned functionality that isn't in 1.0**
- **Farm and product photos**, which WunderGrubs requested. Nothing stores a photo yet, due to limitations with Supabase's free plan. Discussed with client.
- **Separate testing and production databases** Also a Supabase limitation; will need to separate out the two databases. Currently, the hosted database is meant for testing only. 
- **Admin Reports and export** (user flow 20). Not built. (`docs/plans/admin-volunteering-plan.md`)
- An admin screen to release a stuck review. The database function exists; the screen doesn't.
- Admin corrections to token transactions. The ledger already allows correction rows, but neither the function (`correct_token_transaction`, still only proposed in API §6.9) nor its screen is built.
- **Reporting and moderation** (report a farm, a reports queue, suspending or hiding farms), which both app stores require for apps that show what others post.
- Links in the app to a privacy policy, terms of use, and a support contact; the stores require these.
- A minimum age at sign-up, and email confirmation at sign-up. Both wait on WunderGrubs' decision.
- Google's web page for asking for account deletion without the app.
- **Undoing a redemption.** A redemption can't be undone in the app. Whether it can be, when the member changes their mind or the farm can't supply the product, and by whom, waits on WunderGrubs and the project owner.
- **Notifications about redemptions.** Neither side is told: the farm sees a new redemption when it opens its dashboard, and the member sees "Collected" in their wallet's activity.
- **Designs for the redemption screens that have no Figma frame:** the farm's Redemptions list, the pickup status in the member's activity, and the Products section on a farm's page. They're built from existing components and marked `TODO(design)`.
- **Product quantities while members redeem.** If a farm edits a product's quantity while members are redeeming it, saving writes the number the farm typed, so a redemption made meanwhile is counted again. The form could send only the change instead.
- Push, email, or SMS notifications. Notifications are in-app only.
- Browsing farms while signed out (deferred), and searching farms on the server (the app loads every farm, which is fine for dozens, not hundreds).
- Recurring volunteer opportunities (deferred). Criterion versions and deleting criteria (simplified: a criterion is editable until its first submission, then only turned on or off).
- **Not deployed:** no production server (only a demo Supabase project with sample data), no production email provider (the demo uses a team Gmail account), no hosted web version, no store builds (`eas.json` doesn't exist), and nothing in the App Store or Google Play. `docs/plans/launch-plan.md` lists the accounts WunderGrubs needs: Apple Developer, Google Play, Expo, Supabase, an email provider, a domain, Google Cloud, a map tile provider, and GitHub.
