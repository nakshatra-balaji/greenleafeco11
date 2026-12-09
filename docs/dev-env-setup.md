# Development Environment Setup
This guide takes you from a fresh machine to running Wundergrow locally, with your own local copy of the database.

---

## 1. Accounts

You need Expo and Supabase accounts for those to work. Let me (Russ) know when you create them and I'll add you to the organizations for both. 

---

## 2. Install prereqs

### macOS

1. Install Apple's command line tools:
   ```
   xcode-select --install
   ```
2. Make sure your shell profile exists
   ```
   touch ~/.zshrc
   ```
3. Install nvm, the Node version manager:
   ```
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
   ```
4. Close and reopen Terminal, then check that nvm is available:
   ```
   nvm --version
   ```
5. Install Node.js and make it the default:
   ```
   nvm install 24.21.0
   nvm alias default 24.21.0
   ```
6. Install Docker Desktop: download the version matching your chip from https://www.docker.com/products/docker-desktop/, open the `.dmg`
7. Open Docker Desktop, make sure the engine is running

### Windows

1. Uninstall any existing Node.js from Settings → Apps.
2. Install nvm-windows: download and run `nvm-setup.exe` from the latest release at https://github.com/coreybutler/nvm-windows/releases
3. Open a new terminal as Administrator, then run these:
   ```
   nvm install 24.21.0
   nvm use 24.21.0
   ```
4. Install WSL 2 if you haven't already & reboot:
   ```
   wsl --install
   ```
5. Install Docker Desktop from https://www.docker.com/products/docker-desktop/, k

### Check everything before you move on

These should all print success messages:

```
node -v          
npm -v
docker run hello-world
```

---

## 3. Project config

cd into the project directory, and do the following:

Switch to the project's Node version:
- macOS: `nvm use` (reads `.nvmrc`)
- Windows: `nvm use 24.21.0` (nvm-windows doesn't read `.nvmrc`)

Both platforms: install the project's dependencies:
```
npm install
```

This installs everything the project needs, including the Supabase CLI, at the exact versions the team uses. There's nothing else to install globally.

---

## 4. Start your local database

With Docker Desktop running:

```
npx supabase start
```

This takes a while to download the database images. 
When it finishes, it prints your local URLs and keys. To see them again later:
```
npx supabase status
```

Supabase Studio, a dashboard for browsing your local database, is at http://127.0.0.1:54323

---

## 5. Connect the app to your database


1. Find your computer's local network IP
   - macOS: `ipconfig getifaddr en0`
   - Windows: run `ipconfig` and use the IPv4 Address under your Wi-Fi adapter

2. Copy the example environment file:
   - macOS: `cp .env.example .env.local`
   - Windows: `Copy-Item .env.example .env.local`

3. Fill in `.env.local`:
   ```
   EXPO_PUBLIC_SUPABASE_URL=http://<your IP address>:54321
   EXPO_PUBLIC_SUPABASE_KEY=<the Publishable key from npx supabase status>
   ```
   Use your IP address, not `127.0.0.1`: the app runs on your phone, where `127.0.0.1` means the phone itself.

   The web map's tiles are optional settings, explained in `.env.example`. Leave them out to use OpenStreetMap's own tiles, which are fine for development.

`.env.local` is ignored by Git. Never commit it, and never put a secret key in it. If your IP changes (for example, on a different network), update it and restart with `npx expo start --clear`.

---

## 6. Run the app

```
npx expo start
```

- **Phone:** scan the QR code with the Camera app (iPhone) or Expo Go (Android). Your phone and computer must be on the same Wi-Fi network.
- **Browser:** press `w` to open the app in your web browser.

You should see the Wundergrow placeholder home screen.

Don't press `i` or `a`: those open an iOS simulator or Android emulator, which need Xcode or Android Studio. Expo Go on a real phone needs neither.

---

## 7. Verify your setup

With Supabase running:
```
npm run verify
```
This runs the type checker, the linter, the app tests, and the database tests. If all four pass, you're fully set up.

---

## Daily workflow

Starting work:
1. Open Docker Desktop and wait until the engine is running.
2. `npx supabase start`
3. `npx expo start`

After pulling changes:
- If `package.json` changed: `npm install`
- If anything in `supabase/migrations` or `supabase/seed.sql` changed: `npx supabase db reset`
- If `supabase/config.toml` or `supabase/templates/` changed: `npx supabase stop`, then `npx supabase start`. Settings only apply on start.

`db reset` deletes your local data and rebuilds the database from the migrations and seed file. That's normally what you want: everyone ends up with the same test data.

Finishing work:
```
npx supabase stop
```

---

## Test accounts

`db reset` loads these accounts from `supabase/seed.sql`. They're for your local database only. Every password is **`password123`**.

| Email | Role | Notes |
|---|---|---|
| `admin@greenleaf.test` | Admin | Can send invitations |
| `reviewer@greenleaf.test` | Reviewer | Joined through an accepted invitation; made the seeded review decisions |
| `member@greenleaf.test` | Community member | "Morgan Member": signed up for Fern Valley's upcoming workday, and completed last week's planting, with 10 tokens (below); also signed up for Peachtree Commons' harvest crew and Red Clay Roots' sweet potato dig |
| `volunteer@greenleaf.test` | Community member | "Vic Volunteer": signed up for last week's planting, which Fern Valley hasn't marked yet; also signed up for Red Clay Roots' dig and Cartecay Valley's apple gleaning |
| `farm@greenleaf.test` | Farm | "Fern Valley Farm" in California: approved and listed, with three products, evidence submissions, and badges (below) |
| `orchard@greenleaf.test` | Farm | "Willow Creek Orchard" in Oregon: approved and listed, with three products and a valid Soil Health badge |
| `pendingfarm@greenleaf.test` | Farm | "Juniper Ridge Farm" in Arizona: setup finished, waiting for an administrator's approval |
| `setupfarm@greenleaf.test` | Farm | "Sage Hollow Farm", partway through setup, so it resumes at the Location step |
| `newfarm@greenleaf.test` | Farm | No farm yet, so it lands on the Contact step |

**Farms around Atlanta and north Georgia** (added 2026-12-07, for demos of the map and Farms near me). Ten more farm accounts, each approved and listed, with three products (two for Line Creek) and a map point. Distances are from downtown Atlanta.

| Email | Farm | Town | Miles | Map point | Badge | Volunteer opportunities |
|---|---|---|---|---|---|---|
| `peachtree@greenleaf.test` | Peachtree Commons Urban Farm | Decatur | 6 | Exact | Community | Morning harvest crew (2 days), seedling transplant evening (9 days) |
| `riverbend@greenleaf.test` | River Bend Farm | Roswell | 17 | Approximate | Water Care | Riverbank cleanup (5 days) |
| `sweetgum@greenleaf.test` | Sweetgum Hill Farm | Marietta | 18 | Approximate | | Blackberry trellis building (12 days) |
| `linecreek@greenleaf.test` | Line Creek Pastures | Palmetto | 24 | Exact | Water Care | Pecan harvest (6 days) |
| `redclay@greenleaf.test` | Red Clay Roots Farm | Lawrenceville | 28 | Approximate, placed by the farm | | Sweet potato dig (4 days), full: Morgan and Vic have both spots |
| `etowah@greenleaf.test` | Etowah Creek Dairy | Cartersville | 35 | Approximate | No-Till | None |
| `oconee@greenleaf.test` | Oconee Heritage Grains | Watkinsville | 55 | Exact | No-Till | Corn shelling and mill day (7 days) |
| `goldhollow@greenleaf.test` | Gold Hollow Honey and Herbs | Dahlonega | 61 | Approximate | Biodiversity | Pollinator meadow planting (14 days) |
| `cartecay@greenleaf.test` | Cartecay Valley Orchard | Ellijay | 63 | Exact | Biodiversity | Gleaning apples for the food bank (10 days) |
| `tallulah@greenleaf.test` | Tallulah Ridge Farm | Clayton | 98 | Approximate, placed by the farm | | Mushroom log inoculation (20 days) |

Their opportunities start at set Georgia times, counted in days from when the seed runs. Each badge comes from one approved submission with Riley's approval. Their badge IDs are `5eedb4d9-e000-0000-0000-0000000000` followed by 10 (Peachtree Commons), 11 (River Bend), 12 (Cartecay Valley), 13 (Etowah Creek), 14 (Gold Hollow), 15 (Oconee), or 16 (Line Creek), all valid.

**Evidence.** The seed adds six placeholder criteria, one for each badge type, each named "(placeholder)" until the client supplies the real ones. Fern Valley Farm has one submission in each state, and two older approvals behind its expired and revoked badges:

| Criterion | State | Notes |
|---|---|---|
| Cover cropping | Draft | Its required photo isn't uploaded yet, so it can't be submitted until you add one |
| Soil testing | Rejected | Riley's reason asks for the test results |
| Soil testing | Submitted | A new submission after the rejection, waiting for review |
| Water care | Needs clarification | Riley asked how much water it saves; the farm can edit and resubmit |
| Habitat for wildlife | Approved | Approved 3 days ago; its Biodiversity badge is valid |
| Reduced tillage | Approved | Approved 14 months ago, too long ago to count; its No-Till badge has expired |
| Community involvement | Approved | Approved 60 days ago, before its Community badge was revoked, so it no longer counts |

No files are seeded.

**Badges.** Each badge type has one criterion, so one approval earns its badge. Approving Fern Valley's waiting soil test as the reviewer issues its Soil Health badge. The seeded badges have fixed IDs, for Verify a badge (`/verify-badge?id=` followed by the ID):

| Badge ID | Farm | Badge | Verifies as |
|---|---|---|---|
| `5eedb4d9-e000-0000-0000-000000000001` | Fern Valley Farm | Biodiversity | Valid |
| `5eedb4d9-e000-0000-0000-000000000002` | Fern Valley Farm | No-Till | Expired |
| `5eedb4d9-e000-0000-0000-000000000003` | Fern Valley Farm | Community | Revoked |
| `5eedb4d9-e000-0000-0000-000000000004` | Willow Creek Orchard | Soil Health | Valid |

**Volunteering.** Fern Valley Farm has two opportunities, dated from when the seed runs:

- **Weekend garden workday,** in three days, with two spots. Morgan has one, so one more member can sign up and the next is told it's full.
- **Fall cover crop planting,** a week ago, worth 10 tokens. Morgan is marked complete and has the 10 tokens in their Wallet. Vic is still to be marked, so Fern Valley's dashboard shows "1 volunteer to confirm", and `Manage` offers `Complete` and `Incomplete` for Vic.

Opportunities can only be posted for the future, so the seed posts the planting ahead, then moves it back a week with the checks that refuse that turned off for the move.

**Farm browsing.** As the community member, twelve farms are listed: Fern Valley Farm, Willow Creek Orchard, and the ten in Georgia. Fern Valley and Willow Creek differ in state, product categories, and valid badge, so each filter picks out one of them; the State filter's Georgia shows the other ten. Juniper Ridge Farm doesn't appear. To try Farms near me, set the browser's location to Atlanta (in its developer tools, under Sensors): 10 miles shows Peachtree Commons, 25 adds three more, 50 two more, and 100 all ten.

**Map points** ([farm map plan](plans/farm-map-plan.md)). The seed's addresses aren't real, so it sets fixed points instead of geocoding them: Fern Valley's as if its address matched, shown exactly; Willow Creek's as a pin the farm placed, shown approximately (the default); the Georgia farms' as in their table above; and none for Juniper Ridge. To try geocoding locally, run `npx supabase functions serve geocode-farm` and save a real address as a farm. It calls the US Census Geocoder, so it needs an internet connection. The hourly job does nothing locally unless the two Vault secrets are added.

**First-run admin setup only appears while no administrator exists**, and then the app opens straight to it. A normal `db reset` seeds an admin; to try setup, run `npx supabase db reset --no-seed`, which starts with no accounts at all.

**Emails.** Local Supabase delivers nothing: invitations and password reset emails go to the mail catcher at http://127.0.0.1:54324. To try a reset, choose `Forgot password?` on Login with a seed account's email, open the email there, and follow its link in the same browser as the app (`http://localhost:8081`). The email wording comes from `supabase/templates/`; restart Supabase after changing it.

---

## Changing the database

All schema changes go through migration files in Git, never through a dashboard.

1. Create a migration file:
   ```
   npx supabase migration new <short_description>
   ```
   Write your SQL in the new file under `supabase/migrations`.

   Alternatively, make the change in local Studio, then generate the file from it:
   ```
   npx supabase db diff -f <short_description>
   ```
2. Test it from scratch:
   ```
   npx supabase db reset
   ```
   If the reset succeeds, the migration will work for everyone.
3. Regenerate the TypeScript types for the database:
   ```
   npm run db:types
   ```
   This rewrites `src/types/database.ts` from your local database. Don't edit that file by hand.
4. Commit the migration and `src/types/database.ts` together, and open a pull request.

**A new table needs an audit trigger.** Every table in `public` is logged in the audit log, and the `audit_log` database test fails for a new table that isn't. Add a line like this to your migration, or, for reference data that doesn't belong in the log, add the table to the exclusions in that test and in [data-model.md](data-model.md#audit_log):
```sql
create trigger my_table_audit after insert or update or delete on public.my_table
  for each row execute function audit.log_change();
```

**Reading the raw audit log.** Nothing in the app reads it directly; administrators see it as events on the Audit log tab. To look at the rows themselves locally, run `select * from audit.audit_log order by changed_at desc` in Studio's SQL editor. After a `db reset`, the seed's own changes are already there.


## Testing

| Command | What it checks |
|---|---|
| `npm run typecheck` | TypeScript types across the project |
| `npm run lint` | Code style and common mistakes (ESLint, Expo's config) |
| `npm test` | App tests (Jest) |
| `npm run test:db` | Database tests (pgTAP). Needs Supabase running |
| `npm run verify` | All four, in order |

Edge Function logic is covered by Jest alongside the app tests. To run the
`invite-user`, `evidence-upload`, `evidence-cleanup`, or `delete-account` function locally for a manual request, start
Supabase and then run `npx supabase functions serve invite-user` (or
`evidence-upload`; with no name, every function) in a second terminal. The local
Supabase URL and keys are supplied to the function automatically; never put a
secret key in the app's `.env.local` file.

Evidence cleanup runs every hour from the database, but locally it does nothing
until its two Vault secrets exist. To run it once by hand, serve the functions and
send it a POST request with the service role key (`SERVICE_ROLE_KEY` in
`npx supabase status -o env`):
```
curl -X POST http://127.0.0.1:54321/functions/v1/evidence-cleanup -H "Authorization: Bearer <service role key>"
```
On Windows PowerShell, type `curl.exe` instead of `curl`. To have the hourly job run
locally too, add the secrets in Studio's SQL editor:
`select vault.create_secret('http://kong:8000', 'project_url');` and
`select vault.create_secret('<service role key>', 'service_role_key');`.
`db reset` removes them.

Emails, such as invitations, aren't delivered locally: open the mail catcher at
http://127.0.0.1:54324 to read them. Their links point at `127.0.0.1`, so open them on
the computer running Supabase, in the browser.

App tests live in `src/__tests__/` and end in `.test.ts` or `.test.tsx`. They run with Jest using the `jest-expo` preset, and render components with React Native Testing Library. See `home-screen.test.tsx` for an example. Note that `render` is async in this version, so use `await render(...)`.

Database tests live in `supabase/tests/database/` and end in `.test.sql`. They're written in pgTAP and run against your local database. Each test file:
- starts with `begin;` and ends with `rollback;`, so it never changes your data
- declares how many checks it runs with `select plan(n);`
- ends with `select * from finish();`

See `products_access.test.sql` for an example: it acts as different signed-in users to check who can read and write a table (Row Level Security).


## Installing packages

- **App libraries:** `npx expo install <package>`, so Expo picks versions compatible with our SDK.
- **Dev tools** (testing, linting, types): `npm install -D <package>`.
- On Windows, don't use `npx expo install <package> -- --save-dev`: PowerShell drops the `--`, so the package lands in `dependencies` instead of `devDependencies`.

Commit `package.json` and `package-lock.json` together.

## Continuous integration (CI)

GitHub Actions runs the same checks as `npm run verify` on every pull request and every push to `main` (see `.github/workflows/ci.yml`)

- Results show in the pull request's Checks section and the repo's Actions tab.
- Don't merge a pull request into `main` until CI passes. (Once branch protection is turned on, GitHub enforces this.)
- If CI fails, click the failed step to see the error, fix it, and push again.
- Run `npm run verify` before pushing to catch failures early.

CI installs dependencies with `npm ci`, which uses `package-lock.json` exactly. Always commit `package-lock.json` together with `package.json`.

### Farm setup extension

Apply new local migrations without clearing accounts with `npx supabase migration up --local`. After registration, farms proceed through Welcome, Contact, Location, and Profile; products are added later from the farm dashboard. Each Next saves progress; Finish Setup opens the shared Home placeholder. A saved farm that completed Contact but has a null `setup_at` now resumes the remaining setup. Opening the app with a saved session goes to that user's home (or remaining setup step), not role selection. After Location saves, the step shows "Is this your farm?" with the address looked up and its pin (see **Map points** above for trying it locally).


### Farm approval (GLE-155)

Fern Valley Farm, Willow Creek Orchard, and the ten Georgia farms are seeded as
approved, by the seeded administrator, so their evidence and badge examples
remain usable. Juniper Ridge
Farm is seeded with setup finished and waiting for approval. Other farms default
to waiting for approval. To approve one, sign in as an administrator: the home's
Needs attention shows the farms awaiting approval, and a farm's page has
`Approve` (GLE-169), which goes through `approve_farm()`
([API §6.12](api.md#612-approve-a-farm)) and records when and by whom.

The farm sees the approval when its dashboard next comes into view or the app returns to the foreground; signing out isn't needed.
The approved farm can then enable **Public farm profile** in Farm settings.
