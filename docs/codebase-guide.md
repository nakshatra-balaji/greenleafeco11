# Codebase Guide

How the code is organized, how to run it, and what the tests check. First-time setup (Node, Docker, Expo Go, `.env.local`) is in [dev-env-setup.md](dev-env-setup.md).

---

## Where things are

| Path | What's there |
|---|---|
| `src/app/` | **Screens.** Each file is a route (Expo Router). The `_layout.tsx` files hold the routing rules. |
| `src/app/(public)/` | Signed-out screens: Landing (`index`), Login, Forgot password, Choose a new password (`reset-password`), Register, Disclosures, Create Admin, Accept Invitation |
| `supabase/templates/` | The invitation and password reset emails' wording, which local Supabase reads through `config.toml`. A hosted project needs them pasted into its dashboard. |
| `src/app/(farm-setup)/` | Farm Welcome and the Contact, Location (with "Is this your farm?"), and Profile steps |
| `src/app/(app)/` | Signed-in screens: Home and Community Welcome. `delete-account` is Delete your account, opened from each role's account area (the member's Profile, the farm home, the reviewer's Profile, the administrator's More tab). `(admin)/invite` is Invite User; `(admin)/audit` is the Audit log tab, and `(admin)/audit-event` its Log Detail. `(admin)/admin-more` is the More tab, which holds Sign out. `(admin)/admin-farm-badges` is a farm's badges, opened from its account on the Users tab, where an administrator expires one early or revokes it. |
| `src/app/loading.tsx` | Shown while the signed-in state loads, or its error with Try again |
| `src/app/verify-badge.tsx` | Public badge verification, reachable signed in or out, so it sits outside the route groups. `?id={badge ID}` looks a badge up as it opens |
| `src/hooks/use-auth.tsx` | **The signed-in state:** session, profile, farm, whether an admin exists, pending invitation, "just signed up" |
| `src/hooks/use-route-access.ts` | Decides which screen groups the current user may see |
| `src/hooks/use-opened-route.ts` | Returns to the address the app was opened with after loading (for invitation links) |
| `src/services/` | **The only code that talks to Supabase:** auth, profile, farm, farm discovery, products, invitations, criteria, evidence submissions, evidence files, reviews, badges, volunteer opportunities, notifications, tokens, and administrator operations, plus `errors.ts`, which turns failures into readable app errors ([rules](../src/services/README.md)). `farm-discovery-service.ts` maps the community-only farm list and detail RPCs, including filters and cursor pages. `evidence-file-service.ts` picks, uploads, lists, and removes evidence photos and PDFs; `evidence-device.ts` holds its device side. `review-service.ts` reads the queue, detail, stats, and reviewer history and calls the protected review functions. `admin-service.ts` lists farms waiting for approval and every farm, page by page, approves one, and reads one farm's badge statuses. `audit-service.ts` reads the audit log as events, filtered and page by page, and words each one. `volunteer-service.ts` lists a farm's own opportunities with their signup counts and posts, edits, stops and restarts, and deletes them; finds, joins, and withdraws from opportunities; and marks volunteers complete or incomplete. `notification-service.ts` lists the member's opportunity-change notifications, unread count, and read actions. `token-service.ts` reads the member's balances per farm and token history, a farm's products for the wallet, and redeems one ([api.md §6.8](api.md#68-exchange-tokens-for-a-product)); for farms, it lists their redemptions and marks them handed over. `product-service.ts` includes each product's description, quantity, and sold-out mark. |
| `src/components/` | Shared UI pieces: text field, button, error banner, brand header, icons |
| `src/constants/` | Theme (colors, type, spacing), the consent text and version, the US states list used for farm addresses, and the US time zones a farm can use (`us-time-zones.ts`) |
| `src/utils/` | Form validation |
| `src/lib/supabase.ts` | The single Supabase client, used only by services |
| `src/types/database.ts` | Generated from the database by `npm run db:types`. Don't edit by hand. |
| `src/__tests__/`, `src/test-utils/` | App tests and the fake Supabase client they use |
| `supabase/migrations/` | The database, built in order: tables, access rules, sign-up trigger, first-admin rule, invitations |
| `supabase/functions/invite-user/` | Edge Function that has Supabase email an invitation, or creates its link for the admin to send, and revokes a pending one, deleting the invitee's login. It uses the secret key, so it runs only on the server. |
| `supabase/functions/delete-account/` | Edge Function that deletes the signed-in person's own account: it checks their password again, has the database delete their profile and what belongs to it, and deletes their login ([api.md](api.md) §3.2). It uses the secret key, so it runs only on the server. |
| `supabase/functions/evidence-upload/` | Edge Function for evidence files: `/prepare` issues a token for one upload to the farm's staging folder, `/finalize` checks the file's contents and stores it in the final bucket, and `/remove` deletes one of the farm's files ([api.md §7](api.md#7-evidence-upload-interface)). |
| `supabase/functions/evidence-cleanup/` | Edge Function the database's hourly job calls with the service role key. It deletes staging uploads more than 24 hours old and final-bucket files whose submission no longer exists. |
| `supabase/functions/geocode-farm/` | Edge Function that turns a farm's saved address into its private map point with the US Census Geocoder: called by the farm after saving its address, and by the database's hourly job for farms still without a point ([api.md](api.md) §6.22). |
| `supabase/seed.sql` | Test accounts ([dev-env-setup.md](dev-env-setup.md#test-accounts)) |
| `supabase/tests/database/` | Database tests |

**How the pieces connect:** screens call services; services call Supabase; database rules (row-level security, column permissions, and triggers) decide what's allowed. Screens don't navigate after sign-in or sign-up. They update the signed-in state, and the routing rules move the person to the right screen.

---

## Running it

1. Start Docker Desktop, then `npx supabase start`. Studio, the database dashboard, is at http://127.0.0.1:54323.
2. Check that `.env.local` uses your computer's **current** IP address (`ipconfig` on Windows, `ipconfig getifaddr en0` on macOS). If the IP is stale, the app shows "Unable to connect" after 15 seconds.
3. `npx expo start --clear`, then press `w` for the browser or scan the QR code with Expo Go.
4. **To send invitations:** run `npx supabase functions serve invite-user` in a second terminal, and keep the app on port 8081. Supabase only redirects invitees to `localhost:8081/accept-invite`. Invitation emails land in the local mail catcher at http://127.0.0.1:54324, or use `CREATE INVITE LINK` to get the link; to accept, open it in a private window on the same computer.
5. **To upload evidence:** run `npx supabase functions serve evidence-upload` in a second terminal (or `npx supabase functions serve` for every function).

**Resetting data:**
- `npx supabase db reset` rebuilds the database with the test accounts.
- `npx supabase db reset --no-seed` starts with no accounts, which is how to test first-admin setup.

**After pulling:** run `npm install`. If anything in `supabase/` changed, run `npx supabase db reset`. If `supabase/config.toml` or `supabase/templates/` changed, run `npx supabase stop`, then `npx supabase start`.

---

## Running tests

| Command | Runs |
|---|---|
| `npm run verify` | Everything below, in order. Run it before pushing; CI runs the same checks on every pull request. |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm test` | App tests (Jest). No Supabase needed. |
| `npm run test:db` | Database tests (pgTAP). Needs Supabase running. |

Run one app test file with `npx jest src/__tests__/register-screen.test.tsx`.

---

## What the tests check

### Database tests (`supabase/tests/database/`)

These run against your local database inside a transaction that is rolled back, so they never change your data.

| File | Checks |
|---|---|
| `signup_trigger` | Sign-up creates the profile and consent. Invalid sign-ups (missing name, or a reviewer or admin role) create nothing. |
| `profile_consent_access` | Users see and change only their own profile and consents, and can't change their own role. |
| `farm_access` | Only farm accounts create a farm, one each. Users can't edit protected columns, such as approval, or other people's farms. |
| `farm_setup` | Finishing setup needs a full address, keeps the bio within 2,000 characters, and is safe to repeat. Only the farm itself can finish its setup. |
| `farm_approval` | An unapproved farm can't start or submit evidence or list itself, and can't approve itself; an approved farm can; removing approval unlists the farm and blocks submitting its drafts. |
| `approve_farms` | Only administrators list farms waiting for approval, oldest first and a page at a time, with their contact details, address, bio, and sign-up date, and approve one; a farm still in setup can't be approved; approving twice keeps the first approval; approval records when and by whom, also when done by SQL (without an approver); a farm reads when it was approved but not by whom. |
| `admin_farm_listing` | Only administrators list every farm, by name and a page at a time, with approval/listing state and private farm-page details; each other role and signed-out callers are refused, and a farm still reads only its own row directly. |
| `farm_time_zones` | Each state and DC has a zone, by name or two-letter code; giving or changing a state sets its zone; the farm may pick another US zone, which wins when picked in the same change; an unknown state keeps the zone; a farm that has finished setup always has one; another farm can't change it |
| `volunteer_opportunities` | Only an approved farm posts, reads, and changes its own opportunities, never another farm's, a member's, or signed out; each posting rule; with a signup, the tokens, schedule, and completion requirements lock and capacity can't drop below the spots taken, counting completed signups, and the locks lift once everyone withdraws; deleting only what nobody ever signed up for; the farm's list with its counts, latest first and a page at a time; signups out of reach; deleting a farm deletes its opportunities and their signups, and leaves the members |
| `criteria_management` | Only administrators save criteria or turn them on, never reviewers, farms, or anyone signed out; a new criterion is a draft, trimmed, with its fields in order; a blank name or label, a missing or unknown field type, fields that aren't a list, or an unknown badge type is refused; a draft can be edited, keeping its version; turning on needs a rubric and a field, and an active criterion keeps them; farms see a criterion only while it's active; once a farm starts a submission, even a draft, it can only be turned on or off; turning it off keeps the draft but stops its submitting and its counting toward a badge, while a waiting submission can still be decided; nobody writes criteria directly |
| `badge_type_management` | Only administrators add, edit, or turn badge types on or off, never reviewers, farms, or anyone signed out; a new type is trimmed, last, and turned off; a duplicate name, an icon outside the six, a blank name, or a duration under a month is refused; edits keep the type's place; farms see a type only while it's on; a changed duration leaves an issued badge's expiry alone; a type turned off leaves farms' Badges tab but its badges still verify; nobody writes badge types directly |
| `audit_log` | No API role, not even the secret key, can use the audit schema; every public table but `state_time_zones` is logged; a sign-up is recorded against the new account and an invitation against its sender, without naming anyone on the next change; a signed-in user is always the one recorded; SQL changes have no user; each change keeps the row before and after and the changed row's ID; an update that changes nothing isn't recorded; deleting a farm's account records each row it removes and keeps the earlier ones; nobody can change, delete, or empty the log |
| `audit_events` | Only administrators read events, never reviewers, farms, or anyone signed out; each filter's checks; changes in separate transactions, or by different people in one, are separate events; a review with the status it sets is one event and the badge it issues another; a draft, its answers, and its submission are one evidence event; type, search, and date-range filters; pages newest first with an exact cursor and a total; a deleted account has no name and a deleted farm keeps its last; private values never leave the database |
| `token_ledger` | Only the owning farm marks a signup, from the start onward; never a withdrawn one; complete credits the opportunity's amount in the farm's tokens once, even zero, and is final; incomplete needs a reason, keeps it, refuses a different one, and is final too; members read only their own rows and balances, per farm, and farms read none; nobody writes the ledger directly; rows are never changed or deleted on their own; a row that doesn't match its signup, farm, or amount is refused; deleting a member or farm deletes its ledger rows |
| `cancel_volunteer_opportunities` | Only the owning, approved farm cancels, never another farm, a member, or signed out, and only before the start; the reason is trimmed, optional, and at most 500 characters; cancelling again changes nothing; a cancelled opportunity can't be edited, reopened, or have its cancellation undone, even by SQL; deleting keeps its rule; its signups are kept, and nobody joins, withdraws, or is marked or credited; members see it as cancelled by the farm, with the reason; it leaves finding and the "volunteers needed" marker; the audit log records it against the farm |
| `volunteer_terms` | Posting makes terms version 1, and only a change to a term makes the next; versions are never changed and can't be set or read directly; joining needs the current version and keeps it with the signup, refusing an older one with `GL002`; rejoining accepts the version then; a farm reads any of its versions and a member only the one they accepted; the credit is the accepted version's amount, even when the opportunity's has changed; complete and incomplete are final and record who decided and when, even against SQL; a version is part of its opportunity's audit event; versions go with their opportunity |
| `badge_reviewers_and_status` | An issued badge records each criterion's approving review, reviewer, and date, and even SQL can't set another reviewer; the badge's farm and administrators read the reviewers' names, and other farms, reviewers, members, and signed-out callers can't; farms can't read reviewer IDs; verification names no reviewer; only administrators expire a badge early, with a reason, and it then verifies as expired; a revoked or already expired badge can't be expired; revoking and expiring are kept in an append-only history with the administrator, reason, and date, which only administrators read; after an early expiry, earlier approvals no longer count and the badge doesn't come back; a status change is part of its badge's audit event; the history goes with its badge |
| `admin_users` | Only administrators list users, never members, farms, reviewers, or anyone signed out; one row per account and per open invitation, but not an accepted invitation whose account is gone; active, invited, and expired statuses, each with its date; an open invitation with no login listed by its invitation; a farm account named after its farm, with its contact person, and its farm's ID, which nobody else has; lowercase emails; search by name, contact person, farm, or email, ignoring case; the role and status filters, alone and together, with the total; paging; refusals; and only the listed columns, never a farm's address |
| `find_volunteer_opportunities` | Members find upcoming opportunities accepting volunteers, soonest first, from approved, listed farms only; full ones stay, marked full, with the spots left; the caller's own active signup shows, never anyone else's; the farm filter; paging; farms and signed-out callers get none; farm browsing's "volunteers needed" follows open spots, withdrawals, stopped opportunities, and starts, without exposing anything private |
| `volunteer_signups` | Only community members join, and only an approved, listed farm's opportunity; joining again returns the same signup; a full opportunity raises `GL001`; withdrawing reopens the spot and keeps the signup as cancelled; rejoining reuses it, if there's room; signups close once it starts, stops accepting volunteers, or the farm marks the signup; members read only their own, and My volunteering leaves out withdrawn ones but keeps stopped opportunities; a farm sees its volunteers' names and statuses, never another farm's; deleting a member deletes their signups |
| `volunteer_notifications` | One notice per save reaches each still-signed-up member when user-facing opportunity details change; withdrawn members are excluded; cancellations include the reason; members list and mark only their own; stable paging, unread counts, other-role and signed-out refusals |
| `farm_settings` | After setup, a farm edits its details in one update, but can't blank its address or exceed the bio limit. |
| `evidence_submissions` | A farm starts drafts for its own farm and active criteria, one open per criterion, and edits them only while open; answers match their field's type and criterion; reviewers and administrators never see drafts; nobody sets the status or file paths from the app; deleting a farm deletes its submissions. |
| `evidence_storage` | Both evidence buckets are private; a farm uploads only to its own staging folder and nobody reads staging; a final-bucket file is readable exactly when its submission is, and nobody writes there or deletes files from the app. |
| `review_holders` | Reviewers and administrators get only the id and name of the reviewer holding a review in progress, and nothing for unreviewed or decided submissions; the reviewer still can't read that profile directly; farms, community members, and signed-out callers get nothing |
| `submission_farm_details` | Reviewers and administrators get only the farm's name, city, and state for submissions past the draft stage, never contact details or the street address; farms, community members, and anonymous users get nothing. |
| `evidence_upload` | Only the owning farm passes the upload check, for an image or file field of an open submission with fewer than 5 files; a stored upload reports as stored, even after submitting. Every file stored in the final bucket must be correctly named and filed, match its field's type, and arrive while the submission is open and the field has room, and storing it sets the answer's path. The app's own writes are refused without revealing the submission's state. |
| `evidence_files` | `evidence_files` lists a submission's files only to those who can read it: the farm at any state, reviewers and administrators past draft. Only the owning farm passes the removal check, and only while the submission is open; a file that's already gone reports as not present, even after submitting. Once submitted, no file can be deleted or moved out, whoever asks, but a deleted farm's files can be; removing a required field's last file makes it unanswered. The app can't delete files itself. |
| `evidence_cleanup` | Cleanup is scheduled hourly; the listings find staging uploads more than 24 hours old and final-bucket files whose submission is gone or that aren't under their submission's farm, never an existing submission's, in batches of at most 500; only the server can list them; the scheduled request needs both Vault secrets and carries the server's key. |
| `review_decisions` | Reviewers and administrators read every decision; a farm reads only finished decisions on its own submissions, without the reviewer, through `farm_review_decisions`; one review in progress per submission; every finished decision needs a reason, approvals included (approvals recorded before 2026-11-17 may have none); finished decisions never change; nobody writes from the app; deleting a submission deletes its decisions. |
| `submit_and_review` | Only the owning farm submits, once every required field is answered (a file in a photo or PDF field's folder), recording the criterion version; only reviewers start reviews and record decisions, one review per submission at a time; the holder or an administrator releases one; each decision sets the submission's status; retries return the earlier result. |
| `criteria_access` | Farms, reviewers, and administrators read active criteria and their fields, and administrators also read retired ones. Community members and anonymous users get nothing, and nobody writes them from the app. |
| `badge_tables` | The six badge types exist in order with their icons and 12-month durations, and every criterion has one; a farm can't hold two valid badges of one type at once, a revoked badge needs a reason, and deleting a farm deletes its badges and their links; a link records its approving reviewer and refuses a submission no reviewer approved; a farm reads only its own badges, and not reviewers' IDs on their links, administrators read all, signed-in users read only active badge types, and nobody writes them from the app. |
| `issue_badges` | The approval that completes a badge type issues the farm's badge for 12 months, linked to the approvals behind it; partial approvals, rejections, retries, and inactive types issue nothing; every criterion approved again renews the same badge before expiry and issues a new one after; approvals over 12 months old or from before a revocation don't count. |
| `revoke_and_verify_badges` | Only administrators revoke a badge, with a reason, once; anyone, signed in or out, verifies a badge by its public ID as valid, expired, or revoked, with the farm's name, city, and state and the criteria it was issued for; unknown IDs and deleted farms' badges give nothing; the result never has internal IDs, the street address, contact details, the reviewer, or the revocation reason. |
| `badge_progress` | A farm gets each active badge type with its criteria, counting approvals, open submissions, and current badge (valid or expired; none if revoked); approvals over 12 months old or from before a revocation don't count; other roles get an empty list and signed-out users nothing. |
| `farm_locations` | A farm's point: all its parts or none, in range; the farm chooses only whether it's shown exactly and places its pin only through `set_farm_location()` (US points, farms only, its own farm); a changed address clears it; only the server records geocoding, for the address looked up and never over the farm's pin; the hourly job's list, request, and schedule; browsing shows the exact point only when chosen and rounds it otherwise, never how it was found; and the audit log hides the coordinates |
| `farm_browsing` | Community members list only approved, listed farms and open one by its public ID; search, category/badge/state filters, and cursor pages work; only valid, unexpired badges appear; other roles get nothing, and results never expose internal IDs, contact details, street addresses, ZIP codes, or revocation reasons. |
| `restore_invitation` | Undoing a failed re-send restores the earlier invitation and the never-used login's role and name; only the server can call it. |
| `reviewer_access` | Only administrators turn access off or on, never reviewers, farms, members, or anyone signed out; only accepted reviewers, never other roles or a reviewer still invited; turning off releases reviews in progress and keeps finished decisions; repeating either; while off, the reviewer reads their own profile but can't start, decide, or release a review, or read submissions, answers, decisions, farms, or holders, or turn themselves back on; other reviewers carry on and take the released review; turning on restores everything; the Users list's disabled status; the audit log; and only reviewers can be turned off, even by SQL |
| `revoke_invitations` | Only the Edge Function revokes, for an administrator; pending only, never accepted or expired, and not when the invitee has a review to keep; the profile goes at once and the login is returned; repeating it; a revoked invitation grants nothing to its login, its link, or accepting; it can't be both revoked and accepted; the Users list shows it as revoked; the audit log records it against the administrator; inviting the email again, giving a leftover login its profile back; and restoring after a failed re-send keeps it revoked |
| `delete_account` | Only the Edge Function deletes an account, never anyone signed in or out, and an unknown account is reported; a reviewer or administrator with decisions on record is refused and nothing changes; a reviewer without them is deleted, with their review in progress released and their invitation gone; a farm takes its farm and what belongs to it, its signed-up volunteers get a cancelled notice for each opportunity that hasn't ended, and notices outlive the opportunity; a member takes their signups, tokens, and notices; the last administrator can't delete; audit rows about what was deleted keep only their IDs, with who acted recorded, and the log still can't be changed otherwise |
| `products_access` | A farm manages only its own products, with valid categories and token values. |
| `first_admin` | Only one first admin can be created, and the last admin can't be removed or demoted. |
| `invitations` | Only admins invite. Duplicate invitations are rejected, expired ones can be re-sent, and app users can't read the invitations table. |

### App tests (`src/__tests__/` and `supabase/functions/`)

These use a fake Supabase client or a fake signed-in state, so they need no database.

| Area | Files | Checks |
|---|---|---|
| Services | `auth-service`, `profile-service`, `farm-service`, `invitation-service`, `errors` | The right Supabase calls in the right order, and failures turned into readable app errors; revoking an invitation through the invite function, with its reasons passed on; whether the signed-in reviewer's access is off; the farm's own point read without `geocode_attempted_at`, geocoding through `geocode-farm` (a match, no match, the function's own error, unreachable, an unusable reply), placing a pin (US points only, checked before any call), and the exact-location choice |
| Helpers | `distance` | Great-circle miles, their wording ("About 12 mi"), sorting nearest first with ties and farms without a point in order and last, and narrowing to a distance |
| Helpers | `farm-map` | Which farms go on the map and how many don't, pin labels, the region shown (the country with no points, room around several, not closer than about 9 km for one), and the approximate area's fill colour |
| Screens | `farm-setup-flow`, `farm-settings` | Setup's three steps, with "Is this your farm?" after Location: a match and its pin, no match with the map on the farm's state and a tapped pin saved, the exact-location switch, the lookup being down without blocking, and Back to the address. Farm settings' Map location: where a pin came from, finding a farm without one, moving it, the switch and its failure, looking up a saved new address, and the "save your new address first" note |
| Screens | `farm-discovery` (Near me), `device-location` | Near me: nearest first with each card's distance and farms without a point last, narrowing to a distance with its empty state and Show any distance, asking only when turned on and turning off from its sheet, the asking, refused, and unavailable lines, the member on the map, and the route never sending the location to farm browsing; `useDeviceLocation()`'s permission, position, refusal, failure, and turning off while asking |
| Screens | `farm-pin-map-web` | The web pin map with Leaflet faked: opening on the farm's state, a click placing the pin, following the pin, ignoring clicks while saving, and removing the map; a starting view for every state in the list |
| Screens | `farm-discovery-map-web` | The web map with Leaflet faked: Leaflet starts only once the map is on the page, with tiles and their credit; a pin per farm with a point and a circle per approximate one; fitting several, zooming to one, the country for none; a clicked pin's card opening the farm; and removing the map when it leaves the page |
| Screens | `forgot-password-screen`, `reset-password-screen`, `routing-rules`, `auth-provider` | Password reset ([api.md §3.1](api.md#31-reset-a-password)): asking for a link with the same confirmation either way, a refused request and retrying; opening the link's code once, signed out only, and the invalid-link state with Send a new link; the hold on the reset screen from the recovery until the password is saved, through the reload a saved password causes, dropped on signing out and for a pending invitee; saving, a refused password, and signing out other devices only after it's saved |
| Screens | `delete-account-screen`, `auth-service`, `auth-provider`, `routing-rules`, `role-selection-screen` | Deleting your own account ([api.md §3.2](api.md#32-delete-your-account)): the password needed first; a wrong password shown on the field with another try; why a reviewer's or administrator's account has to stay; Back deleting nothing; the function's reasons passed on and a safe message when it can't be reached; signing out after deletion and Landing's "Your account has been deleted." until the next sign-in; the screen open to every signed-in role and not when signed out; and the Delete account link on each role's account area |
| Services | `criteria-service`, `evidence-service`, `review-service` | Active criteria; for administrators, every criterion with its status (draft, inactive, or active), saving one with its fields, turning it on or off, and the checks and messages for each; evidence drafts, answers, summaries, and submission; reviewer queue/detail/stats/history, review locks, a required reason for every decision, approvals included, and protected review transitions |
| Services | `badge-service` | Active badge types in order; for administrators, every type, adding and editing one, turning it on or off, and the checks and messages for each; a farm's progress toward each badge type, with each criterion's status, the approved count, and its current badge; verifying a badge by its public ID, with unknown, blank, and malformed IDs; a badge's approvals with each reviewer, a refusal, and a bad ID refused before any call |
| Services | `token-service`, `product-service`, `errors` | The member's balances per farm and their history, with its cursor, and connection failures; a farm's wallet products; redeeming at the price shown with a request ID, and each refusal's message (sold out, too few tokens, a changed price, a product gone, not a member); a farm's redemptions, waiting or handed over, with exact cursors, and marking one; products' description, quantity, and Sold out, checked before any call, and a redeemed product's removal refused |
| Screens | `wallet`, `farm-redemptions`, `farm-products`, `farm-detail` | Redeeming from a real farm's wallet: one request ID per opening of the sheet, kept for a retry; the new balance; a refusal shown in the sheet, which follows the refreshed price; pickup status in Activity. The farm's Redemptions tabs, Handed over, a refusal, Show more, and loading failure. The product form's description, quantity, and Sold out. A farm page's Products, with Sold out and no count |
| Services | `volunteer-service` | Marking volunteers complete or incomplete, with the reason checked first and the database's explanation shown; finding opportunities, with the farm filter and its cursor; joining and withdrawing, with the full, closed, and not-available messages; the member's signups and where each stands; the farm's volunteers; the farm's opportunities with their signup counts, ended, and full; a full page and its cursor; posting trimmed fields for the farm, with every wrong field named before any call; a start in the past; the approval, locked-terms, not-found, and delete messages; cancelling, with the reason trimmed and checked first, and the started, not-found, and cancelled messages; joining with a terms version, refused before any call when it isn't a positive whole number, and the changed-terms message; reading one version of the terms; the accepted version and decision time on each signup and volunteer; a final decision's message either way; a signup on a cancelled opportunity standing as cancelled by the farm, with the reason |
| Services | `notification-service` | Notification mapping, exact cursors, unread counts, one/all read actions, invalid IDs and cursors refused before any call, and safe database/connection failures |
| Services | `audit-service` | Events and their filters passed on, full pages and exact cursors, filters and IDs refused before any call, nobody and deleted accounts as who acted, a reason as notes, every event title, field names, and the 30-day default range |
| Services | `admin-service` | The waiting farms and every-farm mappings, full pages and exact cursors, bad cursors and farm IDs refused before any call, badge status mapping, and the messages for a refusal, an unfinished or missing farm, and a lost connection; revoking and expiring a badge by its public ID with a trimmed reason, refused before any call without one, and the not-found and state messages; a badge's status history with each administrator; listing users with a farm account named after its farm and carrying its farm's ID, the trimmed search and filters, the total, a full page and its cursor, and a long search, unknown role or status, or bad cursor refused before any call; turning a reviewer's access off or on, with the reviews released, each refusal's message, and a bad account ID refused before any call |
| Screens | `admin-audit-log` | The Audit log tab's cards, search, type and date-range sheets, count and Load more, a failed page, and loading, failure, and empty states; Log Detail's fields, status change, changes with private values hidden, a deleted account, and notes; the audit wording; and the list hook's 30-day start, kept range across pages, filters, paused search, and retry |
| Screens | `admin-users` | The Users tab's cards (a farm by its farm's name, with its contact person), search after a pause, role and status sheets, count and Load more, and loading, failure, and empty states; the `•••` menu offering only what fits each card; a farm's View badges opening its badges; revoking, turning reviewing off and on, and re-sending, each with its notice, and a refusal shown in the confirm sheet; Invite and the bottom bar; and the reviewer home's notice when their reviewing is off, with a failed check counting as on |
| Screens | `admin-more` | The administrator's More tab opened from Home, its selected tab and the way back, no Sign out on the admin home, Sign out disabled while pending, and a safe message with retry when it fails |
| Screens | `admin-farm-badges` | A farm's badges from the Users tab, each with its status, dates, and history, which is asked for only for expired and revoked badges; Expire early and Revoke offered only where the database allows them; a required reason, trimmed; each change's notice and reload; a refusal kept in the confirm sheet, and Cancel; loading failure with Try again, and no badges; and the way back to Users |
| Screens | `admin-badge-types` | The administrator's badge-type list and states, add/edit actions, six icon choices, field errors, active/inactive controls, and the required warning before a duration change |
| Services | `farm-discovery-service` | Community farm list/detail mapping, with whether each farm needs volunteers and its public point (none when missing or unusable, exact only when the farm chose it), fixed-size cursor pages, trimmed search and filters, public-ID validation, and safe database/transport failures |
| Services | `evidence-file-service`, `evidence-device` | Photos re-encoded as JPEGs within 1000 × 1000 and PDFs within 10 MB; prepare, the staging upload, and finalize in order; retries only where safe; the server's errors passed on; temporary copies deleted; files listed with five-minute links; the pickers' options |
| Signed-in state | `auth-provider`, `loading-screen`, `opened-route` | Loading the session, profile, and farm; signing out; giving up after 15 seconds; signing out an account that no longer exists; returning to the opened address |
| Routing | `routing-rules` | Each kind of user lands on the right screen and can't reach the wrong ones |
| Screens | one file per screen | Validation messages, buttons disabled until the form is valid, the right service calls, error display, role-specific content |
| Screens | `reviewer-queue`, `review-submission` | The reviewer queue, Review submission, and decision screens over sample props, and their hooks and routes with the review service mocked: mapping the service's data, starting and releasing a review, opening files, recording decisions, and failures |
| Screens | `farm-discovery` | Farm cards, search, product/badge/state filters, the map (a pin per farm with a point, labelled exact or approximate, circles for approximate ones, "N farms aren't on the map yet", a tapped pin's card opening the farm, the map following search and filters, and no map for an empty list), and the Farms screen's states over sample props; plus the route and `useFarmDiscovery()` with the farm discovery and badge services mocked: every page loaded, each seal chosen by its badge type's icon, public product categories retained for filtering, no sample label on real farms, failures with Retry, and a newer load winning over an older one |
| Screens | `notification-center` | Loading, error/retry, empty, unread/read, changed-field chips, mark-one, mark-all, and load-more behavior; the community bell's unread badge and action |
| Screens | `farm-approval-refresh` | Inside the real auth provider: a waiting farm picks up its approval when the dashboard comes into view or the app returns to the foreground; it stays waiting while not approved; an edit saved during the check is kept; a failed check or another farm changes nothing; an approved farm isn't read again |
| Screens | `evidence-live` | The farm's evidence rows, the badge page (each criterion's status, starting and continuing submissions, an earned or expired badge, and an unapproved farm), and Submit evidence with the services mocked: saving answers as the farm goes, uploads, removal, viewing, submitting, the fields the server says are missing, clarification, rejection, and approval |
| Edge Function | `invite-user/handler.test.ts` | Who may invite, input checks, error codes, emailing or creating a link as asked (the link returned only for a link), and undoing the invitation if the email or link fails, including Supabase's email rate limit, an address the project can't email yet, and one it already counts as confirmed; revoking: revoke before deleting the login, nothing to delete, a login already gone, a deletion to retry, who may revoke, a bad ID, and the database's refusals |
| Edge Function | `delete-account/handler.test.ts` | The password checked before anything is deleted, then the data, then the login; sign-in and a password required; a wrong password, Supabase's sign-in rate limit, and the check being down; the database's reason when an account has to stay, keeping the login; finishing an earlier try whose data is already gone, a login already gone counted as done, and a try-again message when only the login is left; and the password never in a response |
| Edge Function | `evidence-upload/handler.test.ts`, `evidence-upload/file-check.test.ts` | Preparing and finalizing uploads, and removing files: sign-in, input checks, error codes without internal details, staging paths from the session, retries, cleanup of rejected files, and refusals that arrive after the check; recognizing JPEGs (and their size) and PDFs from their contents, whatever they're named |
| Edge Function | `evidence-cleanup/handler.test.ts` | Only the service role key runs cleanup; batches until none are left or the run's limit; each bucket is cleaned even if the other fails; failures report counts so far and are retryable |
| Edge Function | `geocode-farm/handler.test.ts` | The geocoder request and reading its reply; a farm's match saved and returned with the matched address, no match recorded, a changed address or pin, and the geocoder down; who's refused before any lookup; the hourly run's counts only, stopping when the geocoder is down |

### Farm dashboard UI foundation

Completed farm accounts see the dashboard at `/home`. Farm-only routes
`/create-opportunity` and `/submit-evidence` provide editable form previews based
on the supplied wireframes. They use the authenticated farm name; they do not
create records or claim badge awards, review updates, or volunteer signups.
The dashboard also includes badge and farm-settings placeholder tabs.

While the farm is waiting for approval, the dashboard calls
`useFarmApprovalRefresh()` (`src/hooks/use-farm-approval-refresh.ts`). It reads
the farm again whenever the dashboard comes into view or the app returns to the
foreground, and hands only the approval to the auth provider's `setFarm()`, so
the farm sees it without signing out.

Opportunity publishing, draft persistence, evidence uploads, and review submission
are disabled pending the server workflows in [api.md](api.md). Form values are
local to each screen and discarded when it unmounts. The cover-cropping rubric is
explicitly a preview until active criteria can be loaded. Recurrence, safety and
completion fields, and saved opportunity drafts require contract/model alignment
before persistence. Evidence states are settled ([api.md](api.md) §6.2 and §6.3),
and [the evidence plan](plans/evidence-review-plan.md) connects this preview.
No new external service or dependency is introduced.

GLE-138 extends the evidence preview with a criterion-selection step and all five
submission states. Direct preview routes use `/submit-evidence?preview={status}`.
The temporary dashboard sample controls have been removed. The form uses
`src/constants/evidence-preview.ts` for sample criterion/field definitions and
status labels. It supports local text/date/caption edits, date validation, up to
five sample files per photo/PDF field, and confirmation before removing a sample.
Clarification is editable; submitted, approved, and rejected examples are read-only.
A rejected example can reset to a new draft preview. Real file viewing, selection,
upload, and submit/resubmit remain disabled. No draft is saved when leaving.

The Home tab's evidence section (`farm-evidence.tsx`, GLE-137) accepts loading,
unavailable, error/retry, empty, and populated presentation states. Awaiting review
has a clock icon; needs more info uses the specified amber fill with dark text and
a warning icon. With an open callback, each entire row is a button with its
criterion/status label and press feedback; without it, rows remain static.
Draft and final outcomes use plain rows pending final designs (`TODO(design)`).
On Home, the section shows the farm's real submissions from `listMySubmissions()`
(`DashboardEvidence` in `farm-dashboard.tsx`, through `src/hooks/use-farm-evidence.ts`),
and a row opens its submission. **Explore badges** opens the Badges tab
(`farm-badges.tsx`), which shows the farm's progress toward each badge type from
`getMyBadgeProgress()`. The dashboard loads it once (`useMyBadgeProgress`) for
both the tab and the Home tab's badge row. An upcoming badge's card opens its
page (`EvidenceCriteriaScreen`), and an earned one opens its verification result
(`/verify-badge?id={badge ID}`), which links back to that page and, for the
farm's own badge, shows each criterion's approving reviewer from
`getBadgeApprovals()`. The tab's sample
preview still opens the sample forms and a sample result.


The Home tab's **Your products** section (`farm-products.tsx`) lists, adds,
edits, and removes the farm's products through `product-service`, with each one's
description, quantity, and Sold out. Above it, **Redemptions**
(`farm-redemptions.tsx`, through `src/hooks/use-farm-redemptions.ts`) lists the
farm's redemptions, waiting for pickup or handed over, and marks them handed over
through `token-service`.

The Farm settings tab (`farm-settings.tsx`) edits what the farm record stores: the
contact details, address, and bio. **Save changes** saves them together through
`saveSettings()` in `farm-service`, then replaces the farm in the signed-in state
with `setFarm()`, so the page doesn't reload. The **Public farm profile** switch
saves through `setListed()` once the farm is approved (GLE-155). Sign-out is
functional and appears only in this tab. The **Map location** card shows the
farm's pin and the exact-location switch (`farm-location-picker.tsx`), and saving
a new address looks the new one up. The Location step saves the address with
`setFarm()`, not `reload()`, since reloading shows the loading screen and would
leave the step before "Is this your farm?".

`farm-service` selects the farm's columns by name. Signed-in users can't read
`approved_by`, the administrator who approved the farm, so `select('*')` on
`farms` is refused (GLE-149). Nor can they read `geocode_attempted_at`, the
hourly geocoding job's own column. For the map ([farm map plan](plans/farm-map-plan.md)),
`geocodeMyFarm()` asks the `geocode-farm` Edge Function for the saved address's
point, `setFarmLocation()` places the farm's own pin, and
`setShowExactLocation()` saves whether browsing shows the exact point.
`farm-discovery-service` gives each farm its public `point`, and
`src/utils/distance.ts` works out distances on the device.

### Community, reviewer, and admin homes

`src/app/(app)/home.tsx` picks the home for the signed-in role. Each home is a
container (`community-home.tsx`, `reviewer-home.tsx`, `admin-home.tsx`) that
reads the profile and `use-role-home-data.ts`, plus a `*-view.tsx` that only
renders props. The reviewer home's hook reads the review service, and the
community home's reads the token and volunteer services (plan entries 5.3 and
6.3), and the admin home's figures come from the admin service's
`getHomeCounts()`, apart from Tokens credited, which shows a dash until an
administrator-only aggregate exists. Labeled samples, such as the farm
dashboard's and Badges tab's "Preview sample" links, appear only in
development builds (`SHOW_SAMPLE_HOME_DATA`). The admin
home's Recent activity is already live: `useAdminRecentActivity()` reads the
newest audit events of the last 30 days. The
"waiting 5+ days" threshold is `EVIDENCE_WAITING_DAYS` in
`src/constants/role-home.ts`. Details and open items are in
[ui-spec.md](design/ui-spec.md).

**Reviewer queue (GLE-140).** `useReviewerHomeData()` returns `{ state, refetch }`;
`refetch` backs the queue's Retry. Each queue entry is a `ReviewQueueItem`: the
farm's name, city, and state only (never contact details or the street address),
the criterion, when it was submitted, `resubmitted`, and `heldBy` (the reviewer
holding an in-progress review, with `self` for the signed-in reviewer). The pieces:

| File | What it does |
|---|---|
| `src/components/review-queue-card.tsx` | `ReviewQueueCard` (awaiting review, resubmitted, held by another reviewer, held by you), `ReviewQueueCardLoading`, and `QueueStatusChip`. A card held by another reviewer is disabled; every card is disabled until `onOpen` is passed. |
| `src/components/review-queue-sheet.tsx` | `ReviewQueueSheet`, a bottom sheet for picking one option (criterion filter, sort). |
| `src/utils/review-queue.ts` | Client-side filtering and sorting (`applyQueueFilters`), the criterion options, "Next in queue" (`nextInQueue`), and the count line. |
| `src/components/role-home-ui.tsx` | `HomeShell` gained `fixedHeader` (the app bar stays put) and `sticky` (a region that sticks under it while scrolling), used only by the reviewer home. |

Filtering and sorting work on whatever the hook returns, so connecting the review
service (evidence plan step 3.4) only changes the hook. Tests are in
`src/__tests__/reviewer-queue.test.tsx`.

**Review submission and decisions (GLE-141).** Reviewer-only screens live in the
`(reviewer)` route group, guarded by `useRouteAccess().reviewer`. The submission
travels in the route as `id`; nothing is held in global state.

| File | What it does |
|---|---|
| `src/app/(app)/(reviewer)/review-submission.tsx` | Route `/review-submission?id=`. Loads the submission with `useReviewSubmission(id)` and opens a decision. `preview=loading` or `preview=error` shows those states. |
| `src/app/(app)/(reviewer)/review-decision.tsx` | Route `/review-decision?id=&mode=approve\|reject\|clarify`. Cancel goes back; Confirm starts the review if the reviewer doesn't hold it, records the decision, and returns to `/home` with the result for its toast (`reviewResult`, `reviewFarm`). |
| `src/components/review-submission-view.tsx` | Review submission: summary card, rubric, answers by type, earlier decisions, Start or Release review, and the three decision buttons. Loading, error, not-found, and unavailable states. |
| `src/components/review-decision-view.tsx` | The confirm screen in its three modes: context card, notes field, confirm, and Cancel. Notes stay in local state. |
| `src/components/review-page-ui.tsx` | Shared pieces: `ReviewPage` (fixed Calm header with a page title, no nav), the back link, page title, section label, outline and text buttons, and the context card. |
| `src/hooks/use-review-submission.ts` | `useReviewSubmission(id)` and the `ReviewSubmissionDetail` type. Loads the submission from the review service's `getSubmissionForReview()` and its files from `listEvidenceFiles()`. |
| `src/constants/review-samples.ts` | Sample details for each submission in the reviewer home's sample queue, used by the tests. |
| `src/utils/review-decision.ts` | The three decision modes, their copy, and `canConfirmDecision()` (reject and clarify need non-blank notes). |

`HomeShell` gained a `toast` slot (above the nav), used for the decision's
result; `HomeHeader` takes a `pageTitle`; `HomeActionButton` gained `danger` and
`warning` tones; and the sample-data label is now the shared `HomeSampleLabel`.
Tests are in `src/__tests__/review-submission.test.tsx`.

**Farm discovery (GLE-157).** Community-only screens live in the `(community)`
route group, guarded by `useRouteAccess().community`. `/farms` is the community
bottom bar's Farms destination; the community home's Farms item opens it.

| File | What it does |
|---|---|
| `src/app/(app)/(community)/farms.tsx` | Route `/farms`. Loads farms with `useFarmDiscovery()`; Home in the bottom bar goes back to `/home`. `preview=loading`, `preview=error`, or `preview=empty` shows those states, and `preview=sample` the labeled sample farms. |
| `src/components/farm-discovery-view.tsx` | The screen: search, the Products, Badges, State, and Near me filters, the list or the map, the floating Map and List button, and the loading, empty, no-results, error, and not-connected states. |
| `src/components/farm-discovery-card.tsx` | `FarmDiscoveryCard` (default and pressed): name, place, up to six badge seals then "+N", and the Volunteers needed pill; the badge count is in its label. Disabled without `onOpen`. |
| `src/components/badge-seal.tsx` | `BadgeSeal`, an earned badge's scalloped seal with its practice drawing (Figma "badges"), on farm cards and a farm's page. Decorative: the screen says the badge in words. |
| `src/components/farm-discovery-map.tsx` | The map on phones ([farm map plan](plans/farm-map-plan.md) step 4): `react-native-maps`, Apple Maps on iOS and Google Maps on Android, in Expo Go. A pin per farm shown that has a public point, green when exact and dark with a 1 km circle when approximate; the map follows search and filters. Jest uses `jest/react-native-maps.tsx` in its place. |
| `src/components/farm-discovery-map.web.tsx` | The same map on web, with Leaflet, loaded only in the browser (the web app is first rendered in Node). Map tiles come from `EXPO_PUBLIC_MAP_TILE_URL` and `EXPO_PUBLIC_MAP_TILE_ATTRIBUTION`, and default to OpenStreetMap's own server until a provider is chosen. |
| `src/hooks/use-device-location.ts` | `useDeviceLocation()`, for Farms near me ([farm map plan](plans/farm-map-plan.md) step 6): asks for the device's location with `expo-location` only when the member turns Near me on, and gives asking, on, refused, or unavailable. The Farms route holds it; distances are worked out on the device with `src/utils/distance.ts`, and nothing about the location is sent or stored. |
| `src/components/farm-pin-map.tsx`, `farm-pin-map.web.tsx` | The map for placing the farm's own pin ([farm map plan](plans/farm-map-plan.md) step 5): tap where the farm is, and on phones drag the pin. With no pin it opens on the farm's state (`src/constants/us-state-centers.ts`). The web version uses Leaflet like the Farms tab's. |
| `src/components/farm-location-picker.tsx`, `src/hooks/use-farm-pin.ts` | The pin and the exact-location switch, on the Location step ("Is this your farm?") and in Farm settings' Map location card. `useFarmPin()` geocodes the saved address, places the pin, and saves the switch, handing the farm read again to the signed-in state. |
| `src/components/farm-discovery-map-footer.tsx` | Under both maps: how to read the pins, how many farms aren't on the map yet, and the tapped pin's farm card. |
| `src/utils/farm-map.ts` | The farms that can be placed, the region to show, pin labels, the approximate circle's size, and the "not on the map yet" wording. |
| `src/hooks/use-farm-discovery.ts` | `useFarmDiscovery()` and the `DiscoveryFarm` type: public fields only. Loads every page of `listFarms()` whenever the tab comes into view, and gives each valid badge its seal by its type's icon from `listBadgeTypes()`. `id` is the farm's public ID, and "volunteers needed" comes from farm browsing. |
| `src/constants/farm-discovery-samples.ts` | The five sample farms from the frames, for `preview=sample` and the tests, with sample points: one exact, three approximate, and one with none. |
| `src/app/(app)/(community)/farm-detail.tsx` | Route `/farm-detail?id={farm public ID}`, opened from a farm card or map pin. Back returns to `/farms`; a badge's Verify opens `/verify-badge?id=` with it looked up. `preview=loading` or `error` shows those states. |
| `src/components/farm-detail-view.tsx`, `farm-badge-row.tsx` | The farm's page (Figma `community-farm-detail`): name and place, "Volunteers needed" (an open spot) and its seals, its valid badges as cards with Verify, its products with Sold out, and up to two opportunities as date cards. A card opens `/opportunity?id=&farm=`, and "See all" opens `/volunteer?farm=&farmName=`; a sample farm's cards stay disabled. |
| `src/hooks/use-farm-detail.ts` | `useFarmDetail(id)`: the farm, its valid badges, and its products from `getFarm()`, seals from `listBadgeTypes()`, and its open opportunities from `findOpportunities({ farmPublicId })`, dated in the farm's zone, reloaded whenever the page comes into view. A sample farm's ID opens its labeled sample (`farm-detail-samples.ts`); any other ID that isn't a public ID, or a farm that isn't listed, shows the error state. |
| `src/utils/farm-discovery.ts` | Search by name or city; combined product category, earned badge, and state filtering; badge wording; the "+N" count; and the card's accessible label. |

**Volunteering and the Wallet (GLE-181 and the `wallet` branch; plan entries
5.3 and 6.3).** The community bottom bar's Volunteer and Wallet destinations,
connected on 2026-11-18. A member can hold several signups. Each screen loads
whenever it comes into view; development builds keep the frames' labeled
samples as previews (`preview=sample` on the tabs, and any `sample-` ID).

| File | What it does |
|---|---|
| `src/app/(app)/(community)/volunteer.tsx` | Route `/volunteer`: the member's undecided signups as cards, then the open opportunities they haven't joined, a page at a time. `farm` and `farmName` narrow it to one farm (from its page's "See all"). |
| `src/app/(app)/(community)/opportunity.tsx` | Route `/opportunity?id=` (and `farm=` from a farm's page). Sign up confirms in a sheet and sends the terms version shown; a refusal, such as changed terms, shows the reason and reloads. |
| `src/app/(app)/(community)/current-opportunity.tsx` | Route `/current-opportunity?id={signup ID}`: the signup's status, the terms the member accepted, its outcome, and Withdraw while it's upcoming. |
| `src/hooks/use-volunteer.ts` | `useVolunteerTab()`, `useOpportunity()`, and `useCurrentOpportunity()` over `findOpportunities()`, `listMySignups()`, `getOpportunityTerms()`, `joinOpportunity()`, and `withdrawSignup()`. Times are in the farm's zone; one opportunity or signup is found by reading its list a page at a time. |
| `src/app/(app)/(community)/wallet.tsx`, `farm-wallet.tsx` | Routes `/wallet` (a card per farm, no total) and `/farm-wallet?id={farm public ID}` (that farm's balance, products to redeem, and history). |
| `src/hooks/use-wallet.ts` | `useWallet()` and `useFarmWallet()` over `listMyBalances()`, every page of `listMyHistory()`, and `listWalletProducts()`. `redeem()` calls `redeemProduct()` and then reloads quietly, so the open sheet stays; the samples redeem in memory. |
| `src/components/farm-wallet-view.tsx`, `redeem-sheet.tsx`, `reward-row.tsx`, `token-row.tsx` | A farm's wallet, its Redeem cards, and its activity, with each redemption's pickup. The redeem sheet (Figma `community-wallet-farm-popup` and `-redeem-success`) makes one request ID each time it opens, from `src/utils/request-id.ts`, and sends it again on a retry. |
| `src/hooks/use-focused-load.ts` | `useFocusedLoad()`: loads when a screen comes into view and again on reload, keeping the newest response. Reload calls the loader directly, because the React Compiler drops a counter that's only a dependency. |
| `src/constants/volunteer-samples.ts`, `wallet-samples.ts` | The frames' labeled samples, and their in-memory sign-up, cancel, and redeem state. |
| `src/utils/volunteer.ts`, `wallet.ts` | Statuses, sign-up availability, the farm's-zone dates, times, and the cards' and rows' labels. |

Tests are in `src/__tests__/volunteer.test.tsx`, `wallet.test.tsx`, and
`community-home-data.test.tsx`.

`HomeNavItem` takes an `onPress`: an unselected item without one is disabled and
dimmed. `usStateName()` in `src/constants/us-states.ts` reads a state code as
its name. Tests are in `src/__tests__/farm-discovery.test.tsx`.

**Community screens (December design).** Every community member screen (Home,
Profile, Farms, a farm's page, Volunteer and its opportunity pages, Wallet and a
farm's wallet, and Notifications) is built from the Figma "new main community
screens" frames on shared pieces; reviewer, administrator, and farm screens keep
`HomeShell` and their own UI. Details are in
[ui-spec.md](design/ui-spec.md#december-community-design-update).

| File | What it does |
|---|---|
| `src/constants/community-theme.ts` | The frames' colors (`CommunityColors`), type scale (`CommunityType`, in the app's Manrope), and sizes (`CommunityLayout`). |
| `src/components/community-ui.tsx` | `CommunityShell` (Back, title, subtitle, header icons, content, a control floating above the bar, and the bottom bar, as a tab page or a narrower detail page), `communityNav()`, `LimeGlow`, cards, `DateCard` and `DateCardGrid`, `GlowNumber`, `CommunityButton`, chips, message cards for empty and error states, sections, the Lime pill, text links, loading, the header's bell and Profile icons, and `CommunitySheet` (the confirm card used by sign-up, cancel, and redeem). |
| `src/app/(app)/(community)/community-profile.tsx` | Route `/community-profile`, opened from the home's Profile icon: the member's name (editable), email, Sign out, and Delete account. |


The Home tab’s **Explore badges** action opens the Badges tab. With its sample
preview on, each practice card opens a sample page through
`/submit-evidence?practice={practice-id}`. The six practice forms are labeled
frontend examples; they do not establish official badge-to-criterion assignments.
`/submit-evidence` (`src/app/(app)/(farm)/submit-evidence.tsx`) picks the screen
from its parameters:
- `?badge={badge type ID}`: the badge's page, with its criteria and where the
  farm stands on each (`evidence-criteria-screen.tsx`). Starting or opening a
  submission from it adds `from=badge`, so the form returns to that page;
- no parameters: nothing to show, so it goes to the Badges tab;
- `?submission={id}`: one of the farm's submissions, editable while a draft or
  needing clarification, otherwise read-only (`evidence-form-screen.tsx`).
  Answers save as the farm goes; photos and PDFs upload through
  `evidence-file-service`;
- `?practice=`, `?preview=`, or `?selectionState=`: the labeled GLE-138 and
  GLE-139 samples, unchanged.

To try it locally, the database needs criteria: `npx supabase db reset` loads the
seed's placeholder ones (and removes other local data). Run
`npx supabase functions serve` for uploads.

### Reviewer Profile (GLE159)

[`reviewer-profile.tsx`](../src/app/(app)/(reviewer)/reviewer-profile.tsx) is inside the reviewer-protected route group. It reads the current name and email from `useAuth`, signs out through `useSignOut`, and uses the reviewer `HomeShell`. Home no longer includes reviewer sign-out. Its bottom Profile tab opens this route; the Profile screen links back to Queue or History in Home. Navigation and sign-out behavior are covered by [`reviewer-profile.test.tsx`](../src/__tests__/reviewer-profile.test.tsx).

### Reviewer Criteria

[`reviewer-criteria.tsx`](../src/app/(app)/(reviewer)/reviewer-criteria.tsx) lives in
the reviewer-protected group. It loads criteria and badge types through typed
services and cancels stale state updates on unmount.
[`reviewer-criteria-view.tsx`](../src/components/reviewer-criteria-view.tsx) renders
the grouped list and read-only `?id=` detail, with loading, empty, retry, and
unavailable states. Home's Criteria tab and rubric link, and Profile's Criteria
tab, open the list. No migrations or external services are required.

Reviewer presentation uses shared spacing and radii from
[`reviewer-layout.ts`](../src/constants/reviewer-layout.ts) and the shared tab
configuration in [`use-reviewer-nav.tsx`](../src/hooks/use-reviewer-nav.tsx).
[`review-page-ui.tsx`](../src/components/review-page-ui.tsx) applies the same
reviewer header and surface treatment to submission and decision details.

### Farm opportunity screens (GLE-178)

`src/app/(app)/(farm)/create-opportunity.tsx` posts opportunities and reuses the
form for editing via its `id` parameter. `manage-opportunity.tsx` is the separate saved-detail page, with an Edit opportunity action and `opportunity-volunteers.tsx` for completion decisions. Manage also preserves GLE-190 cancellation, with an optional reason and a read-only cancelled state. `src/components/farm-opportunities.tsx`
loads the dashboard's real paged list on focus. `farm-settings.tsx` saves the US
time-zone selection. `src/utils/opportunity-time.ts` converts and formats farm-zone
times without relying on the device's zone. See [Flows 9 and 10](design/user-flows.md#flow-9-post-a-volunteer-opportunity).
