# Application services

Typed modules that screens call for every backend operation. This is the
boundary between the presentation layer and Supabase described in
[architecture.md §5](../../docs/architecture.md).

## Rules

- **Screens never use Supabase directly.** Components in `src/app` and
  `src/components` call functions exported from this folder.
- **Only services import the client.** `@/lib/supabase` is imported here and
  nowhere else in the app.
- **Services return domain types, not database rows.** Map generated database
  types into focused TypeScript types, and convert transport errors into the
  application error model in [api.md](../../docs/api.md).
- **The client is not a security boundary.** Validation here is for user
  experience; permissions and business rules are enforced by Row Level
  Security and database functions.

## Planned modules

From [api.md](../../docs/api.md): `authService`, `profileService`,
`farmService`, `farmDiscoveryService`, `criteriaService`, `evidenceService`, `badgeService`,
`volunteerService`, `notificationService`, `tokenService`, `adminService`, and `auditService`. Add each one as its feature is built,
with tests that use a mocked client.
