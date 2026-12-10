# Remaining Work Plan

**Status:** Written 2026-12-07 from main at `b77ac92`, with the App Store and Google Play requirements checked the same day. It lists everything not yet built. Check items against the code before starting one, since the visual redesign is still landing, and check store rules again before submitting, since they change often.

This is the list of work still to build, for the student team and whoever continues the code after handoff. The [launch plan](launch-plan.md) summarizes it for WunderGrubs. The [hosting plan](hosting-plan.md) covers setting up servers.

Sizes are rough, for one developer who knows the codebase:
- **S:** a day or less.
- **M:** a few days.
- **L:** a week or more.

**After the UI** marks work that touches screens being redesigned. Build the server side first if you like, but leave the screens until the new UI has merged.

## Decisions needed first

Each of these blocks the work beside it. Record the answer in the affected specification when it's made (see [AGENTS.md](../../AGENTS.md)).

| Decision | Who decides | Blocks |
|---|---|---|
| Whether farm photos become public data. The approved public fields (2026-10-27, [API §5.1](../api.md#51-farm-browsing)) don't include photos. | Project owner, with WunderGrubs | Section 1 |
| The photo questions in [section 1](#questions-for-wundergrubs): how many, product photos, a logo, captions, and moderation | WunderGrubs | Section 1 |
| Public or private storage for photos ([section 1](#storage-public-or-private)) | Project owner | Section 1 |
| How moderation works: what members can report, what suspending a farm does to its opportunities and badges, and whether edits are checked for banned words | WunderGrubs and project owner | Reporting and moderation |
| The terms of use, and whether accepting them is recorded like consent | WunderGrubs for the text, project owner for recording it | Reporting and moderation; policy links in the app |
| A minimum age for accounts, with legal advice on state age-verification laws | WunderGrubs | Minimum age |
| iPhone only, or iPad too | WunderGrubs | Store build configuration |
| Exchanges: whether a redemption can be undone, when the member changes their mind or the farm can't supply it, and by whom. Today only administrators correct ledger rows ([API §6.9](../api.md#69-correct-a-token-transaction)). Until it's decided, there's no undo in the app | WunderGrubs and project owner | Undoing a redemption |
| Whether members who agreed to `consent-disclosures-v1` must accept `consent-disclosures-v2`, whose exchange sentence changed for instant redemption (2026-12-08), and whether farms who agreed to v1 or v2 must accept `consent-disclosures-v3`, which says volunteers and members picking up see their address and contact details (2026-12-09; [consent disclosures](../design/consent-disclosures.md)) | Project owner, with WunderGrubs | Consent records |
| Whether to check email addresses at sign-up | WunderGrubs | Email confirmation |
| Opening invitation and reset links on phones: through a hosted web version, or app links into the installed app | Project owner | Invitation and reset links on phones |
| Whether the consent text mentions the map, and how far a farm may move its pin from its address | WunderGrubs | Small map changes |
| Deleting the 63 remote branches already merged into main | The team | Housekeeping |

## 1. Farm and product photos

WunderGrubs asked for a way for farms to upload photos of their farm, and maybe of their products. Nothing stores a photo today. The designed public farm card has a logo spot ([UI spec](../design/ui-spec.md)), which was left out because there was nowhere to keep one ([badges plan](badges-and-discovery-plan.md)).

**Size:** L in all. The server side is about M, and can be built now. The screens are M, after the UI.

### What it changes

- **A public contract.** Community members would see something new about each farm. That needs the project owner's approval, recorded in [API §5.1](../api.md#51-farm-browsing), which now says "Farms have no photo or logo yet".
- **Privacy.** A photo can give away where a farm is, even when the farm hides its exact point (`show_exact_location`). Phone cameras record GPS coordinates inside the file, and the picture itself can show a sign or a road. People may appear in photos too.
- **Storage use.** The free plan has 1 GB of file storage and 5 GB of downloads a month, shared with evidence files. Photos shown in the farm list count against downloads every time someone browses.

### Questions for WunderGrubs

- **How many photos per farm?** Suggested: up to 6, the first being the cover photo shown on the farm's card.
- **Product photos?** Suggested: at most one per product, optional.
- **A logo as well as photos?** It could be stored as one more photo with its own place on the card.
- **Captions?** Every photo needs a short description for screen readers anyway, so it could double as the caption.
- **Moderation.** Either photos appear straight away and an administrator can remove one (suggested for a pilot), or they wait until an administrator approves them, which adds a review queue and about a week of work. Either way, it builds on [reporting and moderation](#2-required-before-a-public-release), which the stores require anyway.
- **Rules for farms,** in the terms or the consent text: only photos they have the right to use, and permission from anyone pictured. Changing the consent text means a new consent version.

### Recommended design

This follows the evidence pipeline ([data model, file storage](../data-model.md#file-storage); [security](../security.md#user-file-cleaning)), with a few differences.

#### Storage: public or private

- **A public bucket** (recommended). Anyone with a photo's address can view it, and nobody else can write to it. The addresses contain random IDs, so they can't be guessed, and they're handed out only by the farm-browsing functions, which return listed farms alone. It's the simplest choice and the fastest: images are cached on the device and by Supabase's CDN. The drawbacks: someone who saved an address could still open it after the farm stops listing, and it doesn't match browsing being for signed-in members only.
- **A private bucket.** A storage policy lets signed-in community members read the photos of approved, listed farms, matching the browsing rules exactly. The app asks for a batch of signed links each time it loads farms, and caches images by their path (`expo-image`'s `cacheKey`), because the signed links change. That's more work, and slower to load.

Either way, a farm never writes to the bucket directly; only the server does.

#### Uploading

1. **On the phone,** the app makes JPEGs with `expo-image-manipulator`, as for evidence. Re-encoding drops the GPS data and other metadata. It makes two sizes, because image transformations on the server need the paid plan:
   - a full image, at most 1600 pixels on its longer side;
   - a thumbnail, at most 480 pixels, for the farm card.
2. **The farm uploads both** to the existing staging bucket with a signed upload link, as for evidence ([API §7.1](../api.md#71-prepare-upload)).
3. **A new Edge Function** (for example `farm-photo-upload`, built like `evidence-upload`) finalizes them. It checks:
   - the caller owns the farm. Farms can add photos during setup, before approval, since browsing shows nothing until a farm is approved and listed;
   - the farm is under its photo limit, locking the farm's row so that two uploads at once can't both take the last place;
   - the files really are JPEGs, by their leading bytes (reuse `file-check.ts`), within the size and pixel limits;
   - the files carry no Exif segment. A JPEG that does was sent by something other than the app, so it's refused rather than trusted.
4. **The function then** copies both files to the photos bucket as `{farm_id}/{photo_id}.jpg` and `{farm_id}/{photo_id}-thumb.jpg`, saves the row, and deletes the staging files.
5. **Removing a photo** deletes its row and its files straight away. The hourly cleanup is the backstop.

Product photos work the same way, saved on the product instead of in the farm's list.

#### Data model

Through a new migration, with the TypeScript database types regenerated.

- **A `farm_photos` table:**
  - `id` and `farm_id`, deleted along with the farm;
  - `position`, where 0 is the cover photo, unique for each farm;
  - `alt_text`: required, not blank, with a length limit;
  - `created_at` and `updated_at`.
- **A nullable `photo_path` on `products`.**
- **Row level security:** a farm reads its own photos, and administrators read all of them. Every change goes through a function or the Edge Function, never a direct write.
- **Functions** to reorder photos, choose the cover, and edit descriptions; and one for an administrator to remove a photo, with a reason that the farm is notified of.
- **Audit:** add the new table to the audit log's triggers, as for `products`.
- **Cleanup:** extend `evidence-cleanup` to delete photo files that no row points to. That covers deleted farms, deleted products, and a removal that failed partway.

#### Public reading

- `list_public_farms` adds each farm's cover thumbnail.
- `get_public_farm` adds the farm's photos with their descriptions, in order, and each product's photo.
- Both stay limited to approved, listed farms. Update the response examples in [API §5.1](../api.md#51-farm-browsing).

#### Screens (after the UI)

- **Farm:** a Photos section wherever farm settings land in the new UI, and in farm setup. It has `Take photo` and `Choose photo`, upload progress, the description, choosing the cover, removing, and how many places are left. It also warns farms that hide their exact location to avoid photos that show where they are.
- **Farm:** an optional photo in the product form.
- **Community member:** the cover thumbnail on farm cards, a gallery on the farm's page, and product photos, each with a placeholder when there's no photo.
- **Administrator:** photos on the farm's details, with `Remove`.

#### Tests

- **pgTAP:**
  - the constraints, and the photo limit with two uploads at once;
  - one farm can't see or change another's photos;
  - members can't read the table directly;
  - browsing returns photos only for approved, listed farms;
  - deleting a farm or product removes its rows;
  - an administrator's removal is audited and notifies the farm.
- **Edge Function tests,** alongside `evidence-upload`'s: wrong file types, oversized images, Exif data, someone else's farm, the limit, and staging deleted on failure.
- **Jest:** the photo service, the resizing helper, and the new screens.
- **On real phones:** the camera and the photo library on iPhone and Android. Download a stored photo and confirm it has no location data.

#### Documents to update

- [Data model](../data-model.md): the table, the product column, and the bucket under File storage.
- [API](../api.md): §5.1's fields and examples, and new sections for the upload and photo functions.
- [Security](../security.md): file storage, cleaning, and moderation.
- [Architecture](../architecture.md), [codebase guide](../codebase-guide.md), [UI spec](../design/ui-spec.md), and [user flows](../design/user-flows.md).
- [Dependencies](../dependencies.md): storage use against the plan's limits.
- [AGENTS.md](../../AGENTS.md)'s summary of what's built.

The seed has no photos, since `seed.sql` can't upload files, so the screens' placeholders are what a fresh database shows.

## 2. Required before a public release

- **Deleting your own account: built in the app on 2026-12-07** ([API §3.2](../api.md#32-delete-your-account)), with what happens to a deleted person's records decided the same day. What's left:
  - **Google's web page (S).** Google also requires a web page where people can ask for deletion without the app. It could be a page of the hosted web version, or a published email address that an administrator acts on.
  - **The consent text (S).** The disclosures still say to contact `[Wundergrow contact email]` to delete an account or data, and that the team must still define which records are kept ([consent disclosures](../design/consent-disclosures.md); `src/constants/consent.ts`). Updating them needs WunderGrubs' approval of the wording and a new consent version.
  - **A farm still in setup (S).** Delete account sits on the farm dashboard, which a farm reaches only after setup, so a farm partway through setup can't delete its account yet.
- **Reporting and moderation (L; the screens after the UI).**
  - Both stores require it for apps where people see what others post ([Apple's App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), 1.2; [Google Play's user-generated content policy](https://support.google.com/googleplay/android-developer/answer/9876937)). Apple asks for filtering, reporting with timely responses, blocking, and published contact details. Google asks for in-app reporting and blocking of both users and content, and terms of use.
  - In Wundergrow, members see farm names, descriptions, products, and opportunities, and will see photos once they're built. Farms see volunteers' names.
  - Today an administrator approves a farm once, and approval is one-way ([API §6.12](../api.md#612-approve-a-farm)), so nobody can take an approved farm's content down.
  - **What to build:**
    - **Reporting:** a `Report` action on a farm's page, with a reason and an optional note. A new reports table, written through a function, allows one open report per member per farm and notifies administrators. Consider letting farms report a volunteer too.
    - **A reports queue for administrators,** under Needs attention, to dismiss a report or act on it.
    - **Suspending a farm:** an administrator hides a farm from browsing and opportunity search, with a reason that the farm is notified of, and lifts it once the farm has fixed the problem. The farm can't relist itself while suspended.
    - **Hiding a farm, for members,** which is what the stores mean by blocking. Browsing leaves out the farms a member has hidden, and a list in their settings undoes it.
    - **Filtering:** administrators already check each farm before it's listed, but edits after approval go live at once. Decide whether to check names and descriptions against a list of banned words. Photos follow the moderation choice in [section 1](#questions-for-wundergrubs).
    - **Terms of use** that ban objectionable content (the next item). Google says a privacy policy doesn't count.
  - **Tests:** pgTAP for the reports table's access rules, the one-open-report limit, and suspended and hidden farms being left out of browsing, opportunity search, and joining.
  - **Documents:** the data model, API §5.1 and §5.3 and the new administrator functions, security, the UI spec, and user flows.
- **The privacy policy, terms of use, and a support contact in the app (S).**
  - Apple wants the privacy policy reachable inside the app, not only on the store page, and contact details published for apps where people post content.
  - Add links on the sign-up screens and in each role's settings or More tab, opening the hosted pages in the browser. Keep the addresses in one place in the code.
  - Decide whether accepting the terms is recorded, like consent (a new consent version), or only linked. WunderGrubs provides the pages.
- **A minimum age (S, or L if state laws apply).**
  - Volunteering means meeting farms in person, so WunderGrubs should set a minimum age for accounts, and the store age ratings should match it.
  - Once one is set, sign-up adds a confirmation, recorded with the consent.
  - If minors can sign up, laws in Texas, Utah (from 2027), and Louisiana (from 2027) may require the stores' age-range checks and parental consent. Texas's status was unclear in December 2026, so get legal advice before building anything for it.
- **Production email (S).** Forgot password was built on 2026-12-07 ([API §3.1](../api.md#31-reset-a-password)), and the demo project emails invitations and resets through a team Gmail account. Production needs a provider sending from WunderGrubs' domain, with both templates from `supabase/templates/` pasted in ([hosting plan](hosting-plan.md), section C).
- **Email confirmation (M), if WunderGrubs wants it.**
  - The app assumes sign-up returns a signed-in session. With confirmation on, there's no session until the link is opened.
  - So it needs a "check your email" screen, resending, and the link.
  - Check how consent and the farm's row are saved before there's a session.
  - Turn it on in the production project only once that's built.
- **Exchanging tokens for products: built on 2026-12-08** ([API §6.8](../api.md#68-exchange-tokens-for-a-product), §6.23, and §6.24; [token exchanges migration](../../supabase/migrations/20261208100000_token_exchanges.sql)). Members redeem a farm's products from its wallet, at once, as the community frames show. Products gained a public ID, a description, a quantity, and Sold out. The farm sees its redemptions on its dashboard and marks each one handed over, and the member's activity says "Waiting for pickup" or "Collected". The decisions behind it (2026-12-08): redeeming is instant; members see only "Sold out", never how many are left; a member can redeem at an approved farm while it's unlisted; and the consent text says what the farm sees (`consent-disclosures-v2`). What's left:
  - **Undoing a redemption** waits on its decision ([Decisions needed first](#decisions-needed-first)). Until then, only an administrator's correction can give tokens back, and that isn't built either ([API §6.9](../api.md#69-correct-a-token-transaction)).
  - **Notifications (S).** Neither side is told about a redemption: the farm sees it when it opens its dashboard, and the member when the activity says "Collected".
  - **A frame for the farm's Redemptions list and the pickup line** (`TODO(design)`): no Figma frame shows either, so they're built from the dashboard's and wallet's own pieces.
  - **A by-hand check** of the whole path on a seeded database: Morgan has a Herb Bundle waiting at Fern Valley.
  - **Editing a product's quantity while members redeem it:** the form saves the number the farm typed, so a redemption made while the form was open is counted again. Fine for small farms; a later change could send only the difference.
- **Invitation and reset links on phones (S to M).** Both open the web version of the app at `localhost:8081` today, so they only work on the computer running it. Hosting the web version (`npx expo export -p web` on a free static host) and making it the Site URL makes the links work anywhere. App links that open the installed app are more work.
- **The web map's tile provider (S).** The web map uses OpenStreetMap's own tile server, which isn't for public traffic.
- **Store build configuration (M).**
  - In `app.json`: the name, bundle ID and package, icon, splash screen, and permission messages for the photo library, camera, and location.
  - The Android Google Maps key, through the `react-native-maps` plugin.
  - An `eas.json` with build profiles that point at the production project.
  - `ios.infoPlist.ITSAppUsesNonExemptEncryption` set to `false`, since the app only uses HTTPS. That answers Apple's export question for every build.
  - Whether to support iPad (`ios.supportsTablet`, off now). If it's on, Apple reviews the app on an iPad and wants iPad screenshots.
  - **On the first builds, check:**
    - Apple's email after the upload for missing privacy manifest entries (ITMS-91053), and add any under `ios.privacyManifests` ([Expo's guide](https://docs.expo.dev/guides/apple-privacy/));
    - that the Android build targets API 36, which Google has required since August 31, 2026;
    - that native libraries such as `react-native-maps` support 16 KB memory pages, which Google requires for updates from February 1, 2027. The Play Console's bundle explorer shows it;
    - that the built Android manifest has no `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, or background location permission, which Google restricts.
- **Accounts for the stores' reviewers (S).**
  - Both stores need working sign-ins on the production server: at least a community member, and an approved, listed farm with products and an opportunity.
  - The review notes explain that reviewer and administrator accounts are invitation-only, and why browsing needs an account. If Apple objects to that, signed-out browsing, deferred in [API §5.1](../api.md#51-farm-browsing), is the fix.
  - Unlist the test farm between reviews, so real members don't find it.
- **Screens still on the earlier design (after the UI).**

## 3. Recommended

- **Crash and error reporting,** for example Sentry (S to M).
- **Push notifications** for volunteering changes (M to L). Today's notifications are in-app only.
- **Searching and paging farms on the server (M).** `list_public_farms` already pages, but the Farms tab loads every page and searches on the device (project owner, 2026-11-16). That's fine for dozens of farms, not hundreds.
- **GitHub (S):**
  - protect the main branch;
  - update `actions/checkout` and `actions/setup-node` in [the CI workflow](../../.github/workflows/ci.yml) to v5, since GitHub has warned that Node.js 20 actions will stop running.
- **An accessibility review** with real users.

## 4. Smaller follow-ups, parked until the new UI merges

Checked against main on 2026-12-07.

- **Tokens credited on the administrator's home (S).** The tile has no real number yet: the hook passes `null` ([use-role-home-data.ts](../../src/hooks/use-role-home-data.ts)). It needs an administrator-only total function and a service call.
- **Reviews in progress, with Release, for administrators (S).** `release_review` already lets an administrator free a stuck review. Only the screen under the administrator's More tab is missing ([admin-more.tsx](../../src/app/(app)/(admin)/admin-more.tsx)).
- **A Refresh button on the audit log (S).** Noted 2026-12-08: an administrator watching the log can't see new events. It loads when it opens and when a filter changes, and at no other time ([use-audit-log.ts](../../src/hooks/use-audit-log.ts)). The hook's `retry` already reloads the first page with the current filters and moves the date range up to now. What's missing is a button in the header, and keeping the current rows on screen while the new page loads, since `retry` blanks them. No frame shows one (`TODO(design)`).
  - No screen in the app refreshes while it's open: there are no live updates, no polling, and no pull-to-refresh. The other screens load each time they're opened. That's enough unless someone stays on one while other people change it. These are the screens where that happens most, roughly most useful first (suggested 2026-12-08, not decided):
    - the reviewer's queue on Home: new submissions arrive, and ones another reviewer has started drop out of it;
    - Farm approvals: new farms waiting for approval;
    - a farm's volunteer list for an opportunity ([opportunity-volunteers.tsx](../../src/components/opportunity-volunteers.tsx)): members sign up and withdraw;
    - Notifications: new ones arrive while the list is open;
    - the administrator's home: its figures and recent activity;
    - the member's Wallet, while they wait for a farm to confirm their volunteering;
    - the farm's Evidence tab, while it waits for a review decision;
    - Users: invitations being accepted, and new members.
  - Use one shared control, so every screen's looks and works the same. Make it a button, not only pull-to-refresh: the demo runs as a web app, where pulling down does nothing. Phones could have pull-to-refresh as well.
  - A cheap addition: reload when the app comes back to the foreground, as [use-farm-approval-refresh.ts](../../src/hooks/use-farm-approval-refresh.ts) already does for a farm waiting for approval.
  - Tests: refreshing loads again with the same filters, keeps the rows while it loads, and shows an error without losing them.
- **Two Farms tab filters (S):**
  - farms wanting volunteers, using the `volunteers_needed` value browsing already returns;
  - badge type, by its ID.
- **A farm's description on its page (S).** The **Products** section was built on 2026-12-08, between Badges earned and Volunteer opportunities: a card per product with its name, its description, "N tokens", and "Sold out", like the wallet's Redeem cards without the button, and "No products listed yet." when there are none. It leaves out the category, as the Redeem cards do. What's left is the farm's description under its name: `get_public_farm` already returns it ([API §5.1](../api.md#51-farm-browsing)), and [use-farm-detail.ts](../../src/hooks/use-farm-detail.ts) drops it. No frame shows either (`TODO(design)`). Tests: the hook keeps the description; the page shows it.
- **Hide "Edit opportunity" once an opportunity has ended (S).** It's hidden only for cancelled ones now ([manage-opportunity.tsx](../../src/app/(app)/(farm)/manage-opportunity.tsx)).
- **The farm map's remaining checks by hand** ([farm map plan](farm-map-plan.md), step 7):
  - on phones: the pin, "Farms near me", and the location prompt;
  - on the web: an address that geocoding can't match, changing an address, and the network panel.

  These could become one scripted pass on a throwaway seeded database.
- **Tests, once the new UI lands:**
  - drop the sample-preview tests along with the samples;
  - rewrite screen tests alongside the new screens;
  - check no behaviour has lost its test.

  Service and pgTAP tests stay as they are.
- **Housekeeping (S):**
  - delete the merged remote branches, once the team agrees;
  - decide whether the seed's header should say "never production" rather than "local only", now that the demo project uses it.
