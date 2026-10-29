# Implementation Plan: Farm Registration and Role Homes

**Status:** Not started. Branch: `finishing-registration`.

## Goal

Finish user story 1A (farmer registration): a farm completes setup and can view and update its farm profile afterwards. After registering, a farm goes through setup (Contact, Location, Profile), lands on its own dashboard, and can edit its details from Farm settings. Leaving setup partway and coming back resumes at the right step.

Give every other role its own home to land on after signing up or signing in, replacing the shared placeholder Home: community members (story 1B), reviewers, and administrators (story 1C). Each can view and edit their account name there.

## Decisions

The rules behind these are in [data-model.md](../data-model.md) (`farms`), [api.md](../api.md) §6.1, and the Figma prototype's `setup-step` and `farm-dashboard` frames.

- **Three setup steps: Contact, Location, Profile.** The prototype's Products step is dropped for now. Products need token values ([data-model.md](../data-model.md#products)), which belong with the token-exchange work, not setup.
- **No map pin** on the Location step (team decision, 2026-10-28).
- **State / Region** is a dropdown of US states.
- **City and state are required** on Location, because they're the farm's public location. Street and ZIP are optional. *Assumption, to confirm with the UI team.*
- **Finishing setup sets `setup_at`** through a database function, because users can't write that column directly. A farm with no farm row, or with no `setup_at`, is still in setup.
- **Resuming setup:** no farm opens Contact; a missing city or state opens Location; otherwise Profile.
- **Farm dashboard** shows the designed header, badge row (all unearned), and the Evidence status and volunteer sections as empty states. The `+ Submit evidence` and `+ Post a volunteer opportunity` buttons are left out until those features exist.
- **Farm settings** is where a farm views and edits its details and account name, and signs out. It isn't designed (`TODO(design)`), so it reuses the setup step forms.
- **Role homes.** Community members, reviewers, and administrators each get a small home in place of the shared Home: their role's page header, "Welcome, {name}", an account section to edit their name and sign out, and, for administrators, `Invite user`. They're where Community Welcome, Create Admin Account, and Accept Invitation lead.
  - Reviewers and administrators use the staff page look from [ui-spec.md](../design/ui-spec.md) §1 (grey-blue background; logo, "Green Leaf", and a `REVIEWER` or `ADMIN` tag). Their designed screens (`reviewer-home`, `admin-dashboard`) need the review and criteria features, so only the header is used for now.
  - Community members use the public look. Their home isn't designed at all (user-flows Flow 2), so it's a placeholder (`TODO(design)`).

**Out of scope:** products and the Products step; the map pin; the public farm listing (`public_farms`, with farm discovery, Feature 5); evidence, badges, and volunteering; real Badges tab content; the content of the designed reviewer and admin screens (queue, dashboard stats, user management).

## Overview

Sizes: **S** about half a day, **M** one to two days, **L** two to three days. Every step includes its own tests.

| Step | Size | Needs |
|---|---|---|
| **1. Database** | | |
| 1.1 Finishing setup | S | Start any time |
| 1.2 Seed data | S | 1.1 |
| **2. Services** | | |
| 2.1 Farm service | S | 1.1 |
| 2.2 Profile service | S | Start any time |
| 2.3 Signed-in state | S | 2.1 |
| **3. Routing** | | |
| 3.1 Resuming setup | M | 2.3 |
| 3.2 Role homes | M | 3.1 |
| **4. Screens** | | |
| 4.1 Shared pieces | M | Start any time |
| 4.2 Contact step update | S | 3.1, 4.1 |
| 4.3 Location step | M | 2.1, 4.1 |
| 4.4 Profile step | M | 2.1, 4.1 |
| 4.5 Farm dashboard | M | 3.2, 4.1 |
| 4.6 Farm settings | M | 2.1, 2.2, 3.2, 4.3 |
| 4.7 Badges tab | S | 3.2 |
| 4.8 Community, reviewer, and admin homes | M | 2.2, 3.2, 4.1 |
| **5. Docs and final check** | S | Everything |

## Steps

### 1. Database

Each step is a migration with pgTAP tests in `supabase/tests/database/`, done when `npm run test:db` passes locally and in CI.

**1.1 Finishing setup**
- `finish_farm_setup()`, callable by signed-in users: sets `setup_at` on the caller's own farm.
- Rejects a farm without a name, city, or state. Calling it again after success changes nothing.
- Tests: own farm only, missing fields rejected, nothing for other roles or anonymous users, repeat calls safe. Run `npm run db:types` afterwards.

**1.2 Seed data**
- Fern Valley Farm gets an address and `setup_at`, so it lands on the dashboard.
- Add a farm that's partway through setup (has a farm, no city or state), to test resuming at Location.
- Update the test accounts list in [dev-env-setup.md](../dev-env-setup.md#test-accounts).

### 2. Services

Each step is a typed module in `src/services/` with Jest tests using the fake Supabase client.

**2.1 Farm service.** `updateMyFarm()` for the editable fields (contact, address, description) and `finishSetup()`. Errors map to the app's error model.

**2.2 Profile service.** `updateMyName()`, for Farm settings and the role homes.

**2.3 Signed-in state.** Expose whether setup is finished and which step to resume at, derived from the farm row.

### 3. Routing

**3.1 Resuming setup**
- The `(farm-setup)` group holds Welcome, Contact, Location, and Profile, and stays open until `setup_at` is set.
- A farm opening the app resumes at its step (see Decisions). It can go back to earlier steps, but not skip ahead.
- Tests: each resume case, plus the existing routing tests.

**3.2 Role homes**
- A farm with setup finished lands on a tab layout: Home (the dashboard), Badges, and Farm settings.
- Community members, reviewers, and administrators land on their own home at `/home`. Invite User stays admin-only.
- The shared placeholder Home is removed.
- Tests: each role lands on its own home and can't reach another role's; farms reach the tabs.

### 4. Screens

Follow [ui-spec.md](../design/ui-spec.md) §7: don't invent screens, fields, or copy. Mark anything undesigned `TODO(design)` and use the §8 fallbacks.

**4.1 Shared pieces**
- `SetupSteps` with three steps.
- A dropdown, taken out of Invite User's role picker.
- A multi-line text field.
- The setup footer: `← Back` on the left, the next button on the right.
- A farm card (logo, name, city and state, empty badge circles), which farm discovery will reuse later.
- The farm tab bar: Home, Badges, and Farm settings, with icons.
- The page header with a role tag (`FARMER`, `REVIEWER`, `ADMIN`), shared by the farm dashboard and the staff homes.
- An account section: the account name with an edit control, and Sign out. Used by Farm settings and the role homes.

**4.2 Contact step update.** `Next Step →` now goes to Location instead of Home.

**4.3 Location step.** Street Address, City, State / Region (US states), and ZIP / Postal Code, as designed without the map pin. `Next Step →` saves the address; `← Back` returns to Contact.

**4.4 Profile step.** The public farm card preview, "Short Bio / Description", and `FINISH SETUP →`, which saves the bio, calls `finishSetup()`, and opens the dashboard. Without the Products step, the card shows no product tags.

**4.5 Farm dashboard**
- The header with the `FARMER` tag, "Welcome, {farm name}", and the six badge circles, all unearned.
- "Evidence status" and "Your volunteer opportunities", each with an empty-state line (§8) and no buttons.
- The badge labels come from the design until criteria are defined (ui-spec §9).

**4.6 Farm settings**
- View and edit the farm's contact, address, and description, reusing the setup step fields.
- Edit the account name.
- Sign out.
- `TODO(design)`.

**4.7 Badges tab.** Placeholder text until badges exist.

**4.8 Community, reviewer, and admin homes**
- **Community member:** the public look, "Welcome, {name}", a placeholder line, and the account section. `TODO(design)`.
- **Reviewer:** the staff look with the `REVIEWER` tag, "Welcome, {name}", a placeholder line in place of the review queue, and the account section.
- **Administrator:** the staff look with the `ADMIN` tag, "Welcome, {name}", `Invite user`, and the account section.
- Tests: each home shows its role's content; editing the name saves it; Invite user shows only for administrators.

### 5. Docs and final check

**Spec updates**, in the same branch:
- api.md §6.1: three setup steps, and `finish_farm_setup()`.
- user-flows Flows 2–5: where each role lands after signing up, signing in, or accepting an invitation.
- ui-spec §3.9 (Stepper): three steps; and the farm card without product tags for now.
- user-flows Flow 1: setup without Products, landing on the dashboard.
- The open items below.

**By hand:**
- Register a farm and go through Welcome, Contact, Location, and Profile to the dashboard.
- Leave setup at Location, restart the app, and confirm it resumes at Location.
- Edit the farm and account name from Farm settings, then sign out.
- Register a community member, accept an invitation as a reviewer, and create the first admin: each lands on its own home, can edit its name, and can sign out.
- Sign in as each seeded account.
- The checks carried over from [auth-implementation-plan.md](auth-implementation-plan.md) step 5:
  - sign out, sign back in, and restart the app;
  - send and accept an invitation;
  - create the first admin after `--no-seed`.

Then `npm run verify` and CI pass. Update this plan's status.

## Open items for others

- **UI team:**
  - Remove the Products step from the prototype, and the product tags from the farm card preview.
  - Remove the map pin from the Location step.
  - Confirm which Location fields are required (assumed: city and state).
  - Design Farm settings and the Badges tab.
  - Design the dashboard's empty states for evidence and volunteering.
  - Design the community member home. Community Welcome promises volunteer browsing, badge verification, and token tracking, but only verification is designed.
  - Confirm the account section (edit name, sign out) for every role, and where sign-out lives.
- **Data model:** `products.farm_id` blocks deletion (`on delete restrict`), but deleting a profile deletes its farm. Once a farm has products, deleting the account would fail. Fix this when products are built.

## Notes

- Fern Valley Farm (`farm@greenleaf.test`) is the seeded farm with setup finished.
- The dashboard's badge row has six labels from the prototype; they need to match the criteria names once those are defined.
