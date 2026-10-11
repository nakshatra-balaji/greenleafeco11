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

## User roles
The four roles are farm, reviewer, community member, and admin. A role dictates what a user can do in the app, for example, only farms can post volunteer opportunities, and only reviewers can review evidence submissions made by farms. Each role is stored in a column on the profiles table and cannot be changed after signup. 

### How each role is obtained 
Each type of user profile has the following paths for instantiation. These paths prevent more sensitive user types (i.e. admin and reviewer) from being created without prior authorization.
- Farm and community member: self-registration. The sign-up trigger only permits these two roles, and they are the only ones available after the first admin is set up.
- Reviewer and admin (other than the first admin): a new admin or reviewer will begin by creating a regular community member account. Then, an existing admin will find that account under user management, and promote it to one of the elevated roles. 
- First admin: created through the setup screen. Once the first admin exists, admin is removed as a sign-up option on the account creation screen. 

### Enforcing specific abilities of each profile -- Row Level Security
Each type of user has different capabilites within the app; for example, only farms can post volunteer opportunities, and only community members can sign up for them. Therefore, to ensure that users of a certain type are not able to access data they shouldn't, either based on their type or their ownership of that data, we use Postgres's Row Level Security feature.
- Row Level Security attaches access rules to tables, so each query only reutrns or changes the rows the requesting user should have access to
    - The following is a table of functions each type of user has access to in the various categories of app functionality, based on RLS rules: 


| Entity | Community member | Farm | Reviewer | Admin |
|---|---|---|---|---|
| Farm | Read listed, public columns only | Read and update own | Read all | Read all; update approval status |
| Evidence Submission | — | Create; read own; update own while draft or needs clarification | Read all; status changes only through a decision | Read all |
| Review Decision | — | Read those on own submissions | Create; read all | Read all |
| Volunteer Signup | Create and read own; withdraw own | Read signups for own opportunities; verify them | — | Read all |
| Token Transaction | Read own | — | — | Read all |
| Audit Log | — | — | — | Read all |. RLS will be enabled on every table. 


