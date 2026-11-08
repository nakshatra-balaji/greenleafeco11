# External Dependencies

Outside services and accounts Green Leaf relies on, with what's still needed before the pilot. Libraries installed through npm are tracked in `package.json`, not here.

**When to update this file:** whenever the project starts relying on a new service, changes plan or account, or replaces an interim workaround.

## Services

| Service | Used for | Status | Limits and notes |
|---|---|---|---|
| **Supabase** (hosted) | Database, Auth, Storage, and Edge Functions ([architecture.md](architecture.md)) | **Not set up.** Hosted dev and demo projects haven't been created; local development uses the Supabase CLI. Team organization: Russ adds members ([dev-env-setup.md](dev-env-setup.md)). | Planned on the free plan. Evidence file sizes and total storage must stay within its limits ([data-model.md](data-model.md)). Signed upload links for evidence last two hours: a project-wide Storage setting that a link can't change ([api.md §7.1](api.md#71-prepare-upload)). Each hosted environment needs its first admin created right after its migrations are applied ([security.md](security.md)), and two Vault secrets for the hourly evidence cleanup: `project_url` (the project's URL) and `service_role_key` (the legacy service role key, which Edge Functions receive as `SUPABASE_SERVICE_ROLE_KEY`). Without them the job does nothing ([architecture.md §6.2](architecture.md#62-evidence-submission-and-review)). Free plan limits that apply to evidence: 1 GB of file storage, 50 MB per file (ours is 10 MB), 5 GB of egress, and 500,000 Edge Function invocations a month, of which the hourly cleanup uses about 720. Free projects pause after a week without activity. |
| **Email provider** (SMTP) | Sending auth emails: invitations now, password resets later | **Needed, not chosen.** Interim workaround below. | Configured in Supabase under Authentication → SMTP settings. Starts at 30 emails per hour, adjustable. The client may want emails to come from its own domain. |
| **Expo** | Running the app on phones (Expo Go); future builds | In use. Team organization: Russ adds members ([dev-env-setup.md](dev-env-setup.md)). | Getting Expo Go working on a phone is still open. Builds (not Expo Go, which has its own) will need the photo library and camera permission messages that `expo-image-picker`'s config plugin adds to `app.json`. |
| **GitHub** | Code hosting and CI (GitHub Actions runs `npm run verify` on pull requests) | In use: `nakshatra-balaji/greenleafeco11`, owned by a teammate. | Branch protection on `main` isn't on yet; it needs the repository owner. |
| **Figma** | Design prototype ([ui-spec.md](design/ui-spec.md)) | In use by the design team. | The Figma integration used by Claude Code needs **editor** access to read the file. |

## Interim workarounds

Each of these stands in for a dependency that isn't set up yet, and has to be replaced before the pilot.

| Workaround | Stands in for | Replace by |
|---|---|---|
| Invitations use `generateLink`: the admin copies the invitation link and sends it themselves, instead of Supabase emailing it ([api.md §6.10](api.md)). | Email provider | Setting up the email provider, then switching the `invite-user` Edge Function to `inviteUserByEmail` and updating the "Invite Sent!" screen. |
| Supabase's built-in email server. It delivers only to the project's team members, at 2 emails per hour, and isn't meant for production. | Email provider | Setting up the email provider (for any auth email, not only invitations). |
| [Consent disclosures](design/consent-disclosures.md) with a placeholder contact address, undefined withdrawal/retention rules, and draft community member text. | Approved disclosures from the client | Getting WunderGrubs' approval and the missing details, and changing the consent version if the text changes, before real pilot sign-ups. |

## Local tools

Each developer installs these; [dev-env-setup.md](dev-env-setup.md) has the versions and steps.

- **Node.js** (through nvm) and npm
- **Docker Desktop**, which runs local Supabase
- **Expo Go** on a phone, or a browser

## Deferred integrations

The optional farm-setup map pin is deferred. Setup collects address fields only; no map provider, geocoding service, or coordinate storage is introduced.
