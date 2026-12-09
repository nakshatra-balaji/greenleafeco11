# Implementation Plan: Farm Registration and Role Homes

**Status:** Done (updated 2026-11-30): CI, the last item below, now runs on pull requests to `main`, such as PR #51 (2026-11-18). The note below is as of 2026-11-04.

**Earlier status:** Nearly done (2026-11-04). The database, services, routing, setup steps, farm dashboard with products, Farm settings, Badges tab, and role homes are built. The farm dashboard and its tabs came from PRs #16–18, and the role homes from GLE-114. The specs and user flows are updated, and the by-hand checks are done (2026-11-04). Still to do: CI on a pull request to main. Name editing is deferred (see Decisions), and the shared dropdown and farm card move to later work (2026-11-04). Branch: `finishing-registration`.

## Goal

Finish user story 1A (farmer registration): a farm completes setup and can view and update its farm profile afterwards. After registering, a farm goes through setup, lands on its own dashboard, and can edit its details from Farm settings. Leaving setup partway and coming back resumes at the right step.

Give every other role its own home to land on after signing up or signing in, replacing the shared placeholder Home: community members (story 1B), reviewers, and administrators (story 1C). Each can view and edit their account name there.

## Decisions

The rules behind these are in [data-model.md](../data-model.md) (`farms`, `products`), [api.md](../api.md) §3 and §6.1, and the Figma prototype's `setup-step` and `farm-dashboard` frames.

- **Setup steps: Contact, Location, Profile** (team decision, 2026-11-03). GLE-105's Products step is removed from setup.
- **Products live on the farm dashboard**, as the priced `products` from [data-model.md](../data-model.md#products): name, category, and token value (the number of the farm's tokens it can be exchanged for). A farm adds, edits, and removes its own products there.
- **Product categories:** Vegetables, Fruits, Grains, Dairy, Eggs, Honey, Herbs, Flowers, Meat, Poultry, and Other (the prototype's chips, plus Other for anything else, such as maple syrup). This fills in the placeholder `product_category` enum.
- **`produce_selections` is dropped.** GLE-105's unpriced list is replaced by products; the farm card's tags come from the categories of the farm's products. No real pilot data exists yet.
- **No map pin** on the Location step (team decision, 2026-10-28). Superseded on 2026-12-02: the [farm map plan](farm-map-plan.md) adds an optional pin after Location saves.
- **State / Region** is a dropdown of US states.
- **Street, city, state, and ZIP are all required** to finish setup. The database enforces this.
- **Finishing setup** calls `complete_farm_setup()`, which checks the location, saves the bio, and sets `setup_at`. It no longer requires selections. A farm with no farm row, or with no `setup_at`, is still in setup.
- **Resuming setup:** no farm opens Contact; an incomplete address opens Location; otherwise Profile.
- **Where the app opens** ([api.md](../api.md) §3): first-admin setup while no administrator exists; role selection when signed out; otherwise the person's home, or their remaining setup step. Signed-in users never see role selection.
- **Farm dashboard** shows the designed header, badge row (all unearned), and the Evidence status and volunteer sections as empty states. The `+ Submit evidence` and `+ Post a volunteer opportunity` buttons stay, opening the preview forms from PR #16, which save nothing (decision, 2026-11-04).
- **Farm settings** shows only what the farm record stores: contact details, address, and bio, saved together (decision, 2026-11-04). The wireframe's land area units and notification switches are left out, since nothing stores them. Sign out stays at the bottom of the tab.
- **Every role uses a bottom tab bar**, as in the Figma home frames (team decision, 2026-11-04; ui-spec §3.8).
- **Account names aren't editable yet** (decision, 2026-11-04). The role homes keep Sign out at the bottom with no account section, as built in GLE-114. `updateMyName()` (2.2) is ready for when name editing is designed.
- **Role homes.** Community members, reviewers, and administrators each get a small home in place of the shared Home: their role's page header, "Welcome, {name}", an account section to edit their name and sign out, and, for administrators, `Invite user`. They're where Community Welcome, Create Admin Account, and Accept Invitation lead.
  - Reviewers and administrators use the staff page look from [ui-spec.md](../design/ui-spec.md) §1 (grey-blue background; logo, "Wundergrow", and a `REVIEWER` or `ADMIN` tag). Their designed screens (`reviewer-home`, `admin-dashboard`) need the review and criteria features, so only the header is used for now.
  - Community members use the public look. Their home isn't designed at all (user-flows Flow 2), so it's a placeholder (`TODO(design)`).

**Out of scope:** exchanging tokens for products (the token ledger); the map pin; the public farm listing (`public_farms`, with farm discovery, Feature 5); evidence, badges, and volunteering; real Badges tab content; the content of the designed reviewer and admin screens (queue, dashboard stats, user management).

## Overview

Sizes: **S** about half a day, **M** one to two days, **L** two to three days. Every step includes its own tests.

| Step | Size | Needs |
|---|---|---|
| **1. Database** | | |
| 1.1 Finishing setup | S | Done (GLE-105) |
| 1.2 Seed data | S | Done |
| 1.3 Products, and removing selections | M | Done |
| **2. Services** | | |
| 2.1 Farm service | S | Done (GLE-105) |
| 2.2 Profile service | S | Done (GLE-111) |
| 2.3 Signed-in state | S | Done |
| 2.4 Product service | S | Done |
| **3. Routing** | | |
| 3.1 Resuming setup and opening the app | M | Done (GLE-105, plus the launch fix) |
| 3.2 Role homes | M | Done (GLE-114) |
| **4. Screens** | | |
| 4.1 Shared pieces | M | Done, with two pieces moved to later work |
| 4.2 Setup steps | S | Done |
| 4.3 Farm dashboard, with products | L | Done (#16–18, plus products) |
| 4.4 Farm settings | M | Done (#17, plus saving) |
| 4.5 Badges tab | S | Done (#18) |
| 4.6 Community, reviewer, and admin homes | M | Done (GLE-114), without name editing |
| **5. Docs and final check** | S | Everything |

## Steps

### 1. Database

Each step is a migration with pgTAP tests in `supabase/tests/database/`, done when `npm run test:db` passes locally and in CI.

**1.1 Finishing setup · Done (GLE-105).** `complete_farm_setup(p_description)` and `farms.produce_selections`, in `20261030200000_farm_setup.sql`, with `farm_setup.test.sql`.

**1.2 Seed data · Done.**
- Fern Valley Farm (`farm@greenleaf.test`) has a full address and a bio, and finishes setup through `complete_farm_setup()` as the farm, as the Profile step does. It has three products: Heirloom Tomatoes, Herb Bundle, and Maple Syrup.
- Sage Hollow Farm (`setupfarm@greenleaf.test`) has a farm but no address, so it resumes at Location.
- The test accounts list in [dev-env-setup.md](../dev-env-setup.md#test-accounts) is updated.

**1.3 Products, and removing selections · Done.** `20261103155801_products.sql`, with `products_access.test.sql` (19 checks) and an updated `farm_setup.test.sql`. data-model.md and api.md §4 and §6.1 are updated.
- **Products:**
  - Fill in `product_category` with the categories in Decisions.
  - Create `products` as in [data-model.md](../data-model.md#products), except that `farm_id` cascades on delete, so deleting an account still works. A name can't be blank, and `token_value` must be greater than zero.
  - Access rules: a farm reads, adds, edits, and deletes only its own farm's products. Clients can't change `farm_id`, and nobody else has access for now; the public listing comes with Feature 5.
- **Removing selections:**
  - Replace `complete_farm_setup()` with a version that no longer requires selections.
  - Drop `farms.produce_selections` and its check.
- Tests:
  - a farm manages only its own products;
  - invalid names, categories, and token values are rejected;
  - other roles and anonymous users get nothing;
  - deleting an account deletes its farm's products;
  - setup finishes without selections.
- Update `farm_setup.test.sql`, and run `npm run db:types`.

### 2. Services

Each step is a typed module in `src/services/` with Jest tests using the fake Supabase client.

**2.1 Farm service · Done (GLE-105).** `updateContact()`, `updateFarm()`, `saveLocation()`, and `completeSetup()`. Farm settings reuses these. `saveProduce()` is removed with 1.3.

**2.2 Profile service · Done (GLE-111).** `updateMyName()` trims and updates the signed-in user's name, returns the updated profile projection, and maps missing-profile, validation, permission, and transport failures through the shared error model. It is ready for Farm settings and the role homes.

**2.3 Signed-in state · Done (GLE-112).** The farm row (including `setup_at`) is already in the signed-in state; setup screens derive the resume step from it. The auth provider also reloads the session, profile, farm, and invitation state when Supabase reports an authentication change.

**2.4 Product service · Done.** `src/services/product-service.ts`:
- `listMyProducts()` (sorted by name), `createProduct(farmId, input)`, `updateProduct(id, input)`, and `deleteProduct(id)`, returning a `Product` type (`id`, `name`, `category`, `tokenValue`) rather than database rows.
- `PRODUCT_CATEGORIES` gives each category its display label, for pickers.
- Input is checked before it's sent: a name of 1–80 characters (trimmed), a known category, and a whole-number token value above zero, with no upper limit. The 80-character limit is client-side only; the database checks the rest.
- Updating or deleting a product the farm can't see returns `NOT_FOUND`, since the access rules make Supabase match nothing rather than raise an error.
- `errors.ts` now maps the database's check (`23514`) and invalid-value (`22P02`) errors to `VALIDATION_FAILED`.

### 3. Routing

**3.1 Resuming setup and opening the app · Done.**
- GLE-105: the `(farm-setup)` group stays open until `setup_at` is set, and Contact sends a returning farm on to its resume step.
- The launch fix on this branch (2026-11-03): first run opens first-admin setup, and a saved session opens the person's home or remaining setup step instead of role selection.
- Tests in `routing-rules.test.tsx` and `startup-route.test.tsx`.

**3.2 Role homes · Done (GLE-114).**
- A farm with setup finished lands on a tab layout: Home (the dashboard), Badges, and Farm settings.
- Community members, reviewers, and administrators land on their own home at `/home`. Invite User stays admin-only.
- The shared placeholder Home is removed. Profile's `FINISH SETUP` opens the farm dashboard instead.
- Tests: each role lands on its own home and can't reach another role's; farms reach the tabs.

### 4. Screens

Follow [ui-spec.md](../design/ui-spec.md) §7: don't invent screens, fields, or copy. Mark anything undesigned `TODO(design)` and use the §8 fallbacks.

**4.1 Shared pieces · Done, with two pieces moved to later work (2026-11-04).**
- Done (GLE-105 and earlier):
  - `SetupSteps`;
  - the setup page and footer (`FarmSetupPage`);
  - the US-state picker on Location.
- Built elsewhere:
  - the farm tab bar (PR #16), and each role's bottom bar (GLE-114);
  - the page header with a role tag: `FARMER` on the farm dashboard (PR #16), and `REVIEWER` and `ADMIN` on the staff homes (GLE-114).
- Deferred: the account section, with name editing (see Decisions).
- Moved to [later work](#later-work): the shared dropdown and the farm card.

**4.2 Setup steps · Done.** Built in GLE-105: each step saves on `Next Step →`, with `← Back` to edit earlier steps. Then, with 1.3:
- The Products step (`products.tsx`, its route, and `saveProduce()`) is removed.
- Location's `Next Step →` goes to Profile, and `SetupSteps` shows three steps.
- The resume logic in Contact and Profile no longer sends farms to Products.
- Profile's card preview has no category tags yet, since a new farm has no products.
- `farm-setup-flow.test.tsx`, the farm service, Contact, and routing tests are updated.

**4.3 Farm dashboard · Done.** The dashboard and its tabs came from PRs #16–18; the products section (`farm-products.tsx`, `farm-products.test.tsx`) was added on this branch.
- The header with the `FARMER` tag, "Welcome, {farm name}", and the six badge circles, all unearned.
- "Evidence status" and "Your volunteer opportunities", each with an empty-state line (§8) and a button to its preview form.
- **"Your products"** (`TODO(design)`, not in the prototype):
  - the farm's products, each with name, category, and token value;
  - adding a product (name, category dropdown, token value), and editing or removing one;
  - an empty-state line when there are none.
- The badge labels come from the design until criteria are defined (ui-spec §9).
- Tests: the products section lists, adds, edits, and removes through the product service, and shows its errors.
- Removing asks for confirmation inline; ui-spec §4.2's confirmation modal is `TODO(design)`.

**4.4 Farm settings · Done.** The layout came from PR #17; saving was added on this branch.
- View and edit the farm's contact details, address (with the shared US states list), and bio.
- `saveSettings()` in the farm service saves them in one update. `setFarm()` in the signed-in state then replaces the farm without reloading the page.
- Migration `20261104211143_farm_settings_rules.sql` keeps setup's rules for later edits: the bio stays within 2,000 characters, and a farm that has finished setup can't blank its address. It is tested in `farm_settings.test.sql`.
- Sign out at the bottom of the tab. No account-name editing (see Decisions).
- `TODO(design)`.

**4.5 Badges tab · Done (#18).** Earned and in-progress badges, with labeled sample data behind a preview button until badges exist.

**4.6 Community, reviewer, and admin homes · Done (GLE-114)**, from the Figma frames, with labeled sample data. Name editing and the account section are deferred (see Decisions). Every role's home has a bottom bar, now the rule in ui-spec §3.8. The original plan was:
- **Community member:** the public look, "Welcome, {name}", a placeholder line, and the account section. `TODO(design)`.
- **Reviewer:** the staff look with the `REVIEWER` tag, "Welcome, {name}", a placeholder line in place of the review queue, and the account section.
- **Administrator:** the staff look with the `ADMIN` tag, "Welcome, {name}", `Invite user`, and the account section.
- Tests: each home shows its role's content; editing the name saves it; Invite user shows only for administrators.

### 5. Docs and final check

**Spec updates**, in the same branch:
- Done:
  - api.md §3, ui-spec §4.4, and dev-env-setup for where the app opens (2026-11-03);
  - api.md §4, §6.1 (three setup steps, completion without selections, and editing after setup), and §8, and data-model.md (`products`, and the farm constraints);
  - ui-spec: the dashboard's products section and Farm settings, and §3.8's bottom bar for every role (2026-11-04);
  - user-flows Flows 1–5 and their part of the navigation map: where each role lands after signing up, finishing setup, signing in, or accepting an invitation (2026-11-04).
- To do: the open items below. (The farm card's category tags in ui-spec move to [later work](#later-work).)

**By hand · Done (2026-11-04):**
- Register a farm and go through Welcome, Contact, Location, and Profile to the dashboard. Add, edit, and remove a product there.
- Leave setup at Location, restart the app, and confirm it resumes at Location.
- Edit the farm's details from Farm settings, then sign out. (Products and Farm settings were checked in the browser on 2026-11-04.)
- Register a community member, accept an invitation as a reviewer, and create the first admin after `--no-seed`: each lands on its own home, can edit its name, and can sign out.
- Sign in as each seeded account, and restart the app signed in: each opens on its home.
- Send and accept an invitation (carried over from [auth-implementation-plan.md](auth-implementation-plan.md) step 5).

Then `npm run verify` and CI pass. Update this plan's status. (`npm run verify` passes; CI runs on the pull request.)

## Open items for others

- **UI team:**
  - Remove the Products step from setup in the prototype (team decision, 2026-11-03), and remove the map pin from the Location step.
  - Design the dashboard's products section, including adding and editing a product.
  - Design Farm settings and the Badges tab.
  - Design the dashboard's empty states for evidence and volunteering.
  - Design the community member home. Community Welcome promises volunteer browsing, badge verification, and token tracking, but only verification is designed.
  - Confirm the account section (edit name, sign out) for every role, and where sign-out lives.
- **nakshab10:** this branch changes GLE-105's routing so that saved sessions open the person's home, not role selection, and first run opens first-admin setup (commit `0c9e53a`).
- **nakshab10:** this branch also removes GLE-105's Products step and `produce_selections` in favor of priced products on the dashboard (team decision, 2026-11-03).
- **Later, with token exchange:** once exchanges reference products, deleting a product that has been exchanged must be blocked or replaced by retiring it, since the token ledger is append-only.

## Later work

Moved out of this plan (2026-11-04). Neither changes what users can do now.

- **A shared dropdown.** Invite User's role picker, Location's state picker, Farm settings' state picker, and the products category picker are four separate builds that look, and are announced to screen readers, slightly differently. Replace them with one component when the next picker is needed.
- **A farm card component.** The public farm card (logo, name, city and state, empty badge circles, product category tags) is built into the Profile setup step's preview. Pull it out when farm discovery (Feature 5) needs it, with its tags coming from the categories of the farm's products, and add the tags to ui-spec then.

## Notes

- Seeded farms: Fern Valley Farm (`farm@greenleaf.test`) has setup finished; Sage Hollow Farm (`setupfarm@greenleaf.test`) is partway through; `newfarm@greenleaf.test` has no farm yet.
- The dashboard's badge row has six labels from the prototype; they need to match the criteria names once those are defined.
- To apply new migrations without clearing local accounts: `npx supabase migration up --local`.
