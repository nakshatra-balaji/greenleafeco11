# Implementation Plan: Sign-Up and Sign-In (Completed)

> **✅ COMPLETED.** This plan is finished. This document is kept as a historical record and is no longer being worked on. Every step (1.1–4.7) is merged into `main` (PRs #9–#13). The rest of farm setup (Location, Products, Profile) came in PR #14; see [Farm setup extension](#farm-setup-extension-2026-10-30) at the end. Remaining work continues in [farm-registration-plan.md](farm-registration-plan.md).
>
> The hand-run final check (step 5) wasn't done as a separate step. Each screen was checked by hand as it was built, and the full run-through is carried into the farm registration plan's final check.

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
- Consent version `consent-disclosures-v1`, with the text in [consent-disclosures.md](../design/consent-disclosures.md). Its contact address and withdrawal details are still placeholders.

**Out of scope:** farm setup after the Contact step; password reset; real role home screens; audit logging; admins changing roles; listing or revoking invitations; an email provider (tracked in [dependencies.md](../dependencies.md)).

## Overview

Sizes: **S** about half a day, **M** one to two days, **L** two to three days. Every step includes its own tests.

| Step | Size | Needs |
|---|---|---|
| **1. Database** | | |
| 1.1 Account tables | M | Done |
| 1.2 Sign-up trigger | M | Done |
| 1.3 Profile and consent access rules | M | Done |
| 1.4 Farms table and access rules | L | Done |
| 1.5 First administrator | M | Done |
| 1.6 Invitations | M | Done |
| 1.7 Local development setup | M | Done |
| **2. Services** | | |
| 2.1 Service foundations | M | Done |
| 2.2 Auth service | M | Done |
| 2.3 Profile service | S | Done |
| 2.4 Farm service | M | Done |
| 2.5 Invitations backend | L | Done |
| 2.6 Signed-in state | M | Done |
| **3. Routing** | | |
| 3.1 Route groups | S | Done |
| 3.2 Routing rules | L | Done |
| **4. Screens** | | |
| 4.1 Shared look and form pieces | L | Done |
| 4.2 Landing and Login | M | Done |
| 4.3 Register and Welcome | L | Done |
| 4.4 Home | S | Done |
| 4.5 Create Admin Account | M | Done |
| 4.6 Contact step | M | Done |
| 4.7 Invitation screens | L | Done |
| **5. Final check** | S | Carried into the farm registration plan |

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

**3.1 Route groups.** Screens live in Expo Router groups:

```
src/app/
  _layout.tsx      signed-in state, theme, and the routing rules
  (public)/        landing (/, the role-selection screen), register, login, accept-invite, create-admin, disclosures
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

**4.2 Landing and Login.** Landing is the role-selection screen, with three cards ([ui-spec.md](../design/ui-spec.md) §4.4): administrator registration is not shown, and the Reviewer card is disabled until 4.7. First-run administrator setup is accessed directly at `/create-admin` only while no admin exists. It is the signed-out landing at `/`. One Login for all roles, showing the designed wrong-password message. Hide "Forgot password?".

**4.3 Register and Welcome**
- One form for both roles: name, email, password, confirm password, and consent. It sends `consent-disclosures-v1` from `src/constants/consent.ts`.
- The designed validation messages; the button stays disabled until the form is valid.
- Welcome screens: the farm one goes to the Contact step, the community one to Home.
- The consent checkbox and a Disclosures screen showing the role's text from [consent-disclosures.md](../design/consent-disclosures.md).

**4.4 Home.** Placeholder text plus "Signed in as {name} ({role})", sign-out, and the admin-only `Invite user` button.

**4.5 Create Admin Account.** Flow 5: name, email, password, confirm password, and the locked Administrator chip. No consent. The screen checks `adminExists()` when it opens and returns to Landing if an admin exists. If sign-up fails and an admin now exists, someone else became admin first: show the sign-up trigger's "An administrator already exists." message, lock the form, and offer `← Back` to Landing (`TODO(design)`).

**4.6 Contact step.** Farm name (required), plus contact person, phone, and email. `NEXT STEP →` creates the farm, then goes to Home. Hide `Back` on step 1. Add a provisional "Sign out" link. Built from the prototype's `setup-step1-contact` frames, with the 1–4 step indicator. Contact person and email start from the account. Only the farm name is required; phone and email are checked if given. The button keeps the designed `Next Step →`, though it goes to Home until the Location step exists.

**4.7 Invitation screens**
- **Invite user** (Flow 14): a modal with email, role, and a name field until the UI team decides where the name goes. For now, "Invite Sent!" shows the invitation link to copy (`TODO(design)`). Copying uses `expo-clipboard`, so it works on phones too.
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
  - The Contact step's validation messages ("Farm name is required", "Please enter a valid phone number") and its `Next Step →` label, which goes to Home until step 2 exists (4.6). The "invalid or expired link" state on Accept invitation (4.7), and the "someone else became admin first" state on Create Admin Account (4.5).
  - The prototype fixes in [ui-spec.md](../design/ui-spec.md) §9 (items 8–10): the account form field styles, contrast, and button label case.
- **Client:** approve the [consent disclosures](../design/consent-disclosures.md) (the community member text is a draft), and supply the contact address and withdrawal/retention details. Change the consent version if the text changes before real pilot sign-ups.

## Notes

- The seed creates an admin, so Create Admin Account only appears after `npx supabase db reset --no-seed`.
- Test invitation links in the browser. Invitation links sign in whoever opens them: never log them. Once invitations are emailed, local emails land in Mailpit at http://127.0.0.1:54324.
- Logins created without sign-up metadata fail, including Studio's "Add user".
- React Native Testing Library 14's `render` is async: `await render(...)`.
- `screens.md` isn't in the repo.

## Farm setup extension (2026-10-30)

The original Contact-only scope above is superseded for farm setup by [API §6.1](../api.md#61-onboarding). Contact now continues to Location, Products, and Profile. `produce_selections` stores operating categories and custom names independently of token products; `complete_farm_setup` validates completion and controls `setup_at`. The optional map pin was deferred here; the [farm map plan](farm-map-plan.md) adds it (2026-12-02). Completion opens the shared Home placeholder.
