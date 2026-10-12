## Prerequisite downloads:
- Docker Desktop (via the Docker website)
- Node.js (24.21.0):
    - For Windows:
    1. Uninstall any pre-existing Node.js installations you might have
    2. Download the nvm-windows installer and run it (https://github.com/nvm-windows/nvm/releases)
    3. Open PowerShell as admin and run `nvm install 24.21.0`
    4. Run `nvm -v` to ensure it has installed correctly
    - For Mac: 
- For Mac:
    1. If you haven't already, install Apple's command line tools (includes Git): `xcode-select --install`
    2. Make sure your shell profile exists: `touch ~/.zshrc`
    3. Install nvm by runn# Development Environment Setup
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

macOS: switch to the project's Node version (**this reads `.nvmrc` -- change it to read 24.21.0**):
```
nvm use
```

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

2. Create a file called `.env.local` and fill it in like this (check .env.example):
   ```
   EXPO_PUBLIC_SUPABASE_URL=http://<your IP address>:54321
   EXPO_PUBLIC_SUPABASE_KEY=<the Publishable key from npx supabase status>
   ```
**Make sure .env.local is ignored by git (in `.gitignore`)**

---

## 6. Run the app

```
npx expo start
```

Scan the QR code it prints with your phone camera (or the Expo Go app on Android)
Your phone and computer must be on the same Wi-Fi network.

---

## Daily workflow

Starting work:
1. Open Docker Desktop and wait until the engine is running.
2. `npx supabase start`
3. `npx expo start`

After pulling changes:
- If `package.json` changed: `npm install`
- If anything in `supabase/migrations` or `supabase/seed.sql` changed: `npx supabase db reset`

`db reset` deletes your local data and rebuilds the database from the migrations and seed file. That's normally what you want: everyone ends up with the same test data.

Finishing work:
```
npx supabase stop
```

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
3. Commit it and open a pull request.





ing `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash` in Terminal (newer versions are listed at https://github.com/nvm-sh/nvm)
    4. Close and reopen Terminal, then run `nvm --version` to make sure it worked
    5. From the project folder, run `nvm install 24.21.0`
    6. Make it the default for new Terminal windows: `nvm alias default 24.21.0`
- Expo Go (on your phone, for simple testing)
- Android Studio/Xcode (optional, for more thorough testing)