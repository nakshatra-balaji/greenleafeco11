# External Dependencies

Outside services and accounts Wundergrow relies on, with what's still needed before the pilot. Libraries installed through npm are tracked in `package.json`, not here.

**When to update this file:** whenever the project starts relying on a new service, changes plan or account, or replaces an interim workaround.

## Services

| Service | Used for | Status | Limits and notes |
|---|---|---|---|
| **Supabase** (hosted) | Database, Auth, Storage, and Edge Functions ([architecture.md](architecture.md)) | **Demo project set up 2026-12-07,** with the seed data, the four Edge Functions, and Gmail for email ([hosting plan](plans/hosting-plan.md), section A). The account-deletion migration and the fifth function, `delete-account`, still need to be applied and deployed there. No production project yet (section C). Local development uses the Supabase CLI. Team organization: Russ adds members ([dev-env-setup.md](dev-env-setup.md)). | Planned on the free plan. Evidence file sizes and total storage must stay within its limits ([data-model.md](data-model.md)). Signed upload links for evidence last two hours: a project-wide Storage setting that a link can't change ([api.md §7.1](api.md#71-prepare-upload)). Each hosted environment needs its first admin created right after its migrations are applied ([security.md](security.md)), and two Vault secrets for the hourly evidence cleanup: `project_url` (the project's URL) and `service_role_key` (the legacy service role key, which Edge Functions receive as `SUPABASE_SERVICE_ROLE_KEY`). Without them the job does nothing ([architecture.md §6.2](architecture.md#62-evidence-submission-and-review)). Free plan limits that apply to evidence: 1 GB of file storage, 50 MB per file (ours is 10 MB), 5 GB of egress, and 500,000 Edge Function invocations a month, of which the hourly cleanup uses about 720. Free projects pause after a week without activity. |
| **Email provider** (SMTP) | Sending auth emails: invitations ([api.md §6.10](api.md)) and password resets ([api.md §3.1](api.md#31-reset-a-password)) | **Interim on the demo project:** a team Gmail account since 2026-12-07 (interim workarounds, below). A provider for production isn't chosen yet. Locally, every email goes to the mail catcher at http://127.0.0.1:54324 and nothing is delivered. | Configured in Supabase under Authentication → Emails → SMTP Settings. Starts at 30 emails per hour, adjustable. The client may want emails to come from its own domain. The email wording is in `supabase/templates/`, which local Supabase reads through `config.toml`; a hosted project needs the same subjects and templates pasted under Authentication → Emails → Templates ([hosting plan](plans/hosting-plan.md)). The reset template must be pasted, not left as Supabase's default, or reset links won't open the app's reset screen. |
| **Expo** | Running the app on phones (Expo Go); future builds | In use. Team organization: Russ adds members ([dev-env-setup.md](dev-env-setup.md)). | Getting Expo Go working on a phone is still open. Builds (not Expo Go, which has its own) will need the photo library and camera permission messages that `expo-image-picker`'s config plugin adds to `app.json`, and the location message that `expo-location`'s does, for Farms near me (asked only while the app is in use; the [farm map plan](plans/farm-map-plan.md) step 6). |
| **GitHub** | Code hosting and CI (GitHub Actions runs `npm run verify` on pull requests) | In use: `nakshatra-balaji/greenleafeco11`, owned by a teammate. | Branch protection on `main` isn't on yet; it needs the repository owner. |
| **Figma** | Design prototype ([ui-spec.md](design/ui-spec.md)) | In use by the design team. | The Figma integration used by Claude Code needs **editor** access to read the file. |
| **US Census Geocoder** | Turning farms' addresses into map points, from the `geocode-farm` Edge Function ([api.md §6.22](api.md); [farm map plan](plans/farm-map-plan.md)) | In use since 2026-12-03 (decided 2026-12-02). | Free, no key or account. US addresses only, which matches the app's US states. Results are public-domain, so they may be stored. No published rate limit; about 0.3 to 0.5 s per address (measured 2026-12-02). Some rural addresses don't match, and the farm then places its own pin. The hourly job uses the same two Vault secrets as the evidence cleanup. |
| **Maps** (Apple Maps, Google Maps, and web map tiles) | The Farms tab's map and the farm's pin, replacing GLE-198's drawn placeholder: `react-native-maps` on phones and Leaflet on web ([farm map plan](plans/farm-map-plan.md)). Also "Get directions" for a member signed up at a farm or picking up there, which opens a link in Apple Maps (iOS) or Google Maps (elsewhere): no key or account, and nothing is sent until the member taps it ([api.md](api.md) §6.25) | In use since 2026-12-04 (decided 2026-12-02). Not yet tried on a phone. | On iOS, Apple Maps, free in apps. On Android, Google Maps, which works in Expo Go without our own key; a store build for Android will need a Google Maps API key in `app.json` (farm map plan, open question 4). On web, tiles come from OpenStreetMap's own server until a tile provider is chosen (interim workarounds, below). Nominatim, considered as a ZIP fallback for geocoding, isn't used. |

## Interim workarounds

Each of these stands in for a dependency that isn't set up yet, and has to be replaced before the pilot.

| Workaround | Stands in for | Replace by |
|---|---|---|
| A team Gmail account as the demo project's SMTP server (`smtp.gmail.com`, port 465), signing in with an App Password, which needs the account's 2-Step Verification on. Gmail allows about 500 emails a day, and emails come from a gmail.com address. Only the account holder enters the App Password, in the Supabase dashboard; it's never in the repository or the app. | Email provider | A provider sending from WunderGrubs' own domain, before real users ([launch plan](plans/launch-plan.md)). |
| Supabase's built-in email server, on any hosted project without its own SMTP settings. It delivers only to the project's team members, at 2 emails per hour, and isn't meant for production. | Email provider | Setting up the email provider on that project. |
| OpenStreetMap's own tile server for the web map (`tile.openstreetmap.org`, with its credit shown). Its usage policy allows light use, such as development and demos, but not an app's public traffic. | A map tile provider (MapTiler, Stadia Maps, or another free tier), with a public key limited to our domains | Choosing the provider and setting `EXPO_PUBLIC_MAP_TILE_URL` and `EXPO_PUBLIC_MAP_TILE_ATTRIBUTION` to its tiles and credit (farm map plan, open question 1). |
| Invite links: an admin can create an invitation link to send themselves instead of having it emailed ([api.md §6.10](api.md)), for addresses the project can't email yet. | Email provider | Once the provider is set up, deciding whether to keep the link option. |
| [Consent disclosures](design/consent-disclosures.md) with a placeholder contact address, undefined withdrawal/retention rules, and draft community member text. | Approved disclosures from the client | Getting WunderGrubs' approval and the missing details, and changing the consent version if the text changes, before real pilot sign-ups. |

## Local tools

Each developer installs these; [dev-env-setup.md](dev-env-setup.md) has the versions and steps.

- **Node.js** (through nvm) and npm
- **Docker Desktop**, which runs local Supabase
- **Expo Go** on a phone, or a browser

## Deferred integrations

GLE-191 uses durable in-app notifications stored in Supabase. Push, SMS, and email delivery for volunteer-opportunity changes, and notification preferences, are deferred; no outside notification provider is required for the current feature.
