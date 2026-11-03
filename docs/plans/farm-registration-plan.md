# Implementation Plan: Farm Registration and Role Homes

**Status:** In progress. Farm setup is done (GLE-105, PR #14) and routing is partly done (3.1 and the launch fix). Still to do: the seed data, name editing, role homes and their routing, the farm dashboard, Farm settings, and the final check. Branch: `finishing-registration`.

## Goal

Finish user story 1A (farmer registration): a farm completes setup and can view and update its farm profile afterwards. After registering, a farm goes through setup, lands on its own dashboard, and can edit its details from Farm settings. Leaving setup partway and coming back resumes at the right step.

Give every other role its own home to land on after signing up or signing in, replacing the shared placeholder Home: community members (story 1B), reviewers, and administrators (story 1C). Each can view and edit their account name there.

## Decisions

The rules behind these are in [data-model.md](../data-model.md) (`farms`), [api.md](../api.md) §3 and §6.1, and the Figma prototype's `setup-step` and `farm-dashboard` frames.

- **Setup steps: Contact, Location, Products, Profile**, as built in GLE-105. Products saves `produce_selections` on the farm: categories and custom produce names, not priced token products ([api.md](../api.md) §6.1). *Whether to keep the Products step is with the team.*
- **No map pin** on the Location step (team decision, 2026-10-28).
- **State / Region** is a dropdown of US states.
- **Street, city, state, and ZIP are all required** to finish setup. The database enforces this.
- **Finishing setup** calls `complete_farm_setup()`, which checks the location and selections, saves the bio, and sets `setup_at`. A farm with no farm row, or with no `setup_at`, is still in setup.
- **Resuming setup:** no farm opens Contact; an incomplete address opens Location; no selections opens Products; otherwise Profile.
- **Where the app opens** ([api.md](../api.md) §3): first-admin setup while no administrator exists; role selection when signed out; otherwise the person's home, or their remaining setup step. Signed-in users never see role selection.
- **Farm dashboard** shows the designed header, badge row (all unearned), and the Evidence status and volunteer sections as empty states. The `+ Submit evidence` and `+ Post a volunteer opportunity` buttons are left out until those features exist.
- **Farm settings** is where a farm views and edits its details and account name, and signs out. It isn't designed (`TODO(design)`), so it reuses the setup step forms.
- **Role homes.** Community members, reviewers, and administrators each get a small home in place of the shared Home: their role's page header, "Welcome, {name}", an account section to edit their name and sign out, and, for administrators, `Invite user`. They're where Community Welcome, Create Admin Account, and Accept Invitation lead.
  - Reviewers and administrators use the staff page look from [ui-spec.md](../design/ui-spec.md) §1 (grey-blue background; logo, "Green Leaf", and a `REVIEWER` or `ADMIN` tag). Their designed screens (`reviewer-home`, `admin-dashboard`) need the review and criteria features, so only the header is used for now.
  - Community members use the public look. Their home isn't designed at all (user-flows Flow 2), so it's a placeholder (`TODO(design)`).

**Out of scope:** priced products (token exchange); the map pin; the public farm listing (`public_farms`, with farm discovery, Feature 5); evidence, badges, and volunteering; real Badges tab content; the content of the designed reviewer and admin screens (queue, dashboard stats, user management).

## Overview

Sizes: **S** about half a day, **M** one to two days, **L** two to three days. Every step includes its own tests.

| Step | Size | Needs |
|---|---|---|
| **1. Database** | | |
| 1.1 Finishing setup | S | Done (GLE-105) |
| 1.2 Seed data | S | 1.1 |
| **2. Services** | | |
| 2.1 Farm service | S | Done (GLE-105) |
| 2.2 Profile service | S | Start any time |
| 2.3 Signed-in state | S | Done |
| **3. Routing** | | |
| 3.1 Resuming setup and opening the app | M | Done (GLE-105, plus the launch fix) |
| 3.2 Role homes | M | 3.1 |
| **4. Screens** | | |
| 4.1 Shared pieces | M | Partly done (GLE-105) |
| 4.2 Setup steps | M | Done (GLE-105) |
| 4.3 Farm dashboard | M | 3.2, 4.1 |
| 4.4 Farm settings | M | 2.2, 3.2, 4.1 |
| 4.5 Badges tab | S | 3.2 |
| 4.6 Community, reviewer, and admin homes | M | 2.2, 3.2, 4.1 |
| **5. Docs and final check** | S | Everything |

## Steps

### 1. Database

Each step is a migration with pgTAP tests in `supabase/tests/database/`, done when `npm run test:db` passes locally and in CI.

**1.1 Finishing setup · Done (GLE-105).** `complete_farm_setup(p_description)` and `farms.produce_selections`, in `20261030200000_farm_setup.sql`, with `farm_setup.test.sql`.

**1.2 Seed data**
- Fern Valley Farm gets a full address, selections, and `setup_at`, so it lands on the dashboard. Today it lands in setup at Location.
- Add a farm that's partway through setup (has a farm, no address), to test resuming at Location.
- Update the test accounts list in [dev-env-setup.md](../dev-env-setup.md#test-accounts).

### 2. Services

Each step is a typed module in `src/services/` with Jest tests using the fake Supabase client.

**2.1 Farm service · Done (GLE-105).** `updateContact()`, `updateFarm()`, `saveLocation()`, `saveProduce()`, and `completeSetup()`. Farm settings reuses these.

**2.2 Profile service.** `updateMyName()`, for Farm settings and the role homes.

**2.3 Signed-in state · Done.** The farm row (including `setup_at`) is already in the signed-in state; setup screens derive the resume step from it.

### 3. Routing

**3.1 Resuming setup and opening the app · Done.**
- GLE-105: the `(farm-setup)` group stays open until `setup_at` is set, and Contact sends a returning farm on to its resume step.
- The launch fix on this branch (2026-11-03): first run opens first-admin setup, and a saved session opens the person's home or remaining setup step instead of role selection.
- Tests in `routing-rules.test.tsx` and `startup-route.test.tsx`.

**3.2 Role homes**
- A farm with setup finished lands on a tab layout: Home (the dashboard), Badges, and Farm settings.
- Community members, reviewers, and administrators land on their own home at `/home`. Invite User stays admin-only.
- The shared placeholder Home is removed. Profile's `FINISH SETUP` opens the farm dashboard instead.
- Tests: each role lands on its own home and can't reach another role's; farms reach the tabs.

### 4. Screens

Follow [ui-spec.md](../design/ui-spec.md) §7: don't invent screens, fields, or copy. Mark anything undesigned `TODO(design)` and use the §8 fallbacks.

**4.1 Shared pieces**
- Done (GLE-105 and earlier):
  - `SetupSteps`;
  - the setup page and footer (`FarmSetupPage`);
  - the US-state picker on Location.
- To do:
  - A dropdown, taken out of Invite User's role picker and Location's state picker, so both use one.
  - A farm card (logo, name, city and state, selections, empty badge circles), taken out of Profile's preview, which farm discovery will reuse later.
  - The farm tab bar: Home, Badges, and Farm settings, with icons.
  - The page header with a role tag (`FARMER`, `REVIEWER`, `ADMIN`), shared by the farm dashboard and the staff homes.
  - An account section: the account name with an edit control, and Sign out. Used by Farm settings and the role homes.

**4.2 Setup steps · Done (GLE-105).** Contact, Location, Products, and Profile, each saving on `Next Step →`, with `← Back` to edit earlier steps.

**4.3 Farm dashboard**
- The header with the `FARMER` tag, "Welcome, {farm name}", and the six badge circles, all unearned.
- "Evidence status" and "Your volunteer opportunities", each with an empty-state line (§8) and no buttons.
- The badge labels come from the design until criteria are defined (ui-spec §9).

**4.4 Farm settings**
- View and edit the farm's contact, address, selections, and description, reusing the setup step fields and the existing farm service.
- Edit the account name.
- Sign out.
- `TODO(design)`.

**4.5 Badges tab.** Placeholder text until badges exist.

**4.6 Community, reviewer, and admin homes**
- **Community member:** the public look, "Welcome, {name}", a placeholder line, and the account section. `TODO(design)`.
- **Reviewer:** the staff look with the `REVIEWER` tag, "Welcome, {name}", a placeholder line in place of the review queue, and the account section.
- **Administrator:** the staff look with the `ADMIN` tag, "Welcome, {name}", `Invite user`, and the account section.
- Tests: each home shows its role's content; editing the name saves it; Invite user shows only for administrators.

### 5. Docs and final check

**Spec updates**, in the same branch:
- Done: api.md §3, ui-spec §4.4, and dev-env-setup for where the app opens (2026-11-03). GLE-105 already updated api.md §6.1 for the setup steps.
- To do:
  - user-flows Flows 1–5: where each role lands after signing up, finishing setup, signing in, or accepting an invitation;
  - the open items below.

**By hand:**
- Register a farm and go through Welcome, Contact, Location, Products, and Profile to the dashboard.
- Leave setup at Location, restart the app, and confirm it resumes at Location.
- Edit the farm and account name from Farm settings, then sign out.
- Register a community member, accept an invitation as a reviewer, and create the first admin after `--no-seed`: each lands on its own home, can edit its name, and can sign out.
- Sign in as each seeded account, and restart the app signed in: each opens on its home.
- Send and accept an invitation (carried over from [auth-implementation-plan.md](auth-implementation-plan.md) step 5).

Then `npm run verify` and CI pass. Update this plan's status.

## Open items for others

- **Team:** keep or drop the Products step. It was built in GLE-105 after the plan had dropped it; it stores selections, not priced products.
- **UI team:**
  - Remove the map pin from the Location step in the prototype.
  - Design Farm settings and the Badges tab.
  - Design the dashboard's empty states for evidence and volunteering.
  - Design the community member home. Community Welcome promises volunteer browsing, badge verification, and token tracking, but only verification is designed.
  - Confirm the account section (edit name, sign out) for every role, and where sign-out lives.
- **nakshab10:** this branch changes GLE-105's routing so that saved sessions open the person's home, not role selection, and first run opens first-admin setup (commit `0c9e53a`).
- **Data model:** `products.farm_id` blocks deletion (`on delete restrict`), but deleting a profile deletes its farm. Once a farm has products, deleting the account would fail. Fix this when products are built.

## Notes

- After 1.2, Fern Valley Farm (`farm@greenleaf.test`) is the seeded farm with setup finished. Until then it lands in setup.
- The dashboard's badge row has six labels from the prototype; they need to match the criteria names once those are defined.
- To apply new migrations without clearing local accounts: `npx supabase migration up --local`.
