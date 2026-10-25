# Implementation Plan: Sign-Up and Sign-In

**Status:** In progress. Steps 2.1 and 2.2 are done. Branch: `auth-signup-login`.

## Goal

Farms and community members can create an account, sign in, stay signed in between launches, and sign out. Each role lands on its own placeholder home screen.

## Already decided

- Four roles: `community_member`, `farm`, `reviewer`, `admin` ([api.md §3](api.md)).
- Public sign-up creates only farms and community members. Reviewer and administrator accounts come only from invitations or first-run setup.
- Every role signs in through the same login screen.
- A database trigger creates the profile and consent at the moment the Auth user is created ([api.md §6.1](api.md)).
- Deleting an account deletes its profile and consents.

## Out of scope

Each of these is a later task:

- Farm setup wizard, including creating the `farms` row ([api.md §6.1](api.md))
- Reviewer and administrator invitations, and how invitations are stored
- First-run administrator setup
- Password reset ("Forgot password?")
- Real role home screens (dashboards, queues)
- Audit logging for `profiles` and `consents`
- Administrators changing other users' roles

## Steps

Sizes: **S** is about half a day, **M** one to two days, **L** two to three days.

### 1. Settle the open details

#### 1.1 Decide the remaining sign-up details · S
- Farm registration adds a name field (the account holder's name), since the trigger requires one.
- Whether email confirmation is required before first sign-in (currently off locally).
- The consent version string (for example, `2026-10-v1`) and where the "Pilot Program Disclosures" link points.
- Record the answers in `docs/design/user-flows.md` and `docs/design/ui-spec.md`.

**Done when:** the decisions are in the docs.

#### 1.2 Match the local Auth settings · S
- In `supabase/config.toml`, set `minimum_password_length = 8` to match the UI spec.
- Set `[auth.email] enable_confirmations` according to 1.1.

**Done when:** after `npx supabase db reset`, Supabase rejects a 7-character password.
**Needs:** 1.1

### 2. Database: accounts and their security

#### 2.1 Create the account tables · M · Done
Migration `create_profiles_and_consents`, as specified in [data-model.md](data-model.md):

- Enums `user_role` and `consent_type`.
- `profiles`: one per user, keyed by the Auth user's id; deleted with the Auth user.
- `consents`: the data-collection consent; deleted with the profile.
- `set_updated_at()`, keeping `updated_at` current on both tables.
- Row Level Security turned on for both tables, with no policies, so clients can't read or write anything until 2.3.

**Done when:** `npx supabase db reset` succeeds from scratch.

#### 2.2 Create the profile automatically at sign-up · M · Done
A database function that runs after each new row in `auth.users` ([api.md §6.1](api.md)):

- Reads `name`, `role`, and `consent_version` from the sign-up's user metadata.
- Accepts only `farm` or `community_member`. A missing or other role, missing name, or missing consent version fails the whole sign-up.
- Creates the profile (same id as the Auth user) and a `data_collection_consent` record granted now.
- Runs as `security definer` with `search_path = ''`, and can't be called directly by app users.

**Done when:** signing up creates a profile and consent, and an invalid sign-up creates neither a login nor a profile.
**Needs:** 2.1

#### 2.3 Set the security rules · M
Row Level Security policies on the two tables:

- `profiles`: users can read their own row, and update only their own `name` (no table-wide update; `update (name)` only).
- `consents`: users can read their own records. Granting or revoking later is a separate task.
- No insert or delete for app users; the trigger creates the rows.

**Done when:** the tests in 2.5 pass.
**Needs:** 2.1

#### 2.4 Add test accounts and database types · S
- `supabase/seed.sql`: one local test account per role, with a shared, documented password. Reviewer and admin accounts are created as community members and then changed directly, since the seed runs with full privileges and the trigger rightly refuses elevated roles.
- A `db:types` script (`supabase gen types typescript --local > src/types/database.ts`), with the generated file committed.
- List the test accounts in `docs/dev-env-setup.md`.

**Done when:** after `db reset`, each test account can sign in, and `npm run typecheck` passes with the generated types.
**Needs:** 2.2

#### 2.5 Test the database · M
pgTAP tests in `supabase/tests/database/` showing the points below. The sign-up trigger tests (the first two points) were written with 2.2 in `signup_trigger.test.sql`.

- A valid sign-up creates exactly one profile and one consent.
- Sign-up as `reviewer` or `admin`, or without a name or consent version, fails and leaves no profile.
- Users can read their own profile and consents, but not another user's.
- Users can change their own name, but not their role or another user's profile.
- Anonymous users can read neither table.
- Deleting an Auth user deletes its profile and consents.

**Done when:** `npm run test:db` passes locally and in CI.
**Needs:** 2.2, 2.3

### 3. Services: the app code that talks to Supabase

Screens never call Supabase themselves; they call these ([src/services/README.md](../src/services/README.md)).

#### 3.1 Auth service · M
`authService`, the only code that calls Supabase Auth:

- `signUp({ name, email, password, role, consentVersion })`, passing the metadata the trigger expects.
- `signIn`, `signOut`, `getSession`, and a way to listen for sign-in and sign-out.
- Turns Supabase errors into the app's error model ([api.md §2.2](api.md)): wrong email or password, email already registered, network failure, and a general sign-up failure.
- Unit tests with a fake Supabase client, for success and each error.

**Needs:** 2.2

#### 3.2 Profile service · S
`profileService.getCurrentProfile()`:

- Returns `{ id, name, role }`, not a raw database row.
- Treats "signed in but no profile" as an explicit error.
- Unit tests with a fake client.

**Needs:** 2.4

#### 3.3 Signed-in state for the whole app · M
A React context and `useAuth()` hook that every screen can use:

- Exposes `status` (loading, signed out, signed in), `session`, and `profile`.
- Loads the profile after sign-in, and returns to signed out if the session can't be refreshed.
- Signing out clears the session and any cached private data.
- Tests for each change of state.

**Needs:** 3.1, 3.2

### 4. Screens

Follow [ui-spec.md](design/ui-spec.md) §7: no invented screens, fields, or copy. Use `TODO(design)` and §8's fallbacks where something isn't designed.

#### 4.1 Shared look and form pieces · M
From [ui-spec.md §2–3](design/ui-spec.md):

- The spec's color tokens in `src/constants/theme.ts`; screens never hard-code colors.
- A text field (uppercase label, leading icon, valid and invalid looks, message underneath, `SHOW` toggle for passwords).
- A primary button with a disabled look.
- A consent checkbox with the disclosure link.
- An error box (grey box with a red warning icon).
- Tests for the field states and the disabled button.

**Can start any time** (needs nothing else).

#### 4.2 Navigation between screens · M
- Public screens: landing, register (farm or community), and login.
- Signed-in screens: one placeholder home per role.
- The app sends people to the right place based on whether they're signed in and their role, and shows the loading fallback while it checks.
- This is for convenience only; the security rules in 2.3 are what actually protect data ([architecture.md §3](architecture.md)).
- Tests for where each state ends up.

**Needs:** 3.3

#### 4.3 Landing screen · S
White background with a centered logo, and `I'm a Farm`, `I'm a Community Member`, and `Log in`, each going to the right screen.

**Needs:** 4.1, 4.2

#### 4.4 Register screen · L
One screen for farms and community members:

- Name, email, password, confirm password, and the consent checkbox (per 1.1).
- Validation messages exactly as in the UI spec; the create button stays disabled until the form is valid and consent is checked.
- Calls `authService.signUp`, shows service errors in the error box, and shows the loading fallback (`TODO(design)`) while submitting.
- Button reads `CREATE ACCOUNT` (community) or `CREATE FARM ACCOUNT` (farm).
- Tests for each validation message, the disabled button, submitting, and service errors.

**Needs:** 3.1, 4.1, 4.3

#### 4.5 Welcome screens · S
- Farm: `SET UP MY FARM →` goes to a placeholder until the setup wizard exists.
- Community: `EXPLORE GREEN LEAF →` goes to the community home placeholder.

**Needs:** 4.4

#### 4.6 Login screen · M
- One login screen for all four roles.
- Email and password. On failure, "Incorrect email or password. Please try again." in the error box, staying on the screen.
- On success, goes to the role's home.
- Loading fallback while signing in. "Forgot password?" is out of scope: hide it or mark it `TODO`.
- Tests for success, wrong password, and network error.

**Needs:** 3.1, 4.1, 4.2

#### 4.7 Role home placeholders and sign-out · S
- One placeholder home per role, using that role's page style ([ui-spec.md §1](design/ui-spec.md)).
- A sign-out action that returns to the landing screen.

**Needs:** 4.2

### 5. Check that it all works

#### 5.1 End-to-end check and documentation · S
- By hand: register a community member and a farm; sign out; sign back in; check each lands on the right home; check that restarting the app keeps you signed in; check each seeded reviewer and admin account reaches its home.
- `npm run verify` passes, and CI is green on the pull request.
- Update `docs/dev-env-setup.md`, the README, and this plan's status.

**Needs:** everything above

## Suggested order

1. **Side by side:** 1.1 → 1.2, and 4.1 (screen pieces need no database).
2. **Database:** 2.2 and 2.3 → 2.4 and 2.5.
3. **Services:** 3.1 and 3.2 → 3.3.
4. **Screens:** 4.2 → 4.3, 4.6, 4.7 → 4.4 → 4.5.
5. **Finish:** 5.1.

## Notes for implementers

- `ui-spec.md` refers to a `screens.md` and a Figma file that aren't in the repository. Use the mid-fidelity prototype for layouts until they are added.
- React Native Testing Library 14's `render` is async: use `await render(...)`.
- Screens never import `@/lib/supabase`; only services do ([src/services/README.md](../src/services/README.md)).
- Since 2.2, any login created without sign-up metadata (`name`, `role`, `consent_version`) fails. That includes Studio's "Add user" button and Supabase's built-in invite. The invitation and first-admin tasks must extend `handle_new_user()`.

## Summary of additions

- Name field on the farm registration form, plus consent version and disclosure link (1.1)
- Password minimum and email-confirmation settings in `supabase/config.toml` (1.2)
- Migration with `user_role` and `consent_type` enums, `profiles`, `consents`, and `set_updated_at()` (2.1, done)
- Sign-up trigger on `auth.users` that creates the profile and consent, with its pgTAP tests (2.2, done)
- RLS policies for `profiles` and `consents` (2.3)
- `supabase/seed.sql` with one test account per role (2.4)
- `db:types` script and generated `src/types/database.ts` (2.4)
- Test account list in `docs/dev-env-setup.md` (2.4)
- pgTAP tests for the trigger, RLS, and cascade delete (2.5)
- `authService` with tests (3.1)
- `profileService` with tests (3.2)
- Auth context provider and `useAuth()` hook (3.3)
- Color tokens in `src/constants/theme.ts` (4.1)
- Text field, primary button, consent checkbox, and error box components (4.1)
- Public and signed-in screen groups with redirects (4.2)
- Landing screen (4.3)
- Register screen for farms and community members (4.4)
- Farm and community welcome screens (4.5)
- Login screen (4.6)
- Placeholder home per role, with sign-out (4.7)
