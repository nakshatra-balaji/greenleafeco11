# Wundergrow Installation Guide

This guide takes you from a fresh computer to running **Wundergrow 1.0** from its source code, with its own local database. You can then open the app on a phone through Expo Go, or in a web browser. The [README](README.md) describes the release: its features, fixed bugs, and known issues.

Wundergrow isn't in the App Store or Google Play yet, so there's no installable app to download. Everyone runs it from the source code, as described here.

**Contents**
1. [Prerequisites](#1-prerequisites)
2. [Dependent libraries](#2-dependent-libraries)
3. [Download](#3-download)
4. [Build](#4-build)
5. [Installation](#5-installation)
6. [Run](#6-run)
7. [Optional: use a hosted Supabase project](#7-optional-use-a-hosted-supabase-project)
8. [Troubleshooting](#8-troubleshooting)
9. [Further reading](#9-further-reading)

---

## 1. Prerequisites

### Hardware

- **A computer running macOS or 64-bit Windows 10 or 11** that can run Docker Desktop, with hardware virtualization turned on. The team set up and tested Wundergrow on macOS and Windows.
- **Memory:** Docker Desktop needs at least 4 GB of RAM. The local database runs about a dozen containers, so 8 GB or more is recommended.
- **Disk:** about 10 GB free is recommended, for the database images, the project's libraries, and the project itself.
- **Optional: an iPhone or Android phone** that can install Expo Go, on the same Wi-Fi network as the computer. Without a phone, any modern web browser works.
- **An internet connection**, to download everything. The app's map tiles and address lookups also need it while running.

### Software

| Software | Version | Where to get it |
|---|---|---|
| Git | Any recent version | https://git-scm.com/downloads |
| Node.js, installed through a version manager | **24.21.0** exactly (the project pins it in `.nvmrc`) | macOS: nvm, https://github.com/nvm-sh/nvm · Windows: nvm-windows, https://github.com/coreybutler/nvm-windows/releases |
| npm | Comes with Node.js | — |
| Docker Desktop | Current version | https://www.docker.com/products/docker-desktop/ ([Windows requirements](https://docs.docker.com/desktop/setup/install/windows-install/), [Mac requirements](https://docs.docker.com/desktop/setup/install/mac-install/)) |
| WSL 2 (Windows only) | — | https://learn.microsoft.com/windows/wsl/install |
| Expo Go (optional, on the phone) | Current version from the App Store or Google Play | https://expo.dev/go |

**macOS**

1. Install Apple's command line tools: `xcode-select --install`
2. Make sure your shell profile exists: `touch ~/.zshrc`
3. Install nvm:
   ```
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
   ```
4. Close and reopen Terminal, check that `nvm --version` works, then install Node.js:
   ```
   nvm install 24.21.0
   nvm alias default 24.21.0
   ```
5. Install Docker Desktop for your chip (Apple silicon or Intel), open it, and wait until its engine is running.

**Windows**

1. Uninstall any existing Node.js from Settings → Apps.
2. Install nvm-windows by running `nvm-setup.exe` from its latest release.
3. Open a new terminal **as Administrator**, then run:
   ```
   nvm install 24.21.0
   nvm use 24.21.0
   ```
4. Install WSL 2, then restart the computer: `wsl --install`
5. Install Docker Desktop, open it, and wait until its engine is running.

**Check before moving on.** Each of these should succeed:

```
node -v
npm -v
docker run hello-world
```

`node -v` should print `v24.21.0`.

### Accounts

- **GitHub:** access to the repository. It's private, so the repository owner must add you before you can download it.
- **Supabase:** only needed for [section 7](#7-optional-use-a-hosted-supabase-project). The local setup needs no Supabase account.
- No Expo account is needed to run the app in Expo Go or a browser.

---

## 2. Dependent libraries

**All of the app's libraries install with one command, `npm install`** ([section 5](#5-installation)). They install at the exact versions recorded in `package-lock.json`, including the Supabase command-line tool, so nothing else needs installing globally.

The main ones are listed below for reference; `package.json` has the full list.

| Library | Version | Used for |
|---|---|---|
| Expo SDK (`expo`) | ~57.0 | The app platform: running on phones and the web |
| React Native / React | 0.86.3 / 19.2.3 | The user interface |
| Expo Router | ~57.0 | Screens and navigation |
| `@supabase/supabase-js` | ^2.117 | Talking to the database, sign-in, and file storage |
| `react-native-maps`, `leaflet` | 1.27.2, ^1.9.4 | The farm map on phones and on the web |
| `expo-location` | ~57.0 | "Farms near me" |
| `expo-image-picker`, `expo-image-manipulator`, `expo-document-picker`, `expo-file-system` | ~57.0 | Evidence photos and PDFs |
| `supabase` (command-line tool) | ^2.120 | Running the local database |
| TypeScript, Jest, ESLint | ~6.0, ~29.7, ^9 | Type checking, tests, and linting (developers only) |

**Downloaded on first use:**
- **Supabase's Docker images** (Postgres 17, Auth, Storage, the Studio dashboard, a mail catcher, and others) download the first time you run `npx supabase start`. This takes a while.

**Outside services the app uses:**

| Service | Needs an account? | Notes |
|---|---|---|
| Supabase | Only for a hosted project | Runs locally in Docker by default |
| US Census Geocoder | No | Turns farm addresses into map points. US addresses only |
| OpenStreetMap tiles | No | The web map's tiles. Fine for testing and demos; a public launch needs a tile provider ([`.env.example`](.env.example)) |
| An email provider (SMTP) | Yes | Only for a hosted project. Locally, emails go to a built-in mail catcher instead |

---

## 3. Download

Download the source code with Git:

```
git clone https://github.com/nakshatra-balaji/greenleafeco11.git
cd greenleafeco11
```

Or, on the repository's GitHub page, choose **Code → Download ZIP** and unzip it. Keep it out of folders synced by iCloud or OneDrive, which can make commands very slow (see [Troubleshooting](#8-troubleshooting)).

To use a phone, install **Expo Go** from the App Store or Google Play.

---

## 4. Build

**No build step is needed to run Wundergrow.** When you start the app ([section 6](#6-run)), Expo builds the JavaScript automatically, and Expo Go or the browser loads it.

Optional builds:

- **A static web version** for a web host:
  ```
  npx expo export -p web
  ```
  This writes the site to the `dist/` folder. Hosting it is also what makes invitation and password-reset links work away from the computer running the app (see the [README](README.md)'s known issues).
- **Installable iPhone and Android apps aren't set up yet.** They'll need Expo's build service (EAS Build), an `eas.json` file, and store settings in `app.json`; `docs/plans/remaining-work-plan.md` lists what's needed.

---

## 5. Installation

Run these commands in the project folder (`greenleafeco11`).

1. **Switch to the project's Node.js version.**
   - macOS: `nvm use`, which reads `.nvmrc`
   - Windows: `nvm use 24.21.0`, since nvm-windows doesn't read `.nvmrc`

2. **Install the libraries.** This creates the `node_modules` folder:
   ```
   npm install
   ```

3. **Start the local database.** Docker Desktop must be running:
   ```
   npx supabase start
   ```
   The first run downloads the database images, builds the database from every file in `supabase/migrations/`, and loads the sample data in `supabase/seed.sql`. When it finishes, it prints the local addresses and keys. To see them again later, run `npx supabase status`.

4. **Create your settings file** from the example:
   - macOS: `cp .env.example .env.local`
   - Windows (PowerShell): `Copy-Item .env.example .env.local`

5. **Fill in `.env.local`:**
   ```
   EXPO_PUBLIC_SUPABASE_URL=http://<your computer's local IP address>:54321
   EXPO_PUBLIC_SUPABASE_KEY=<the Publishable key from npx supabase status>
   ```
   - To find your IP address: on macOS, run `ipconfig getifaddr en0`. On Windows, run `ipconfig` and use the IPv4 Address under your Wi-Fi adapter.
   - Use the IP address, not `127.0.0.1`. On a phone, `127.0.0.1` means the phone itself.
   - Use only the **publishable** key. Never put a secret key in this file.
   - The web map's tile settings are optional, and `.env.example` explains them.

6. **Optional: check the installation.** With the database running:
   ```
   npm run verify
   ```
   This runs the type checker, the linter, the app tests, and the database tests. If all four pass, everything is installed correctly.

**Files and folders involved**

| Path | What it is |
|---|---|
| The project folder | All the source code. Everything runs from here |
| `.env.local` | Your settings. Git ignores it, so it never gets uploaded |
| `node_modules/` | The libraries `npm install` downloaded |
| `supabase/` | The database's settings, migrations, sample data, server functions, and email wording |
| Docker volumes | The local database's data, managed by the Supabase command-line tool |

---

## 6. Run

### Start the app

1. Open Docker Desktop and wait until its engine is running.
2. Start the database: `npx supabase start`
3. Start the app:
   ```
   npx expo start
   ```
   - **On a phone:** scan the QR code with the Camera app (iPhone) or with Expo Go (Android). The phone must be on the same Wi-Fi network as the computer.
   - **In a browser:** press `w`. The app opens at http://localhost:8081.
   - Don't press `i` or `a`. Those open an iPhone or Android simulator, which needs Xcode or Android Studio.
4. **For some features, also start the server functions** in a second terminal:
   ```
   npx supabase functions serve
   ```
   Sending invitations, uploading evidence files, deleting an account, and looking up a farm's address on the map all use these functions.

### Sign in with a sample account

The sample data includes ready-made accounts. Every password is **`password123`**. These accounts are for local or demo databases only, and must never exist on a production server.

| Email | Role | What it has |
|---|---|---|
| `admin@greenleaf.test` | Administrator | Every administrator tool: users, invitations, criteria, badge types, farm approvals, and the audit log |
| `reviewer@greenleaf.test` | Reviewer | A queue with Fern Valley Farm's soil test waiting for review |
| `member@greenleaf.test` | Community member | Volunteer signups. 10 tokens earned at Fern Valley, 3 of them spent on a Herb Bundle that's waiting for pickup |
| `volunteer@greenleaf.test` | Community member | Signups, including one Fern Valley hasn't confirmed yet |
| `farm@greenleaf.test` | Farm | Fern Valley Farm: approved, with products (one sold out), evidence in every state, badges, opportunities, and a redemption to hand over |
| `pendingfarm@greenleaf.test` | Farm | A farm waiting for an administrator's approval |
| `setupfarm@greenleaf.test` | Farm | A farm partway through setup |
| `newfarm@greenleaf.test` | Farm | A farm account that hasn't started setup |

There are also eleven more approved farms: Willow Creek Orchard (`orchard@greenleaf.test`) and ten around Atlanta, Georgia, for trying the map and "Farms near me". To try "Farms near me" in a browser, set the browser's location to Atlanta in its developer tools (More tools → Sensors). [`docs/dev-env-setup.md`](docs/dev-env-setup.md), under "Test accounts", lists every account and what it contains.

### Useful local addresses

| Address | What it is |
|---|---|
| http://localhost:8081 | The app in a browser |
| http://127.0.0.1:54323 | Supabase Studio, a dashboard for browsing the local database |
| http://127.0.0.1:54324 | The mail catcher. The local database sends no real email; invitations and password-reset emails arrive here instead |

### Other ways to run it

- **Start over with fresh sample data:** `npx supabase db reset`. This deletes all local data and rebuilds the database. The sample data's dates count from when it loads, so run this if its "upcoming" volunteer opportunities have passed.
- **Try first-run setup, where the first administrator is created:** `npx supabase db reset --no-seed`. This starts with no accounts at all, so the app opens on the screen for creating the first administrator.
- **Invitation and password-reset links** point at http://localhost:8081. Open them in a browser on the computer running the app. Each invitation link works once.

### Stop

Press `Ctrl+C` in the terminal running Expo, then stop the database:

```
npx supabase stop
```

---

## 7. Optional: use a hosted Supabase project

Instead of a local database, the app can use a Supabase project in the cloud, for example so a team can share one demo. The steps are in [`docs/plans/hosting-plan.md`](docs/plans/hosting-plan.md). In outline:

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard), then link it from the project folder: `npx supabase login`, then `npx supabase link --project-ref <project ref>`.
2. Upload the database: `npx supabase db push`. For a demo only, add `--include-seed` to load the sample accounts. **Never load the sample data into a production project**, since every sample password is `password123`.
3. Deploy the server functions: `npx supabase functions deploy`.
4. Configure the project in the dashboard:
   - Set the `ACCEPT_INVITATION_URL` secret.
   - Under Authentication, turn off email confirmation, which the app doesn't handle yet.
   - Set the site and redirect addresses.
   - Set up an email provider (SMTP), and paste in both email templates from `supabase/templates/`.
5. Optional: to turn on the hourly cleanup and geocoding jobs, add the two Vault secrets the hosting plan describes.
6. **On a production project, create the first administrator immediately.** Until one exists, anyone who opens the app can become the administrator.
7. In `.env.local`, set `EXPO_PUBLIC_SUPABASE_URL` to `https://<project ref>.supabase.co` and `EXPO_PUBLIC_SUPABASE_KEY` to the project's publishable key. Then restart the app with `npx expo start --clear`.

---

## 8. Troubleshooting

| Problem | Cause and fix |
|---|---|
| The app shows "Unable to connect", or a loading error with Try again, after about 15 seconds | The IP address in `.env.local` is out of date, for example after changing networks. Update it, then restart with `npx expo start --clear`. |
| The phone can't open the app | The phone and computer must be on the same Wi-Fi network. If they can't be, start the app with `npx expo start --tunnel`. |
| Expo Go says the project is incompatible with this version of Expo Go | Update Expo Go from the App Store or Google Play. Wundergrow uses Expo SDK 57. |
| `npx supabase start` fails, or `docker run hello-world` fails | Docker Desktop isn't running, or its engine hasn't finished starting. On Windows, check that WSL 2 is installed and virtualization is turned on in the computer's settings. |
| `npx supabase start` says a port is already in use | Another program, or another Supabase project, is using ports 54321 to 54324. Stop it (for another Supabase project, run `npx supabase stop` in its folder), then try again. |
| Expo offers a port other than 8081 | Something else is using port 8081. Close it and restart Expo; invitation and password-reset links only work on port 8081. |
| `node -v` shows the wrong version on Windows | nvm-windows doesn't read `.nvmrc`. Run `nvm use 24.21.0`. |
| Pressing `i` or `a` in Expo fails | Those need Xcode or Android Studio. Use Expo Go on a phone, or press `w` for the browser. |
| Invitation or password-reset emails never arrive (local database) | The local database doesn't send real email. Open the mail catcher at http://127.0.0.1:54324. |
| An invitation or password-reset link doesn't open, or says it's invalid or expired | The links point at `localhost:8081`, so open them in a browser on the computer running the app; use a private window for invitations. Each invitation link works only once. |
| Sending an invitation, uploading evidence, or deleting an account fails | The server functions aren't running. Start them with `npx supabase functions serve`. |
| Changes to `supabase/config.toml` or the email templates don't take effect | Settings only load on start: run `npx supabase stop`, then `npx supabase start`. |
| After downloading a newer version, screens fail or data is missing | Run `npm install` if `package.json` changed. Run `npx supabase migration up --local` if anything in `supabase/` changed, which keeps your data, or `npx supabase db reset` to rebuild it with fresh sample data. |
| The sample data's "upcoming" opportunities are in the past | The sample dates count from when the data loaded. Run `npx supabase db reset`. |
| `npm run verify` fails in the database tests | The database must be running. Two test files, `volunteer_opportunities.test.sql` and `volunteer_notifications.test.sql`, also fail if the local database has leftover opportunities or notifications from earlier use. `npx supabase db reset` clears them (it deletes local data). |
| Commands are very slow, or the linter times out | The project is in a folder synced by iCloud or OneDrive. Move it to an unsynced folder. |
| "Farms near me" does nothing in a browser | Allow the site to use your location, or set the browser's location in its developer tools (More tools → Sensors). |
| Windows PowerShell: `curl` behaves differently from the docs | Type `curl.exe` instead of `curl`. |

---

## 9. Further reading

- [README](README.md): the release notes, with features, fixed bugs, and known issues
- [`docs/dev-env-setup.md`](docs/dev-env-setup.md): the development team's setup guide, with every sample account and the daily workflow
- [`docs/codebase-guide.md`](docs/codebase-guide.md): where the code is, and what the tests check
- [`docs/plans/hosting-plan.md`](docs/plans/hosting-plan.md): setting up hosted demo and production databases
- [`docs/plans/launch-plan.md`](docs/plans/launch-plan.md): what's still needed to reach the App Store and Google Play
- [`docs/architecture.md`](docs/architecture.md), [`docs/data-model.md`](docs/data-model.md), [`docs/api.md`](docs/api.md), and [`docs/security.md`](docs/security.md): the technical design
