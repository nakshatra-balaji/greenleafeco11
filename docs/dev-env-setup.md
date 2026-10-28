# Development Environment Setup
This guide takes you from a fresh machine to running Green Leaf locally, with your own local copy of the database.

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

`.env.local` is ignored by Git. Never commit it, and never put a secret key in it. If your IP changes (for example, on a different network), update it and restart with `npx expo start --clear`.

---

## 6. Run the app

```
npx expo start
```

- **Phone:** scan the QR code with the Camera app (iPhone) or Expo Go (Android). Your phone and computer must be on the same Wi-Fi network.
- **Browser:** press `w` to open the app in your web browser.

You should see the Green Leaf placeholder home screen.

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
- If `supabase/config.toml` changed: `npx supabase stop`, then `npx supabase start`. Settings only apply on start.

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
| `reviewer@greenleaf.test` | Reviewer | Joined through an accepted invitation |
| `member@greenleaf.test` | Community member | |
| `farm@greenleaf.test` | Farm | Has a farm, "Fern Valley Farm" |
| `newfarm@greenleaf.test` | Farm | No farm yet, so it lands on the Contact step |

**First-run admin setup won't appear** after a normal `db reset`, because the seed creates an admin. To try it, run `npx supabase db reset --no-seed`, which deletes and rebuilds the local database with no accounts. Use this only when you can discard your local data.

To manually verify GLE-104:

1. After that local reset, open `/` in a signed-out browser (or a private window). It should show **Create Admin Account** after loading. `/create-admin` also checks availability before displaying the form.
2. Check that blank or invalid fields disable submission. Blur invalid fields to check the name, email, password-length, and password-match messages. Verify the password visibility toggle, locked Administrator role, and absence of consent.
3. Submit valid details. You should reach `/home`, see your name and `admin` role, and be able to sign out. Refreshing before signing out should restore the session.
4. Once the admin exists, open `/create-admin` while signed out. It should return to `/`, currently the placeholder landing. Additional admins require invitations.
5. To check a competing signup, open setup in two private browser sessions before creating the first admin. Submit in one, then the other. The second must show that setup is closed and offer Continue back to `/`. For truly simultaneous requests, verify only one admin is created; the database lock enforces this.
6. With backend requests blocked, setup must show a retryable availability error and keep the form hidden. Restore the connection and try again.

The public Landing/Login screens are still pending; the placeholder landing does not provide a login form yet.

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


## Testing

| Command | What it checks |
|---|---|
| `npm run typecheck` | TypeScript types across the project |
| `npm run lint` | Code style and common mistakes (ESLint, Expo's config) |
| `npm test` | App tests (Jest) |
| `npm run test:db` | Database tests (pgTAP). Needs Supabase running |
| `npm run verify` | All four, in order |

App tests live in `src/__tests__/` and end in `.test.ts` or `.test.tsx`. They run with Jest using the `jest-expo` preset, and render components with React Native Testing Library. See `home-screen.test.tsx` for an example. Note that `render` is async in this version, so use `await render(...)`.

Database tests live in `supabase/tests/database/` and end in `.test.sql`. They're written in pgTAP and run against your local database. Each test file:
- starts with `begin;` and ends with `rollback;`, so it never changes your data
- declares how many checks it runs with `select plan(n);`
- ends with `select * from finish();`

See `smoke.test.sql` for a minimal example. Tests for who can read and write each table (Row Level Security) go here as the schema is built.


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
