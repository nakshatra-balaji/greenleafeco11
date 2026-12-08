## Purpose
This file lays out how security concerns which arise from the design of Green Leaf are handled, including, but not limited to: user authentication, user access to database data, data transfer from user to server, and user profile scope and permissions. 

## User Authentication
This section (Passwords & signing in through Enforcing specific abilities) discusses the sign in process, as well as managing access between the four user types (farm, reviewer, community member, admin). 

### Passwords & signing in
Authentication is handled using Supabase's Auth service. This handles a few key concerns regarding password storage and managing sessions.

- Storage: passwords are not accessible via the database. Supabase stores them as one-way hashes, along with a user ID and email.
- Request: `supabase.auth.signInWithPassword({ email, password })` sends credentials over HTTPS to Supabase Auth, which checks the password against the stored hash and returns `{ data, error }`.
    - Success: `data` contains:
        - `data.session`: the JWT access token, token type, expiry details, and a refresh token used to get a new JWT.
        - `data.user`: the user ID (matches `profiles.id`), email, sign-in times, and other metadata.
    - Failure: both `data` fields are null, and `error` holds an `AuthError`.
    - Session storage: Access and refresh tokens are saved in the app's private storage by React Native's AsyncStorage for session persistence, and signing out deletes the token.
- Resetting a password ([api.md §3.1](api.md#31-reset-a-password)): Supabase emails a one-time link that works once, within 24 hours. Asking for one gives the same answer whether or not the address has an account, so it can't be used to find accounts, and Supabase limits how often an address can ask. The link carries a code rather than a session, and the app uses the code only when it runs, so email scanners that fetch links can't use it up. Saving the new password signs the account out on every other device. The link and code are never logged. 

## User roles
The four roles are farm, reviewer, community member, and admin. A role dictates what a user can do in the app, for example, only farms can post volunteer opportunities, and only reviewers can review evidence submissions made by farms. Each role is stored in a column on the profiles table. Users can't change their own role after signup; only administrators can change a user's role. 

### How each role is obtained 
- Each type of user profile has the following paths for instantiation. These paths prevent more sensitive user types (i.e. admin and reviewer) from being created without prior authorization.
- Farm and community member: self-registration. Public sign-up only permits these two roles, enforced by the database trigger that creates the profile (see [api.md](api.md) §6.1).
- Reviewer access can be turned off by an administrator: the reviewer still signs in but loses every review ability and every read of submitted evidence, enforced by the database's read rules and review functions, and their reviews in progress return to the queue ([api.md](api.md) §6.19).
- Reviewer and admin (other than the first admin): invitation only. An admin can revoke a pending invitation, which removes the invitee's role and login at once, so the link grants nothing ([api.md](api.md) §6.10). An existing admin enters the person's email address and picks the role. The invited person opens the invitation link and sets a password, and their profile receives the role recorded on the invitation. The role always comes from the server-side invitation record, never from the app, and invitations are single-use and expire after 24 hours. An invitation link signs in whoever opens it, so it's treated as a secret: it's shown only to the administrator who sent it, never logged or stored, and passed on privately. Re-sending an invitation makes the previous link stop working. An email that already has an account or a pending invitation can't be invited again; an expired invitation can be re-sent, replacing it. See [api.md](api.md) §3.
- First admin: created through the first-run setup screen, which is only available while no admin exists. Otherwise, admin is never a public sign-up option.
    - Enforcement: the sign-up trigger accepts the admin role only while no admin exists, checking under a lock so two simultaneous sign-ups can't both become admin. The app asks the database whether an admin exists (the answer is only true or false) to decide whether to show the screen, but that check isn't relied on for security.
    - The last admin can't be deleted or demoted, so the first-run window can't reopen.
    - **Accepted risk:** until the first admin exists, anyone who can reach the project's sign-up endpoint could claim the admin account, with or without the app. The team accepts this for the pilot and closes the window by procedure: for each hosted environment (dev, demo, and production), a team member creates the admin account immediately after the migrations are first applied, before any app build that points at that environment is shared, and then confirms in the Supabase dashboard that the admin account is theirs.

### Enforcing specific abilities of each profile -- Row Level Security
- Each type of user has different capabilites within the app; for example, only farms can post volunteer opportunities, and only community members can sign up for them. Therefore, to ensure that users of a certain type are not able to access data they shouldn't, either based on their type or their ownership of that data, we use Postgres's Row Level Security feature.
- Row Level Security attaches access rules to tables, so each query only reutrns or changes the rows the requesting user should have access to.
    - The following is a table of functions each type of user has access to in the various categories of app functionality, based on RLS rules: 


| Entity | Community member | Farm | Reviewer | Admin |
|---|---|---|---|---|
| Farm | Browse approved, listed farms' public fields | Read and update own, except which administrator approved it; turn its own listing on or off while approved | Name, city, and state through submissions only | Read all; approve ([api.md](api.md) §6.12) |
| Evidence Submission | — | Create and submit once approved; read own; update own while draft or needs clarification; no withdrawal | Read all except drafts; status changes only through a decision | Read all except drafts |
| Review Decision | — | Read finished decisions on own submissions | Start, release, and finish own reviews; read all | Read all; release a stuck review |
| Badge | Verify any badge by its ID; see valid badges of listed farms | Read own; earned automatically when every criterion of a badge type is approved | — (their approvals issue badges) | Read all; revoke |
| Volunteer Signup | Create and read own; withdraw own | Read signups for own opportunities; verify them | — | Read all |
| Notification | Read and mark own only | — | — | — |
| Token Transaction | Read own | — | — | Read all (with the later admin work) |
| User | Own profile | Own profile | Own profile, including whether their access is turned off | Every account's and open invitation's name, email, role, and status, through `admin_users()` ([api.md](api.md) §6.18), for the Users tab; turn a reviewer's access off or on ([api.md](api.md) §6.19) |
| Audit Log | — | — | — | Read all, as events, with private values hidden ([api.md](api.md) §6.17) |

Farm browsing ([api.md](api.md) §5.1) is for signed-in community members only, for now, and lists only approved, listed farms (decided 2026-11-11). An administrator approves a farm after checking that it actually exists. Until then, the farm can't start or submit evidence, post volunteer opportunities, or list itself. Once approved, a farm turns its own listing on or off. Anyone, signed in or out, can verify a badge by its public ID ([api.md](api.md) §5.2). For submissions they can see, reviewers get the submitting farm's name, city, and state through the submission, never its contact details or street address (team decision, 2026-11-04).

A farm's exact point on the map ([data model](data-model.md#farms)) is private, like its street address: only the farm reads it, it's written only by the farm's own `set_farm_location()` and the `geocode-farm` Edge Function, and the audit log hides it. Farm browsing shows it exactly only when the farm chooses to, and rounded to about 1 km otherwise (decided 2026-12-02; [api.md](api.md) §5.1). Distances for Farms near me are worked out on the device from that public point, so neither the exact point nor the member's location is ever sent.

RLS will be enabled on every table. 


## File storage
Green Leaf manages user files provided as evidence for farm verification. A number of steps have to be taken to prevent those files from either being accessed by profiles which shouldn't be able to see them, or having those files leak sensitive information. The main security concerns are thus access and cleaning/validating data. This section (User file access - file transport and encryption) discusses these things. 

## User file access
 - When a farm requests to upload an image as evidence, their role is authenticated, and a unique `upload_id` is generated. A unique upload URL is generated with that id using Supabase Storage's `createSignedUploadUrl` function. Once the file is uploaded to the staging bucket, it can't be read by any users, and the URL only permits writing to that path for two hours, Supabase's fixed lifetime for upload links. A file written there is only accepted when the farm, signed in, asks the server to finalize it. Before moving the file to the permanent storage bucket, the server confirms the uploader owns the submission's farm and that the submission is still editable. Only the server can write to the final bucket, and files are never deleted or overwritten except at a farm's request: a farm can remove its own file while the submission is draft or needs clarification (once it's submitted, the database refuses a removal, whoever asks), and deleting a farm deletes all its evidence files with its submissions. Access to stored files is controlled by RLS on the file path: a farm can only read its own folder, and reviewers and administrators can read the evidence of submissions past draft. Files are only ever viewed through signed links that expire after five minutes. The app requests them from Supabase Storage with the user's own session, so the same rules are checked for every link ([api.md §7.3](api.md#73-download-evidence)). 

 In order to ensure users trust that their files are being handled properly, we will disclose pertinent information during the upload phase, such as who is able to access the files once uploaded, that deletion before verification is available upon request, and that if a farm chooses to delete their profile, all stored data belonging to them will be deleted. 

## User file cleaning
- Before upload, images are resized to fit within 1000x1000 pixels and re-encoded as JPEG on device with Expo's `expo-image-manipulator` function. This serves the dual purpose of compression and removing metadata such as GPS coordinates which can be recorded by some phone cameras. After upload, in the staging bucket, the server checks each file's actual contents via their leading bytes, rather than trusting its name or declared type, and size contraints are ensured. PDFs are otherwise stored unaltered. Rejected files are deleted from staging immediately, and anything left in staging is deleted after 24 hours. During the review process for files, trusted reviewers ensure that submitted evidence does not contain sensitive information which should not later be released to the public. 

## File transport and encryption
- Transport and encryption: Every file transfer uses HTTPS, so files are encrypted in transit: uploads to the signed staging URL, the server's move to the final bucket, and downloads through signed links. Supabase encrypts all stored files at rest with AES-256, the same as the database. Signed links carry their access token in the URL itself; since that's covered by HTTPS and expires after five minutes, a link that appears in logs is only usable briefly. Temporary copies created on the device while picking and compressing a file are deleted from the app's cache once the upload finishes.

## Data integrity constraints
A number of data integrity concerns arise given the design of the database, such as with the audit log and token ledger, farms holding badges, users signing up for volunteer opportunities, and with evidence reviews.
- Append only logs: the audit log and token ledger only accept new rows, and records that history depends on  change status instead of being deleted. The one exception: deleting a farm or member deletes its ledger rows, since a farm's tokens can be spent nowhere else (decided 2026-11-16).
- Audit log: written only by database triggers, in the same transaction as each change, in a schema that neither the API nor any application role can reach, not even with the secret key. It records who made each change. A signed-in user is always the one recorded, so nothing a user sends can name someone else; sign-ups and invitations, which run with nobody signed in, are recorded against the new account and the inviting administrator. It copies whole rows, so it holds private evidence answers, file paths, and contact details; administrators read it only as events, with those values hidden ([api.md](api.md) §6.17). A deleted farm's or member's rows stay in it (decided 2026-11-17).
- Uniqueness: a farm can hold only one valid badge per badge type at a time and one open submission per criterion, a volunteer can sign up for an opportunity only once, and each completed signup can be credited only once.
- Evidence integrity: a submission can only answer fields belonging to its own criterion, every required field must be answered before it leaves draft, and its files and answers can't change once it's under review. Each submission records the criterion version it was made against. A badge records the approved submissions it was issued from. Deleting a farm deletes its badges, which then verify as not found (decided 2026-11-11).
- Tokens: an opportunity's token amount locks once anyone signs up, and the amount credited always comes from those locked terms, never from the request. Tokens are issued per farm, so token amounts are calculated per profile and farm upon request when needed from the ledger, never stored directly. Tokens from one farm can't be exchanged for another farm's products. Exchanges are recorded by the offering farm, only through a controlled function, as negative ledger entries whose amount comes from the server-side product record and quantity. Mistakes are fixed only by administrators, through correction rows that reference the row they fix. An exchange or correction that would bring a balance below zero is rejected, and a retried exchange or correction applies only once. 

## Keys and secrets
- The app contains only Supabase's publishable key, which is designed to be public: it identifies the project but grants nothing beyond what RLS allows.
- The hourly evidence cleanup job reads the project's address and the service role key from Supabase Vault, which encrypts them in the database. They're added by hand in each environment and never committed. The cleanup function accepts only that key, and its responses carry counts, never file paths.
- The secret key bypasses RLS entirely, so it exists only in the Edge Functions' environment, where Supabase supplies it to the server code. It never appears in the app, its configuration, or the repository.
- Local `.env` files are listed in `.gitignore`.
