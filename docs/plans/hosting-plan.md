# Hosting Plan: Demo and Production Databases

**Status:** Written 2026-12-07 as Russ's own checklist. The demo project was set up and working with the app on 2026-12-07, and emails invitations and password resets through Gmail; both were tried on 2026-12-07. Bringing the team up to date (B) is next, and production (C) waits until it's needed. What's still needed before real people can use the app is in the [launch plan](launch-plan.md).

Two separate Supabase projects, each with its own database, accounts, files, and keys:

| Project | Holds | Used for |
|---|---|---|
| `green-leaf-demo` | Every migration plus `supabase/seed.sql` | Demos and team testing, with the seed accounts ([dev-env-setup.md](../dev-env-setup.md#test-accounts)) |
| `wundergrow-prod` | Every migration, **no seed** | Real users, later. Ideally created in, or moved to, WunderGrubs' own Supabase organization ([launch plan](launch-plan.md)) |

The free plan allows two active projects across every organization you own or administer; paused projects don't count. Check you have no other active free projects first.

**Rules for both:**
- Run every command from an up-to-date `main` with a clean working tree.
- Before every push, check which project is linked: `npx supabase projects list` marks it in the LINKED column. The seed must never reach production.
- Schema changes only through migrations from `main`, pushed to the demo first, then production. Never change tables in the dashboard, and never edit a migration that's been pushed.
- You run the steps that need the database password or the secret key yourself. Don't paste either into chat, the app, or the repository.
- The seed's header says it's for local databases only, because every seed account's password is `password123`. The demo project is a deliberate exception, since its data is all fake. Decide whether to reword that header to "never on production".

## A. The demo project

Do this the evening before a demo, and keep your local stack as the fallback: switching back is just your `.env.local`.

- [ ] **Sign in to the CLI** once: `npx supabase login` (opens the browser).
- [ ] **Create the project** in the Supabase dashboard, in the team organization: name `green-leaf-demo`, region East US (North Virginia), and a generated database password saved in a password manager.
- [ ] **Link it:** `npx supabase link --project-ref <demo-ref>`. The ref is the part of the dashboard's address after `/project/`. It asks for the database password. Then check with `npx supabase projects list`.
- [ ] **Push the migrations and the seed:** `npx supabase db push --include-seed`. It lists 53 migrations to apply, then runs the seed. This is the first push to a hosted database, so watch for two possible failures: the sign-up trigger on `auth.users` (Supabase restricted some changes to its `auth` schema in April 2025, though its own docs still use this kind of trigger) and the seed inserting accounts into `auth.users`. If either fails, keep the error text and use the local stack for the demo.
- [ ] **Deploy the Edge Functions:** `npx supabase functions deploy`, which deploys all five: `invite-user`, `evidence-upload`, `evidence-cleanup`, `geocode-farm`, and `delete-account`.
- [ ] **Set the invitation link's address:** `npx supabase secrets set ACCEPT_INVITATION_URL=http://localhost:8081/accept-invite`.
- [ ] **Auth settings** in the dashboard, under Authentication:
  - Sign In / Providers → Email: turn **Confirm email** off. The app doesn't handle confirmation yet ([launch plan](launch-plan.md)), and the built-in email server only reaches team members, about two emails an hour.
  - URL Configuration: Site URL `http://localhost:8081`; Redirect URLs `http://localhost:8081/accept-invite` and `http://127.0.0.1:8081/accept-invite`.
- [x] **Email through a team Gmail account** (done 2026-12-07; [dependencies.md](../dependencies.md), interim workarounds). Without it, Supabase's built-in server emails only the organization's members, so invitations would have to be links.
  - In the Gmail account: turn on **2-Step Verification**, then create an **App Password** named "Supabase" (myaccount.google.com/apppasswords, signed in to that account only). Gmail refuses its normal password from Supabase.
  - Authentication → Emails → **SMTP Settings**: custom SMTP on; host `smtp.gmail.com`, port `465`; username and sender email the Gmail address; sender name Wundergrow; the App Password without spaces. A `535` error in Authentication → Logs means Gmail refused the username or App Password.
  - Sign In / Providers → Email: **Email OTP Expiration** `86400`, so email links last 24 hours like invitations.
- [x] **Invitation email wording:** Authentication → Emails → Templates → **Invite user**: subject `You're invited to Wundergrow`, and the body from [`supabase/templates/invite.html`](../../supabase/templates/invite.html).
- [x] **Password reset email** (done and tried 2026-12-07): Templates → **Reset password**: subject `Reset your Wundergrow password`, and the body from [`supabase/templates/recovery.html`](../../supabase/templates/recovery.html). **Required, not just wording:** Supabase's default reset link doesn't open the app's reset screen ([api.md §3.1](../api.md#31-reset-a-password)). The link uses the Site URL, `http://localhost:8081`, so like invitations it works only on the computer running the web app.
- [ ] **After the rename to Wundergrow (2026-12-08):** the demo's dashboard still has the old name, which the repository can't change. Set the SMTP sender name to Wundergrow, change both subjects to the ones above, and paste both templates again from `supabase/templates/`.
- Invite links still work, for an address you'd rather not email: as the admin, **Invite user** on Home (or **+ Invite user** on Users), then **CREATE INVITE LINK**. Open the link in a private window on the computer running the web app on port 8081; it works once, so don't open it anywhere else first.
- [ ] **Optional, the hourly jobs** (evidence cleanup and geocoding; the demo doesn't need them). In the SQL editor, add the two Vault secrets ([dependencies.md](../dependencies.md)):
  ```sql
  select vault.create_secret('https://<demo-ref>.supabase.co', 'project_url');
  select vault.create_secret('<service_role key>', 'service_role_key');
  ```
  The key is the **legacy** `service_role` key (Project Settings → API Keys → Legacy API Keys). The functions check calls with Supabase's standard sign-in check and compare them with that key, so a new-style `sb_secret_…` key won't work. If the project offers no legacy keys, the jobs need a code change first.
- [ ] **Point your app at it:** in `.env.local`, set `EXPO_PUBLIC_SUPABASE_URL=https://<demo-ref>.supabase.co` and `EXPO_PUBLIC_SUPABASE_KEY` to the **publishable** key (Project Settings → API Keys). Comment out the local lines, then `npx expo start --clear`.
- [ ] **Smoke test** (about 15 minutes), avoiding anything the demo needs untouched:
  - As `member@greenleaf.test`: the Farms tab lists 12 farms with pins; State → Georgia zooms to the cluster; Near me works with the browser's location set to Atlanta; a farm's page opens.
  - Sign up a brand-new member. That checks the sign-up trigger and that Confirm email is off.
  - As `farm@greenleaf.test`: upload a photo to the cover-cropping draft, then remove it (checks `evidence-upload` and Storage).
  - As `reviewer@greenleaf.test`: the queue shows Fern Valley's waiting soil test. Don't decide it if the demo will.
  - As `admin@greenleaf.test`: Create invite link gives a link, and sending an invitation by email to an address you can read delivers it.
  - Signed out, `Forgot password?` with an address you can read: the email arrives, its link opens Choose a new password, and saving signs you in. Use an account you made yourself, not a seed account others rely on.
  - Spots that are safe to use up: Peachtree Commons' transplant evening (10 spots). Leave Fern Valley's workday (one spot left) and Red Clay's full dig as they are.
- [ ] **Share with the team:** section B.
- [x] **Record it** in [dependencies.md](../dependencies.md) (done 2026-12-07).

**Keeping the demo usable:**
- Everyone shares the data: one person's sign-up uses up a spot for everybody, and an approval is an approval for all. Agree who does what in a demo.
- The seed's dates count from when it ran, so a week later its "upcoming" opportunities have passed. To start fresh: `npx supabase db reset --linked`, which should wipe the database and apply the migrations and seed again. It hasn't been tried against a hosted project, so try it well before a demo, never just before. Fallback: delete the project and repeat this section, about 15 minutes.
- Free projects pause after a week without activity. Restore it from the dashboard before a demo; it takes a few minutes.
- When a merged pull request adds a migration: `npx supabase db push` (no `--include-seed`) from `main`. Otherwise the app reads columns that aren't there.
- When it adds or changes an Edge Function: `npx supabase functions deploy <name>` from `main`. Account deletion needs both: its migration, then `npx supabase functions deploy delete-account`. Until then, Delete account in the app says the account couldn't be deleted right now.

## B. Bringing the team up to date

An email for the team once the demo project works (written 2026-12-07).

- [ ] **First, check every teammate is in the Supabase organization,** so they can open the demo project: Organization settings → Team. Invite anyone missing as a **Developer**. Read-only is safer but needs the paid Team plan. Don't make anyone an Owner or Administrator.
- [ ] **Send the email below.** Teammates copy the project URL and publishable key from the dashboard themselves (step 3). Never send the secret key or the database password.

```text
Subject: Catching up: the hosted demo database and the farm map

Hi all,

The farm map is merged into main, and we now have a hosted demo database
with the seed data, so nobody needs their own local database just to run
the app. Catching up takes about 10 minutes:

1. Get the latest code:
     git switch main
     git pull

2. Install the new packages (the map and location libraries:
   react-native-maps, leaflet, and expo-location):
     npm install

3. Get the hosted database's address and key from Supabase:
   a. Sign in at https://supabase.com/dashboard with the Supabase account
      you made for this project. If you don't have one yet, sign up there
      and send me the email address you used, so I can add you.
   b. Open our team's organization, then the green-leaf-demo project. If
      you can't see it, tell me and I'll add you.
   c. Click Connect at the top of the project page, and copy the Project
      URL and the publishable key (it starts with sb_publishable_).
      Connect labels them with Next.js names, such as
      NEXT_PUBLIC_SUPABASE_URL. Ignore the names and copy only the values
      after the = sign; step 4 uses our own names.
      If Connect doesn't show them: the URL is
      https://<project ref>.supabase.co, where the project ref is the part
      of your browser's address after /project/, and the publishable key
      is under Project Settings > API Keys.
   Only ever copy the publishable key, never the secret key. Please don't
   change anything in the dashboard: tables, settings, or users.

4. Point your app at the hosted database. In your .env.local, comment out
   your current two lines and add the two values from step 3:
     EXPO_PUBLIC_SUPABASE_URL=<the Project URL>
     EXPO_PUBLIC_SUPABASE_KEY=<the publishable key>
   Then restart Expo:
     npx expo start --clear

5. Sign in with any of the seed accounts listed at the end of this email.
   More about what each one has is in docs/dev-env-setup.md, under
   "Test accounts".

WHAT'S NEW TO LOOK AT
- The Farms tab, as the member: a real map with every farm's pin, the
  State filter (Georgia zooms to the new farms), and Near me, which sorts
  farms by distance. On web, set your browser's location in its developer
  tools, under More tools > Sensors.
- Farm setup's Location step now shows "Is this your farm?" with a pin,
  and Farm settings has a Map location card.
- The map hasn't been tried on a phone yet. If you use Expo Go, please try
  the Farms tab's map and tell me what you see.

THE SHARED DATABASE
- We all share one database, so anything you do (joining an opportunity,
  approving a farm, submitting evidence) changes it for everyone,
  including in demos. Please leave Fern Valley's weekend workday (one spot
  left) and Red Clay's sweet potato dig alone. Peachtree Commons'
  transplant evening has spare spots for testing.
- Please don't run supabase link, db push, or db reset against the hosted
  project. I'll apply new migrations after they merge; if your pull
  request adds one, let me know.
- Invitations are now emailed for real (from our Gmail account). Open the
  link on the same computer that's running the web app on port 8081, since
  it redirects to localhost. Each link works only once. CREATE INVITE LINK
  still works if you'd rather not send an email.
- Forgot password works the same way once the password-reset branch merges:
  the emailed link only opens on the computer running the web app.
- Delete account, once the delete-account branch merges, really deletes
  the account for everyone. Please don't delete the seed accounts; sign up
  a new member or farm to try it.
- Phones: Expo Go still loads the app from your laptop, so your phone needs
  the same Wi-Fi, or run npx expo start --tunnel. The database no longer
  needs your IP address.

IF YOU'RE RESTYLING THE FARMS TAB
- The map and Near me live in src/components/farm-discovery-view.tsx.
  Please keep FarmDiscoveryMap and the nearMe prop when you restyle it, or
  the map will quietly disappear. The farm's own pin is
  farm-location-picker.tsx, on the Location step and in Farm settings.

YOUR LOCAL DATABASE (only if you're changing the database)
- Switch .env.local back to your local lines, start Supabase with
  npx supabase start, and apply the two map migrations with
  npx supabase migration up --local.
- To get the Georgia farms locally, run npx supabase db reset. That wipes
  your local accounts and data.
- npm run verify still needs the local database for its database tests.

SEED ACCOUNTS
Every account's password is password123.

Admin and reviewer
- admin@greenleaf.test / password123: Ada Admin, administrator
- reviewer@greenleaf.test / password123: Riley Reviewer, reviewer

Community members
- member@greenleaf.test / password123: Morgan Member
- volunteer@greenleaf.test / password123: Vic Volunteer

Farms
- farm@greenleaf.test / password123: Fern Farmer, Fern Valley Farm
  (Salinas, California)
- orchard@greenleaf.test / password123: Olive Orchard, Willow Creek
  Orchard (Hood River, Oregon)
- pendingfarm@greenleaf.test / password123: Parker Pending, Juniper Ridge
  Farm (Flagstaff, Arizona), waiting for an admin's approval
- setupfarm@greenleaf.test / password123: Sage Setup, Sage Hollow Farm,
  partway through setup
- newfarm@greenleaf.test / password123: Noah Newfarm, a farm account
  that hasn't started setup

Farms around Atlanta and north Georgia
- peachtree@greenleaf.test / password123: Petra Peach, Peachtree Commons
  Urban Farm (Decatur)
- riverbend@greenleaf.test / password123: Cass Creek, River Bend Farm
  (Roswell)
- sweetgum@greenleaf.test / password123: Sam Sweetgum, Sweetgum Hill Farm
  (Marietta)
- linecreek@greenleaf.test / password123: Lena Line, Line Creek Pastures
  (Palmetto)
- redclay@greenleaf.test / password123: Reggie Roots, Red Clay Roots Farm
  (Lawrenceville)
- etowah@greenleaf.test / password123: Dale Dairy, Etowah Creek Dairy
  (Cartersville)
- oconee@greenleaf.test / password123: Gus Grain, Oconee Heritage Grains
  (Watkinsville)
- goldhollow@greenleaf.test / password123: Holly Hive, Gold Hollow Honey
  and Herbs (Dahlonega)
- cartecay@greenleaf.test / password123: Callie Cider, Cartecay Valley
  Orchard (Ellijay)
- tallulah@greenleaf.test / password123: Talia Ridge, Tallulah Ridge Farm
  (Clayton)

Thanks,
Russ
```

## C. The production project (later)

Production should end up belonging to WunderGrubs ([launch plan](launch-plan.md), section 1). Either create it in their Supabase organization once it exists, or create it in the team's and transfer it; Supabase can move projects between organizations.

- [ ] **Create** `wundergrow-prod`, same region, with its own generated database password.
- [ ] **Link it:** `npx supabase link --project-ref <prod-ref>`, then check `npx supabase projects list`.
- [ ] **Push the migrations only:** `npx supabase db push`. **Never `--include-seed`.**
- [ ] **Create the first administrator straight away.** Point an app at production; with no administrator yet, it opens on first-run setup. Use WunderGrubs' real admin email. Until this is done, anyone with the URL and publishable key could make themselves the administrator ([security.md](../security.md)).
- [ ] **Deploy the Edge Functions:** `npx supabase functions deploy`.
- [ ] **Vault secrets**, as in section A. Production needs them: the hourly cleanup removes abandoned uploads and deleted farms' files.
- [ ] **Invitation address:** `ACCEPT_INVITATION_URL` set to the hosted web app's `/accept-invite`, plus that address in Auth's redirect URLs and as the Site URL. Until a web app is hosted ([launch plan](launch-plan.md), section 3), invitations can only be accepted on a computer running the app at `localhost:8081`.
- [ ] **Auth settings:** Confirm email stays off until the app handles confirmation ([launch plan](launch-plan.md), section 3). Email OTP Expiration `86400`.
- [ ] **Email:** an email provider sending from WunderGrubs' domain (SMTP settings, as in section A), before real invitations or resets go out. Paste both templates from `supabase/templates/`, with the client's wording; the reset template's link format must stay as it is.
- [ ] **Criteria:** production has none. The six badge types come from the migrations, and an administrator adds the real criteria in the app once WunderGrubs supplies them.
- [ ] **Link back to the demo:** `npx supabase link --project-ref <demo-ref>`, so day-to-day pushes don't go to production by accident.
- [ ] **Before real users:** the paid plan (about $25 a month; check current pricing), so the project never pauses and gets daily backups.
