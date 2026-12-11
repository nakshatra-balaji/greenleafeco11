# How to Install Wundergrow: A Step-by-Step Guide

This guide helps you get **Wundergrow 1.0** running on your own computer. When you finish, Wundergrow will open in your web browser, and you can sign in with sample accounts to try every part of it. You can also try it on your phone.

Wundergrow isn't in the App Store or Google Play yet. For now, the only way to try it is to set it up on a computer, as this guide explains.


**Contents**
- [How to use this guide](#how-to-use-this-guide)
- [Part 1: Prerequisites](#part-1-prerequisites)
- [Part 2: Installing dependent libraries (outside software Wundergrow uses)](#part-2-installing-dependent-libraries-outside-software-wundergrow-uses)
- [Part 3: Download Wundergrow (download)](#part-3-download-wundergrow-download)
- [Part 4: Set up Wundergrow (installation)](#part-4-set-up-wundergrow-installation)
- [Part 5: Start and use Wundergrow (run)](#part-5-start-and-use-wundergrow-run)
- [Part 6: Optional: use Wundergrow on your phone](#part-6-optional-use-wundergrow-on-your-phone)
- [Part 7: If something goes wrong (troubleshooting)](#part-7-if-something-goes-wrong-troubleshooting)

---

## How to use this guide

**Follow the parts in order.** Some steps are different on a Mac and on Windows. Those steps are marked, so follow only the ones for your computer.

**Some steps ask you to type a command.** Use your computer's terminal for this. Instructions for opening a terminal are below. For example: 

```
node -v
```

- You can copy a command from this guide and paste it into the terminal, instead of typing it.
- Type each command exactly as shown.
- Some commands take several minutes. A command is finished when the terminal lets you type again.
- Lines with the word **"warn"** or **"warning"** are usually harmless. If you see the word **"error"** and the step doesn't work, look up the problem in [Part 7](#part-7-if-something-goes-wrong-troubleshooting).

**To open a terminal:**
- **Mac:** press **Command + Space**, type **Terminal**, and press **Enter**.
- **Windows:** click **Start**, type **cmd**, and press **Enter**. This opens a black window called **Command Prompt**.

---

## Part 1: Prerequisites

### What your computer needs

| You need | Details |
|---|---|
| A computer | A Mac, or a Windows 10 or Windows 11 computer |
| Memory (RAM) | At least 4 GB. 8 GB or more is better |
| Free storage space | About 10 GB |
| A web browser | Chrome, Edge, Firefox, or Safari |
| Internet | Throughout setup, and while using the app |
| A phone (optional) | An iPhone or Android phone on the same Wi-Fi as the computer. See [Part 6](#part-6-optional-use-wundergrow-on-your-phone) |

### Install the programs you need

You need to install two programs, plus a third on Windows only.

**1. Node.js, version 24.21.0.** This program runs Wundergrow's code. Download the installer for your computer:

- **Mac:** [node-v24.21.0.pkg](https://nodejs.org/dist/v24.21.0/node-v24.21.0.pkg)
- **Windows:** [node-v24.21.0-x64.msi](https://nodejs.org/dist/v24.21.0/node-v24.21.0-x64.msi). Most Windows computers use this one. If your computer has an ARM processor, use [node-v24.21.0-arm64.msi](https://nodejs.org/dist/v24.21.0/node-v24.21.0-arm64.msi) instead.

The above links download the installer directly. If you would like to navigate the Node.js installer list yourself, the link is [https://nodejs.org/en/download/archive/v24.21.0](https://nodejs.org/en/download/archive/v24.21.0). Open the file you downloaded, and click **Continue** or **Next** through the installer. You can keep all of its standard choices. 

**2. Windows only: WSL 2.** This Windows feature is needed by the next program, Docker Desktop.

1. Click **Start** and type **PowerShell**.
2. Right-click **Windows PowerShell**, and choose **Run as administrator**. Click **Yes** if Windows asks for permission.
3. Type this command and press **Enter**:
   ```
   wsl --install
   ```
4. When it finishes, restart your computer.

**3. Docker Desktop.** This program runs Wundergrow's database on your computer. A database is where an app keeps its information, such as accounts and farms. Download Docker Desktop from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/).

- **Mac:** choose the download that matches your Mac's chip. To find out which chip you have, open the **Apple menu**, then **About This Mac**. If it says **Chip: Apple M1** (or M2, M3, and so on), choose **Apple chip**. If it says **Intel**, choose **Intel chip**.
- **Windows:** if the installer offers an option to use WSL 2, keep it checked. If it asks you to sign out or restart, do so.

Then open Docker Desktop:
- **You don't need a Docker account.** If it asks you to sign in, choose **Skip** or **Continue without signing in**.
- Wait until the bottom-left corner of the Docker Desktop window says **Engine running**.

### Check that everything worked

Open a terminal (see [How to use this guide](#how-to-use-this-guide)), type this command, and press **Enter**:

```
node -v
```

It should show **v24.21.0**. If it shows something else, or an error, see [Part 7](#part-7-if-something-goes-wrong-troubleshooting). Then close the terminal.

---

## Part 2: Installing dependent libraries (outside software Wundergrow uses)

Wundergrow uses a number of external software libraries, which can be installed easily. 
In [Part 4](#part-4-set-up-wundergrow-installation), a single command, `npm install`, downloads every library Wundergrow needs.

The most important libraries are:

| Library | What it does in Wundergrow |
|---|---|
| [Expo](https://expo.dev) and [React Native](https://reactnative.dev) | Let the same app run on phones and in web browsers |
| [Supabase](https://supabase.com) | Stores the information, handles signing in, and keeps uploaded photos and files |
| [Leaflet](https://leafletjs.com) and React Native Maps | Draw the farm map |

Wundergrow also uses two free online services, which need no account. [OpenStreetMap](https://www.openstreetmap.org) provides the map images, and the [US Census Bureau's address lookup](https://geocoding.geo.census.gov) finds where each farm is.

The full list is in the file `package.json`, in the project folder.

---

## Part 3: Download Wundergrow (download)

1. Sign in to [GitHub](https://github.com), or create a free account there.
2. Go to the project's page: https://github.com/nakshatra-balaji/greenleafeco11. 
3. Click the green **Code** button, then click **Download ZIP**.
4. Unzip the file you downloaded, which is in your **Downloads** folder:
   - **Mac:** double-click the file.
   - **Windows:** right-click the file, choose **Extract All**, then click **Extract**.
5. Open the new folder. If there's another folder inside it with the same name, open that one too. Keep going until you see files named **README.md**, **INSTALL.md**, and **package.json**.

This is the **project folder**. You'll come back to it in [Part 4](#part-4-set-up-wundergrow-installation).

If you already use Git, you can download the project with `git clone https://github.com/nakshatra-balaji/greenleafeco11.git` instead.

**You don't need to build anything.** Some software must be turned into a finished app before it can run, a step called building. Wundergrow does this automatically each time you start it in [Part 5](#part-5-start-and-use-wundergrow-run).

---


## Part 4: Set up Wundergrow (installation)

You only need to do this part once.

### Step 1: Open a terminal in the project folder

- **Mac:**
  1. Open Terminal (press **Command + Space**, type **Terminal**, and press **Enter**).
  2. Type `cd` followed by a space, but **don't press Enter yet**.
  3. Drag the project folder from Finder onto the Terminal window. Its location appears after `cd`.
  4. Press **Enter**.
- **Windows:**
  1. Open the project folder in File Explorer.
  2. Click the bar at the top of the window that shows the folder's location.
  3. Type **cmd** and press **Enter**. A Command Prompt window opens, already in the project folder.

**Check:** type `ls` (Mac) or `dir` (Windows) and press **Enter**. You should see **package.json** in the list. If you don't, the terminal isn't in the project folder, so try this step again.

### Step 2: Download the libraries

Type this command and press **Enter**:

```
npm install
```

This takes a few minutes. It's finished when you see a line that starts with **"added"**, such as "added 1175 packages", and you can type again. Lines that start with **"npm warn"** are normal.

### Step 3: Start the database

First, make sure Docker Desktop is open and its bottom-left corner says **Engine running**. Then type:

```
npx supabase start
```

**The first time, this can take 5 to 15 minutes**, because it downloads the database's components and sets up sample farms. This step is complete when a series of web addresses appear on screen.

### Step 4: Create your settings file

Wundergrow needs a small settings file named **.env.local**. These commands create it from an example and open it in a text editor:

- **Mac:**
  ```
  cp .env.example .env.local
  open -e .env.local
  ```
- **Windows:**
  ```
  copy .env.example .env.local
  notepad .env.local
  ```

### Step 5: Fill in your settings

In the file that opened, find these two lines:

```
EXPO_PUBLIC_SUPABASE_URL=http://<your-ip-address>:54321
EXPO_PUBLIC_SUPABASE_KEY=<publishable-key>
```

1. **Change the first line** so that it reads exactly:
   ```
   EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   ```
2. **Get the key for the second line.** Go back to the terminal, type this command, and press **Enter**:
   ```
   npx supabase status
   ```
   Look for the label **Publishable**. Beside it is a long code that starts with **sb_publishable_**. Copy this. 
   - **Don't use the code labeled "Secret."** Wundergrow must only ever use the publishable one.
3. **Back in the text editor, replace `<publishable-key>`** with the code you copied. Remove the `<` and `>` as well.
4. **Save the file** (**Command + S** on a Mac, **Ctrl + S** on Windows), then close the text editor.

When you're done, the two lines should look like this, with your own code at the end:

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_AbC123...
```

These settings work in a web browser on this computer. To use a phone as well, follow [Part 6](#part-6-optional-use-wundergrow-on-your-phone) after Part 5.

### What's in the project folder

| Folder or file | What it is |
|---|---|
| The project folder | All of Wundergrow's code. Every command in this guide runs from here |
| `.env.local` | Your settings file from Steps 4 and 5. It stays on your computer and is never uploaded |
| `node_modules` | The libraries that `npm install` downloaded in Step 2 |
| `supabase` | The database's setup instructions and sample information |

The database's information is stored by Docker Desktop, not in the project folder.

On a Mac, Finder hides file names that start with a dot, such as `.env.local`. That's normal, and the file is still there.

---

## Part 5: Start and use Wundergrow (run)

### Start the app

In the terminal, still in the project folder, type:

```
npx expo start --web
```

After a minute or so, your web browser opens Wundergrow at **http://localhost:8081**. If it doesn't open by itself, type that address into your browser.

- **Keep the terminal window open while you use Wundergrow.** Closing it stops the app.
- On Windows, if a security window asks whether to allow Node.js on networks, click **Allow**.

### Turn on the helper functions (recommended)

A few features need extra helper programs. These are sending invitations, uploading photos and files, deleting an account, and placing a farm on the map. To turn them on:

1. Open a **second** terminal in the project folder, the same way as in [Part 4, Step 1](#step-1-open-a-terminal-in-the-project-folder).
2. Type this command:
   ```
   npx supabase functions serve
   ```
3. Keep this window open too.

### Sign in with a sample account

The sample information includes ready-made accounts. **The password for every one is `password123`.**

| Email | Signs you in as |
|---|---|
| `member@greenleaf.test` | A **community member**, who browses farms, volunteers, and earns tokens (Wundergrow's reward points). This account has tokens to spend, and a product waiting to be picked up |
| `farm@greenleaf.test` | **Fern Valley Farm**, with products, volunteer events, badges, and evidence of its practices |
| `reviewer@greenleaf.test` | A **reviewer**, who checks the evidence farms send in. A soil test is waiting to be checked |
| `admin@greenleaf.test` | An **administrator**, who manages users, invitations, badges, and farm approvals |

These email addresses are made up, and no email is ever sent to them. They end in "greenleaf" because of the app's earlier name.

Wundergrow doesn't send real emails while it runs on your computer. Invitations and password-reset emails appear at **http://127.0.0.1:54324** instead. Open their links in the same browser, on the same computer.

### Stop Wundergrow

1. In each terminal window, press **Ctrl + C**. On a Mac, this is the **Control** key, not Command. On Windows, if it asks **"Terminate batch job (Y/N)?"**, type **Y** and press **Enter**.
2. In one terminal, stop the database:
   ```
   npx supabase stop
   ```
3. You can then quit Docker Desktop.

### Start Wundergrow again later

You don't need to repeat Part 4. Next time:

1. Open Docker Desktop, and wait until it says **Engine running**.
2. Open a terminal in the project folder ([Part 4, Step 1](#step-1-open-a-terminal-in-the-project-folder)).
3. Start the database. This is much faster after the first time:
   ```
   npx supabase start
   ```
4. Start the app:
   ```
   npx expo start --web
   ```
5. Optional: start the helper functions in a second terminal with `npx supabase functions serve`.

Everything you did last time is still there.

### Start over with fresh sample information

This command **erases everything you've done in Wundergrow**, and reloads the original sample farms and accounts:

```
npx supabase db reset
```

The sample volunteer events are dated from when the sample information was loaded, so after a few weeks they're all in the past. Run this command to get upcoming events again.

---

## Part 6: Optional: use Wundergrow on your phone

1. Install **Expo Go** on your phone, from the [App Store](https://apps.apple.com/app/expo-go/id982107779) or [Google Play](https://play.google.com/store/apps/details?id=host.exp.exponent).
2. Connect your phone to the **same Wi-Fi network** as your computer.
3. **Find your computer's address on your Wi-Fi network.** In a terminal:
   - **Mac:** type `ipconfig getifaddr en0` and press **Enter**. It shows a number like **192.168.1.23**.
   - **Windows:** type `ipconfig` and press **Enter**. Under **Wireless LAN adapter Wi-Fi**, find **IPv4 Address**, and note the number beside it, like **192.168.1.23**.
4. **Open your settings file again** from the project folder, with `open -e .env.local` (Mac) or `notepad .env.local` (Windows). In the first line, replace **127.0.0.1** with your number, then save and close the file. For example:
   ```
   EXPO_PUBLIC_SUPABASE_URL=http://192.168.1.23:54321
   ```
5. If Wundergrow is running, stop it with **Ctrl + C**. Then start it with this command, which makes it read the new setting:
   ```
   npx expo start --clear
   ```
   A square barcode, called a QR code, appears in the terminal.
6. **Scan the QR code.** On an iPhone, open the **Camera** app, point it at the code, and tap the link that appears. On Android, open **Expo Go** and tap **Scan QR code**.

To also open Wundergrow in your browser, press the **w** key in the terminal.

If your computer joins a different Wi-Fi network, its number may change. If the app stops connecting, repeat steps 3 to 5.

---

## Part 7: If something goes wrong (troubleshooting)

| What you see | What to do |
|---|---|
| **"node is not recognized"** or **"command not found: node"** | Node.js isn't installed, or the terminal was opened before you installed it. Close the terminal and open a new one. If that doesn't help, install Node.js again ([Part 1](#install-the-programs-you-need)). |
| `node -v` shows a version other than **v24.21.0** | Another version of Node.js was already installed. On Windows, uninstall **Node.js** in **Settings → Apps**, then install it again from [Part 1](#install-the-programs-you-need). On a Mac, run the installer from Part 1 again. Then open a new terminal. |
| On Windows: **"running scripts is disabled on this system"** | You're using PowerShell instead of Command Prompt. Open Command Prompt as described in [Part 4, Step 1](#step-1-open-a-terminal-in-the-project-folder). |
| On a Mac: a window asks to install **"command line developer tools"** | Click **Install**, wait for it to finish, then try the command again. |
| `npm install` or other commands are extremely slow | The project folder is probably in a folder that iCloud or OneDrive backs up. Move it to your Downloads folder, then open the terminal there again. |
| `npx supabase start` shows an error mentioning **Docker** | Open Docker Desktop, wait until it says **Engine running**, then try again. |
| Docker Desktop shows an error about **WSL** or **virtualization** (Windows) | Make sure you did the WSL step in [Part 1](#install-the-programs-you-need), then restarted. If it mentions virtualization, that setting is in your computer's startup menu (BIOS). Search the web for your computer's model and "enable virtualization", or ask someone technical for help. |
| `npx supabase start` says a **port is already in use** | Another copy of the database may be running. Type `npx supabase stop`, then `npx supabase start`. If that doesn't work, restart your computer. |
| The app says **"Unable to connect"**, or shows a loading error | Check your settings file ([Part 4, Step 5](#step-5-fill-in-your-settings)). Make sure there are no spaces, `<`, or `>` in the two lines. Make sure the database is running (`npx supabase start`). After changing the file, stop the app with **Ctrl + C**, then start it with `npx expo start --web --clear`. |
| The browser doesn't open by itself | Type **http://localhost:8081** into your browser. |
| Expo asks to use a different port, such as 8082 | Type **n**, close any other terminal window that's running Wundergrow, and try again. Invitation and password-reset links only work at the usual address. |
| Sending an invitation, uploading a photo or file, or deleting an account doesn't work | Turn on the helper functions ([Part 5](#turn-on-the-helper-functions-recommended)). |
| An invitation or password-reset link doesn't work | Open it in the browser on the computer that's running Wundergrow. Each invitation link works only once. |
| The phone can't open the app | Check that the phone and computer are on the same Wi-Fi, and that the number in your settings file is current ([Part 6](#part-6-optional-use-wundergrow-on-your-phone)). Some school or work networks block this. If yours does, start the app with `npx expo start --tunnel` instead. |
| Expo Go says the project isn't compatible | Update Expo Go from the App Store or Google Play. |
| All the sample volunteer events are in the past | Type `npx supabase db reset`. This erases what you've done in the app, and reloads the sample information. |

**Still stuck?** Contact the Wundergrow team.
