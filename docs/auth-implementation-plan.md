# Implementation Plan: Sign-Up and Sign-In

**Status:** Planned — implementation has not started. Branch: `auth-signup-login`.

## Goal

Farms and community members can create an account, sign in, stay signed in between launches, and sign out. Each role lands on its own placeholder home screen.

This follows the decisions recorded in [api.md §3 and §6.1](api.md): four roles; public sign-up creates only `community_member` and `farm`; a database trigger creates the profile and consent in the same transaction as the Auth user.

## Out of scope

Each of these is a follow-up task:

- Farm setup wizard, including creating the `farms` row ([api.md §6.1](api.md))
- Reviewer and administrator invitations, and invitation storage (not yet designed)
- First-run administrator setup
- Password reset ("Forgot password?")
- Real role home screens (dashboards, queues)

## Tickets

Sizes: **S** is about half a day, **M** one to two days, **L** two to three days.

### Epic A: Decisions and configuration

#### AUTH-1: Settle remaining sign-up details · S
The trigger requires a name, but Flow 1's farm registration form has no name field. Several details are also unspecified.

- Decide: farm registration adds a name field (the account holder's name).
- Decide: whether email confirmation is required before first sign-in (currently off locally).
- Decide: the consent version string (for example, `2026-10-v1`) and where the "Pilot Program Disclosures" link points.
- Update `docs/design/user-flows.md` and `docs/design/ui-spec.md` to match.

**Done when:** decisions are recorded in the docs.

#### AUTH-2: Align local Auth settings · S
- Set `minimum_password_length = 8` in `supabase/config.toml` to match the UI spec's "Password must be at least 8 characters".
- Set `[auth.email] enable_confirmations` according to AUTH-1.

**Done when:** `npx supabase db reset` applies the settings; a 7-character password is rejected by Supabase.
**Depends on:** AUTH-1

### Epic B: Database

#### AUTH-3: Migration for profiles and consents · M
One migration (`npx supabase migration new create_profiles_and_consents`) creating, as specified in [data-model.md](data-model.md):

- Enums `user_role` (`farm`, `community_member`, `reviewer`, `admin`) and `consent_type` (`data_collection_consent`)
- `profiles` (id references `auth.users`, on delete cascade; name; role; timestamps)
- `consents` (profile_id indexed, on delete restrict; type; version; granted_at; revoked_at; timestamps)
- A shared `set_updated_at()` trigger function, attached to both tables

**Done when:** `npx supabase db reset` succeeds from scratch.

#### AUTH-4: Sign-up trigger · M
A `security definer` function with `search_path = ''`, run `after insert on auth.users`, per [api.md §6.1](api.md):

- Reads `name`, `role`, and `consent_version` from `raw_user_meta_data`.
- Accepts only `farm` or `community_member`; a missing or other role, missing name, or missing consent version raises an error, failing the sign-up.
- Inserts the profile (id = new user's id) and a `data_collection_consent` record with `granted_at = now()`.
- Not executable by `anon` or `authenticated` directly.

**Done when:** signing up from the app creates a profile and consent; an invalid request creates neither a login nor a profile.
**Depends on:** AUTH-3

#### AUTH-5: Row Level Security for profiles and consents · M
- Enable RLS on both tables.
- `profiles`: users select their own row; users update their own row, limited by column privileges to `name` only (revoke table-wide update, grant `update (name)`).
- `consents`: users select their own records. Granting or revoking later is out of scope.
- No insert or delete policies for clients; the trigger handles creation.

**Done when:** the AUTH-6 tests pass.
**Depends on:** AUTH-3

#### AUTH-6: Database tests (pgTAP) · M
In `supabase/tests/database/`, covering:

- Sign-up with valid metadata creates exactly one profile and one consent.
- Sign-up with role `reviewer` or `admin`, a missing name, or a missing consent version fails and leaves no profile.
- A user can read their own profile and consents, and not another user's.
- A user can update their own name but not their role, and cannot update another user's profile.
- Anonymous users can read neither table.

**Done when:** `npm run test:db` passes locally and in CI.
**Depends on:** AUTH-4, AUTH-5

#### AUTH-7: Seed data and generated types · S
- `supabase/seed.sql`: one local test account per role, with a documented shared password. Create reviewer and admin accounts as community members, then update their role directly; the seed runs with full privileges, while the trigger correctly rejects elevated roles.
- Add a `db:types` script (`supabase gen types typescript --local > src/types/database.ts`) and commit the generated file.
- List the test accounts in `docs/dev-env-setup.md`.

**Done when:** after `db reset`, each test account can sign in; `npm run typecheck` passes with the generated types.
**Depends on:** AUTH-4

### Epic C: Services and session state

#### AUTH-8: `authService` · M
In `src/services/`, the only code that calls Supabase Auth:

- `signUp({ name, email, password, role, consentVersion })` passes the metadata the trigger expects.
- `signIn`, `signOut`, `getSession`, and an auth-state subscription.
- Maps errors to the application error model in [api.md §2.2](api.md): invalid credentials, email already registered, network failure, and generic sign-up failure.
- Unit tests with a mocked Supabase client, covering success and each error.

**Depends on:** AUTH-4

#### AUTH-9: `profileService` · S
- `getCurrentProfile()` returns a domain type (`{ id, name, role }`), not a raw database row.
- Handles "signed in but no profile" as an explicit error.
- Unit tests with a mocked client.

**Depends on:** AUTH-7

#### AUTH-10: Auth state provider · M
- A React context and `useAuth()` hook exposing `status` (loading, signed out, signed in), `session`, and `profile`.
- Loads the profile on sign-in; returns to signed out when a session refresh fails.
- Signing out clears the session and any cached private data.
- Tests for each state transition.

**Depends on:** AUTH-8, AUTH-9

### Epic D: Navigation and screens

#### AUTH-11: Route groups and redirects · M
- Public group: landing, register (with a role parameter), login.
- Signed-in group: one placeholder home per role.
- The root layout redirects by auth status and role, and shows the loading fallback while status is loading.
- Route guards are for user experience only; RLS is the security boundary ([architecture.md §3](architecture.md)).
- Tests for redirects in each state.

**Depends on:** AUTH-10

#### AUTH-12: Design tokens and shared form components · M
From [ui-spec.md §2–3](design/ui-spec.md):

- Add the spec's color tokens to `src/constants/theme.ts`; no hard-coded colors in screens.
- Components: text field (uppercase label, leading icon, valid and invalid states, inline message, `SHOW` toggle for passwords), primary button (with disabled state), consent checkbox with disclosure link, and error box (grey box with red warning icon).
- Component tests for validation states and the disabled button.

**Can start immediately** (no dependencies).

#### AUTH-13: Landing screen · S
White auth background with centered logo; `I'm a Farm`, `I'm a Community Member`, and `Log in` actions, each routing correctly.
**Depends on:** AUTH-11, AUTH-12

#### AUTH-14: Register screen (community and farm) · L
- Fields: name, email, password, confirm password, and consent, per AUTH-1.
- Validation messages exactly as in the UI spec; the create button stays disabled until the form is valid and consent is checked.
- Calls `authService.signUp`; shows service errors in the error box; uses the loading fallback (`TODO(design)`) while submitting.
- Buttons: `CREATE ACCOUNT` (community) and `CREATE FARM ACCOUNT` (farm).
- Tests for each validation message, the disabled state, submission, and service errors.

**Depends on:** AUTH-8, AUTH-12, AUTH-13

#### AUTH-15: Welcome screens · S
- Farm: `SET UP MY FARM →` goes to a placeholder until the setup wizard exists.
- Community: `EXPLORE GREEN LEAF →` goes to the community home placeholder.

**Depends on:** AUTH-14

#### AUTH-16: Login screen · M
- Email and password; on failure, "Incorrect email or password. Please try again." in the error box, staying on the screen.
- On success, routes to the role's home.
- Loading fallback while signing in. "Forgot password?" is out of scope: hide it or mark it `TODO`.
- Tests for success, wrong credentials, and network error.

**Depends on:** AUTH-8, AUTH-11, AUTH-12

#### AUTH-17: Role home placeholders and sign-out · S
- One placeholder home per role, using the page shell for its context ([ui-spec.md §1](design/ui-spec.md)).
- A sign-out action that returns to the landing screen.

**Depends on:** AUTH-11

### Epic E: Verification

#### AUTH-18: End-to-end check and documentation · S
- Manual check: register a community member and a farm; sign out; sign back in; confirm each lands on the right home; confirm an app restart keeps the session; confirm each seeded reviewer and admin account reaches its placeholder home.
- `npm run verify` passes; CI is green on the pull request.
- Update `docs/dev-env-setup.md`, the README, and this plan's status.

**Depends on:** all of the above

## Suggested order

1. **In parallel:** AUTH-1 → AUTH-2, and AUTH-12 (UI work needs no backend).
2. **Database:** AUTH-3 → AUTH-4 and AUTH-5 → AUTH-6 and AUTH-7.
3. **Services:** AUTH-8 and AUTH-9 → AUTH-10.
4. **App:** AUTH-11 → AUTH-13, AUTH-16, AUTH-17 → AUTH-14 → AUTH-15.
5. **Finish:** AUTH-18.

## Notes for implementers

- `ui-spec.md` refers to a `screens.md` and a Figma file that aren't in the repository. Use the mid-fidelity prototype for layouts until they are added.
- React Native Testing Library 14's `render` is async: use `await render(...)`.
- Screens never import `@/lib/supabase`; only services do ([src/services/README.md](../src/services/README.md)).
