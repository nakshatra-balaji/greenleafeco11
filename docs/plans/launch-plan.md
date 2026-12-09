# Launch Plan: Getting the App to Real Users

**Status:** Written 2026-12-07, to send to WunderGrubs when the codebase is handed over. Check it against the code before sending, since the visual redesign and other work may have moved on.

This plan is for WunderGrubs and whoever continues the work after the student team hands the codebase over. It lists what's done, what only WunderGrubs can provide, the accounts to set up, the work still to build, and the steps to a public release.

## Where things stand at handoff

- **Built:**
  - sign-up for community members and farms, with recorded consent, password reset by email, and deleting your own account;
  - farm setup, with the farm's map pin, and administrator approval;
  - evidence submission and review, leading to badges, and anyone can verify a badge;
  - volunteer opportunities, with tokens credited when the farm confirms a volunteer;
  - farm browsing with search, filters, a map, and "Farms near me";
  - administrator tools: users, invitations, criteria, badge types, and an audit log;
  - in-app notifications.
- **Tested** with a large automated test suite (about 1,100 app tests and 1,250 database checks), run on every change, and by hand in a web browser.
- **The app is one codebase for iPhone, Android, and the web** (React Native with Expo; Supabase for the database, sign-in, files, and server functions). The documents in `docs/` describe it: `architecture.md`, `data-model.md`, `api.md`, `security.md`, `dependencies.md`, `dev-env-setup.md`, and `codebase-guide.md`.
- **Not yet done:**
  - It's been checked in a web browser, but not yet on real phones.
  - There's no production server yet, only a demo one with sample data.
  - It isn't in the App Store or Google Play.
  - A few features stores require are missing (below).

## 1. Accounts WunderGrubs should own

Apps and servers belong to whoever holds the account. An app published under someone's developer account shows their name, and moving it later is slow. So these should be WunderGrubs' own, with the developers added as members:

| Account | What it's for | Cost (check current prices) | Notes |
|---|---|---|---|
| Apple Developer Program | Publishing on iPhone, including test copies (TestFlight) | $99 a year | Enrolling as an organization needs a D-U-N-S number, which can take a week or more to get. |
| Google Play Console | Publishing on Android | $25 once | Also needs a D-U-N-S number as an organization. A *personal* account must first run a closed test with at least 12 testers for 14 days in a row. |
| Expo | Building the installable apps, and sending updates | Free to start | The free plan's monthly allowance of builds is enough for a pilot. |
| Supabase | The production database, sign-in, file storage, and server functions | About $25 a month recommended | Free projects pause after a week without activity; the paid plan doesn't pause and adds daily backups. |
| Email provider (for example Resend, Postmark, or Amazon SES) | Invitation emails, and password reset and email confirmation once built | Free tiers cover a pilot | Sends from WunderGrubs' own domain. |
| A domain name and web hosting | The web version of the app, invitation links, and the privacy policy page | About $10 to $20 a year for the domain; static hosting has free tiers | |
| Google Cloud | A Google Maps key for the Android app's map | Map views in the app are free, but Google requires a billing account | Restricted to the app's ID so nobody else can use it. |
| A map tile provider (for example MapTiler or Stadia Maps) | The map in the web version | Free tiers cover a pilot | The web map currently borrows OpenStreetMap's own server, which allows only light use, not public traffic. |
| GitHub | The code, and its automatic checks | Free | The repository currently belongs to a student; transfer it to a WunderGrubs organization. |

## 2. Decisions and content only WunderGrubs can provide

- **The app's icon and look.** The name is decided: Wundergrow (2026-12-08). It was called Green Leaf during development, and a few internal names still say so, such as the test accounts' `@greenleaf.test` emails and the GitHub repository's name.
- **The app's permanent ID**, such as `org.wundergrubs.wundergrow`. It can't change once the app is in a store.
- **The real badge criteria and their rubrics.** The current ones are placeholders and exist only in the sample data.
- **The consent text members and farms agree to,** which is still a draft: it needs a contact address, the rules for withdrawing consent and how long data is kept, and final wording for community members. Changing it means a new consent version.
- **A privacy policy** at a public web address (both stores require one, and Apple wants it linked inside the app), terms of use that ban objectionable content (Google requires them for apps where people post content), and a support contact.
- **Moderation:** what members can report, and what happens to a farm an administrator hides.
- **A minimum age for accounts,** since volunteering means meeting farms in person. If minors can join, get legal advice on state age-verification laws.
- **iPhone only, or iPad too.** Supporting iPad means Apple reviews the app on one and wants iPad screenshots.
- **Wording** for invitation and other emails, and the address they come from.
- **Two map questions:** whether the consent text should mention the map, and how far a farm may move its pin from its address.
- **Photos:**
  - how many photos each farm may add;
  - whether products get photos;
  - whether farms have a logo as well;
  - whether photos appear straight away, with administrators able to remove them, or wait for an administrator's approval;
  - the rules farms agree to, such as having permission from anyone pictured.
- **Store listing:** description, screenshots, category, age rating, and answers to the stores' privacy questions. The developers can draft these from what the app collects: names and email addresses, farms' addresses and map points, evidence photos and files, and volunteer history. A member's own location for "Farms near me" stays on their phone and is never sent.

## 3. Work still to build

This is a summary. The [remaining work plan](remaining-work-plan.md) has the details for developers, with rough sizes and the decisions each item needs.

**Requested by WunderGrubs:**
- **Photos of farms, and perhaps of products.** Farms would add photos that community members see when browsing. Phones record the location inside photos, so the app would remove it before uploading, and the server would refuse any photo that still carries it. It needs the decisions under "Photos" in section 2.

**Required before a public release:**
- **A web page for asking to delete an account.** Deleting your own account inside the app is built, which Apple and Google both require. Google also requires a web page where people can ask without the app. The consent text's contact address (section 2) would serve it.
- **Reporting and removing what farms post.** Both stores require a way to report and block content in apps where people see what others post. Today, once a farm is approved, nobody can hide it.
- **Links to the privacy policy, terms of use, and a support contact inside the app.**
- **A minimum age at sign-up,** if WunderGrubs sets one.
- **Test accounts for the stores' reviewers** on the production server.
- **The production email provider.** Invitations and "Forgot password" are built, and the demo sends them from a Gmail account. Real users need emails from WunderGrubs' own domain (section 1).
- **Email confirmation at sign-up,** if WunderGrubs wants addresses checked, which is recommended. The app currently assumes signing up signs you straight in, so this needs a "check your email" step first.
- **Exchanging tokens for products.** Farms credit tokens for volunteering, but there's no way to spend them yet.
- **Invitation and password reset links on phones.** They open the web version of the app, so either host the web version, which is simplest, or make the links open the installed app.
- **The web map's tile provider** (section 1), if the web version is public.
- **App configuration for store builds:** the name, ID, icon, permission messages, the Android Google Maps key, and build settings that point at the production server.
- **Any screens still on the earlier design,** as the visual redesign finishes.

**Recommended:** crash and error reporting, push notifications, searching farms on the server once there are more than a few dozen, protecting the code's main branch on GitHub and updating its automatic checks, and an accessibility review with real users.

## 4. Testing before launch

- **Real phones, iPhone and Android:** walk through sign-up, farm setup with the map pin, evidence with photos and the camera, review through to a badge, volunteering through to tokens, the map with "Farms near me" and the location prompt, and notifications.
- **Test copies:** TestFlight on iPhone, and Google Play's closed testing on Android.
- **A small pilot** with a few real farms and members on the production server, before the public release.

## 5. Steps to release

1. Set up the accounts (section 1), owned by WunderGrubs.
2. Set up the production server: the database and its migrations, server functions, sign-in settings, the email provider, the first administrator, and the real criteria. The [hosting plan](hosting-plan.md), section C, has the technical checklist.
3. Host the web version and the privacy policy.
4. Build the required features and configure the app (section 3).
5. Make test builds with Expo's build service, test on phones, and fix what turns up (section 4).
6. Write the store listings and answer the privacy questions, then submit to Apple and Google for review.
7. Release, and watch for problems.

## 6. Running it afterwards

- **Screen and logic fixes** can reach installed apps through Expo's update service without a store review. Anything that adds native code needs a new build and a store review.
- **Database changes** go through migration files, applied to production with Supabase's command-line tool, never by editing tables directly.
- **Expo releases new SDK versions several times a year.** The Expo Go testing app supports only the newest one, so plan an upgrade about once a year, or test with your own development build instead.
- **Renewals:** Apple's membership each year, and the domain.
