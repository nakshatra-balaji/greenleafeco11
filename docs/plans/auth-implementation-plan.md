# Implementation Plan: Sign-Up and Sign-In

**Status:** In progress. The database steps (1.1–1.7) are done. Branch: `auth-signup-login`.

## Goal

Every kind of user can get an account and sign in: farms and community members register, the first admin uses first-run setup, and reviewers and admins accept invitations. Their data is in the database, they stay signed in between launches, and everyone lands on one shared placeholder Home. Farms first create their farm on the Contact step.

## Decisions

The rules behind these are in [data-model.md](../data-model.md), [api.md](../api.md) (§3, §6.1, §6.10–6.11), and [security.md](../security.md).

- Four roles. Farms and community members sign up; reviewers and admins join only by invitation; the first admin comes from first-run setup, with an accepted risk ([security.md](../security.md)).
- One login screen for everyone. Email confirmation is off.
- A sign-up trigger creates each profile, plus a consent for farms and community members. A farm creates its `farms` row on the Contact step.
- Deleting an account deletes its profile, consents, and farm.
- One shared Home; admins also see an `Invite user` button there.
- Invitations use Supabase invitation links that last 24 hours; an expired one can be re-sent. Until an email provider is set up, the admin copies the link (`generateLink`) instead of Supabase emailing it ([dependencies.md](../dependencies.md)).
- Consent version `2026-10-v1`. The disclosures link opens a placeholder screen for now.

**Out of scope:** farm setup after the Contact step; password reset; real role home screens; audit logging; admins changing roles; listing or revoking invitations; an email provider (tracked in [dependencies.md](../dependencies.md)).

## Overview

Sizes: **S** about half a day, **M** one to two days, **L** two to three days. Every step includes its own tests.

| Step | Size | Needs |
|---|---|---|
| **1. Database** | | |
| 1.1 Account tables | M | Done |
| 1.2 Sign-up trigger | M | Done |
| 1.3 Profile and consent access rules | M | 1.1 |
| 1.4 Farms table and access rules | L | 1.1 |
| 1.5 First administrator | M | 1.2 |
| 1.6 Invitations | M | 1.5 |
| 1.7 Local development setup | M | 1.4 |
| **2. Services** | | |
| 2.1 Service foundations | M | Start any time |
| 2.2 Auth service | M | 1.5, 2.1 |
| 2.3 Profile service | S | 1.3, 1.7, 2.1 |
| 2.4 Farm service | M | 1.4, 1.7, 2.1 |
| 2.5 Invitations backend | L | 1.6, 1.7, 2.1 |
| 2.6 Signed-in state | M | 2.2–2.5 |
| **3. Routing** | | |
| 3.1 Route groups | S | Start any time |
| 3.2 Routing rules | L | 2.6, 3.1 |
| **4. Screens** | | |
| 4.1 Shared look and form pieces | L | Start any time |
| 4.2 Landing and Login | M | 3.2, 4.1 |
| 4.3 Register and Welcome | L | 4.2 |
| 4.4 Home | S | 3.2, 4.1 |
| 4.5 Create Admin Account | M | 3.2, 4.1 |
| 4.6 Contact step | M | 2.4, 4.4 |
| 4.7 Invitation screens | L | 2.5, 4.4 |
| **5. Final check** | S | Everything |

## Steps

### 1. Database

Each step is a migration with pgTAP tests in `supabase/tests/database/`, done when `npm run test:db` passes locally and in CI.

**1.1 Account tables · Done.** `profiles`, `consents`, their enums, `set_updated_at()`, and RLS turned on.

**1.2 Sign-up trigger · Done.** `handle_new_user()` creates the profile and consent from the sign-up's metadata, for farms and community members only.

**1.3 Profile and consent access rules**
- Users read only their own profile and consents, and can update only their own `name`. No other client access.
- Check constraints so a name or consent version can't be blank.
- Tests: own rows only, no role changes, nothing for anonymous users, and deleting a login deletes its profile and consents.

**1.4 Farms table and access rules**
- The `farms` table: one per profile, deleted with it, and `farm_name` can't be blank.
- Farm users can create their own farm (name and contact fields only), read it, and update its editable fields. `listed_status`, `approval_status`, and `setup_at` stay server-controlled.
- Tests: only farm users can create a farm, one each, for themselves; they can't change approval or listing; they reach only their own farm.

**1.5 First administrator**
- `admin_exists()`, which anyone can call and which returns only true or false.
- The trigger accepts `admin` only while no admin exists, checked under a lock. No consent for admins.
- The last admin can't be deleted or demoted.
- Also check by hand that two simultaneous sign-ups produce only one admin.

**1.6 Invitations**
- The server-only `invitations` table, `prepare_invitation()`, `complete_invitation()`, and `invitation_pending()` ([api.md §6.10–6.11](../api.md)).
- The trigger takes an invitee's role and name from their pending invitation, with no consent.
- In `config.toml`: `otp_expiry = 86400` (24-hour links); the accept-invite address in `additional_redirect_urls` (otherwise Supabase silently redirects to the Site URL); and `site_url` set to the web dev server.
- Tests: role and name come from the invitation; duplicates are rejected and expired invitations can be re-sent; app users can't touch the table.

**1.7 Local development setup**
- In `config.toml`: `minimum_password_length = 8`; email confirmation stays off.
- `seed.sql`: an admin, a reviewer, a community member, and two farm accounts (one with a farm, one without), sharing a local-only password. List them in `docs/dev-env-setup.md`, with the `--no-seed` note below.
- A `db:types` script that writes `src/types/database.ts`. Regenerate it after every migration.
- Done when every seeded account can sign in and `npm run typecheck` passes.

### 2. Services

Code in `src/services/`, the only place that talks to Supabase. Each step is done when its unit tests (using the fake client) pass.

**2.1 Service foundations.** `errors.ts`, with the `AppError` model from [api.md §2.2](../api.md): wrong credentials → `VALIDATION_FAILED`, email taken → `CONFLICT`, network failure → `UNAVAILABLE`, anything else → `UNKNOWN`. No internal details in messages. Plus a fake Supabase client for tests.

**2.2 Auth service.** `signUp`, `signIn`, `signOut`, `getSession`, `onAuthChange`, and `adminExists`.

**2.3 Profile service.** `getCurrentProfile()` returns `{ id, name, role }`. A missing profile is an explicit error.

**2.4 Farm service.** `getMyFarm()` (the farm, or nothing) and `createFarm()`. A retry returns the existing farm.

**2.5 Invitations backend**
- The `invite-user` Edge Function ([api.md §6.10](../api.md)).
- `invitationService`: send an invitation, read the invitation link, accept it, and check whether one is pending.
- Set up running and testing Edge Functions locally and in CI; none exists yet.
- Done when the seeded admin gets an invitation link that opens the accept screen.

**2.6 Signed-in state.** A `useAuth()` hook exposing: the status (loading, signed out, signed in), session, and profile; whether a farm user has a farm; whether an admin exists; whether an invitation is still pending; and a "just signed up" flag. It stays loading until everything has loaded. Signing out clears private data.

### 3. Routing

Routing is for convenience; the database rules are what protect data.

| State | Lands on | Can also reach |
|---|---|---|
| Loading | Loading fallback | |
| Signed out, no admin yet | Create Admin Account | |
| Signed out | Landing | Register, Login, Accept invitation, Disclosures |
| Arrived from an invitation link, no password yet | Accept invitation | |
| Just signed up | Welcome | Contact step (farms) or Home |
| Farm with no farm row | Contact step | |
| Everyone else | Home | Admin screens (admins only) |

**3.1 Route groups.** Stub screens in Expo Router groups:

```
src/app/
  _layout.tsx      signed-in state, theme, and the routing rules
  (public)/        landing (/), register, login, accept-invite, create-admin, disclosures
  (farm-setup)/    farm welcome, contact
  (app)/           home (/home), community welcome
    (admin)/       invite
```

**3.2 Routing rules**
- Apply the table with `Stack.Protected` guards in the root layout.
- Welcome appears only right after sign-up, using the "just signed up" flag.
- On the web build's pre-render there's no saved session, so treat it as loading, not signed out.
- Tests for every row of the table (`expo-router/testing-library`).

### 4. Screens

Follow [ui-spec.md](../design/ui-spec.md) §7: don't invent screens, fields, or copy. Mark anything undesigned `TODO(design)` and use the §8 fallbacks.

**4.1 Shared look and form pieces.** Color tokens; a text field (with a locked version); a primary button; a consent checkbox; an error box; a loading fallback; auth and farm page shells; the setup stepper; and a modal.

**4.2 Landing and Login.** Landing's three buttons. One Login for all roles, showing the designed wrong-password message. Hide "Forgot password?".

**4.3 Register and Welcome**
- One form for both roles: name, email, password, confirm password, and consent. It sends `2026-10-v1` from `src/constants/consent.ts`.
- The designed validation messages; the button stays disabled until the form is valid.
- Welcome screens: the farm one goes to the Contact step, the community one to Home.
- A placeholder Pilot Program Disclosures screen for the consent link.

**4.4 Home (GLE-103).** Implemented at `/home` and temporarily at `/` after the first-run setup check: placeholder text plus "Signed in as {name} ({role})", sign-out, and the admin-only `Invite user` button. Invitations are disabled until GLE-106 provides the destination. A local `useHomeAccount()` bridge loads the profile through services, handles restored/absent sessions, clears profile data on sign-out, and provides loading and retry states. Replace the bridge with shared signed-in state (2.6) when available; onboarding and invitation routing guards (3.2) remain pending. Screen tests cover roles, sign-out success/failure, profile retry, and stale responses. Device/browser verification with a real session remains pending.

**4.5 Create Admin Account (GLE-104).** Implemented at `/create-admin`: name, email, password, confirm password, a password visibility toggle, and the locked Administrator chip. No consent. `/` checks the initial auth session and `adminExists()` before routing signed-out users to setup. Signed-in users cannot use setup; when an admin already exists, setup returns to `/` (the temporary placeholder landing until 4.2). Availability errors fail closed and offer retry. Submission rechecks availability, calls the typed auth service, and routes to `/home` when a session is returned. If another request creates the admin first, setup displays an error with a Continue action back to `/`. The existing database lock remains authoritative. Screen and hook tests cover validation, routing decisions, failures, duplicate submission, and losing the signup race. The full routing table in 3.2 remains pending, as do manual browser/device and simultaneous-request checks.

**4.6 Contact step.** Farm name (required), plus contact person, phone, and email. `NEXT STEP →` creates the farm, then goes to Home. Hide `Back` on step 1. Add a provisional "Sign out" link.

**4.7 Invitation screens**
- **Invite user** (Flow 14): a modal with email, role, and a name field until the UI team decides where the name goes. For now, "Invite Sent!" shows the invitation link to copy (`TODO(design)`).
- **Accept invitation** (Flow 4): an "invalid or expired link" state; otherwise locked name and email, a password field, and `ACTIVATE ACCOUNT`, which goes to Home.
- Test both in the browser.

### 5. Final check

By hand:
- Register a farm and a community member, going through Welcome and the Contact step.
- Sign out, sign back in, and restart the app.
- Sign in as each seeded account.
- Send and accept an invitation.
- Create the first admin after `--no-seed`.

Then `npm run verify` and CI pass. Update `docs/dev-env-setup.md`, the README, and this plan's status.

## Open items for others

- **UI team:**
  - Where sign-out should live (4.6).
  - Where the invitee's name is entered. We suggest the invite modal, because the profile is created when the invitation is sent (4.7).
  - Update the prototype: the farm register name field, and the 24-hour invitation text.
  - Design how "Invite Sent!" shows the invitation link to copy, until invitations are emailed (4.7).
- **Client:** the Pilot Program Disclosures text. When it arrives, replace the placeholder and change the consent version before real pilot sign-ups.

## Notes

- The seed creates an admin, so Create Admin Account only appears after `npx supabase db reset --no-seed`.
- Test invitation links in the browser. Invitation links sign in whoever opens them: never log them. Once invitations are emailed, local emails land in Mailpit at http://127.0.0.1:54324.
- Logins created without sign-up metadata fail, including Studio's "Add user".
- React Native Testing Library 14's `render` is async: `await render(...)`.
- The Figma prototype isn't accessible to Claude yet (it needs editor access), and `screens.md` isn't in the repo.
