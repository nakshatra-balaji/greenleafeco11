## Purpose
This file defines the Wundergrow database schema: its entities, their columns and constraints, the relationships between them, and the enums and file storage rules they depend on. It is the authoritative reference for the schema. It also details how files (documents/images) are uploaded and stored. 

## Entities
Below are the entities contained in the PostgreSQL database hosted by Supabase, their attributes, and connections to other entities, as well as a table which documents all relationships.

### auth.users
Supabase-managed table. Supabase also stores the password hash and other auth fields here, and manages them. Only `id` and `email` appear in our schema, and our migrations don't create or change this table.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | | PK; referenced by profiles.id |
| email | text | no | | |

### profiles
One row per user profile. Created by a database trigger when the Auth user is created (see [api.md](api.md) §6.1).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | | PK; FK → auth.users.id, on delete cascade. Same value as the auth user's id |
| name | text | no | | |
| role | user_role | no | | |
| disabled_at | timestamptz | yes | | When an administrator turned this reviewer's access off; null while it's on. Reviewers only (check constraint). Set and cleared only through `set_reviewer_access()` ([api.md](api.md) §6.19) |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** check (name is not blank). A trigger stops the last `admin` profile from being deleted or demoted, so first-run setup can't reopen ([security.md](security.md)).

### consents
One data collection consent given by a profile, with its grant and revoke dates.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| profile_id | uuid | no | | FK → profiles.id, on delete cascade (a profile's consents are deleted with it). Indexed |
| type | consent_type | no | | |
| version | text | no | | Which wording of the disclosure was agreed to, currently `consent-disclosures-v3` ([consent disclosures](design/consent-disclosures.md)). Changes whenever the disclosure text changes |
| granted_at | timestamptz | no | | |
| revoked_at | timestamptz | yes | | Null while the consent is active |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** check (version is not blank)

### farms
One farm, owned by exactly one profile. Created by the first step of the farm setup wizard (see [api.md](api.md) §6.1).

The contact details and street address are private: the farm and administrators read them, and farm browsing gives only the city and state. A community member with an open signup at the farm, or a redemption there waiting for pickup, gets them, with the point, through `farm_visit_details()` ([api.md](api.md) §6.25, decided 2026-12-09).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| public_id | uuid | no | gen_random_uuid() | Unique. Identifies the farm in farm browsing; the only farm ID shown outside the database |
| profile_id | uuid | no | | FK → profiles.id, on delete cascade (deleting the profile deletes its farm). Unique (one farm per profile). Indexed |
| farm_name | text | no | | |
| description | text | yes | | The farm's bio, at most 2,000 characters |
| setup_at | timestamptz | yes | | Set when the farm setup wizard finishes; null while setup is incomplete |
| listed_status | boolean | no | false | Whether the farm appears in farm browsing ([api.md](api.md) §5.1). The farm turns it on or off itself, but only while `approval_status` is true. Off by default (decided 2026-11-11) |
| approval_status | boolean | no | false | Set by administrators after checking that the farm actually exists, through `approve_farm()` ([api.md](api.md) §6.12). Until it's true, the farm can't start or submit evidence, post volunteer opportunities, or list itself. There's no declined state, and editing the farm afterwards doesn't reset it. Approval is one-way for now; if it's ever set back to false by SQL, `listed_status` turns off too (decided 2026-11-11) |
| approved_at | timestamptz | yes | | When the farm was approved. Set automatically whenever approval turns on, including by SQL, and cleared if it's turned off. Null for farms approved before 2026-11-13 (decided 2026-11-13) |
| approved_by | uuid | yes | | FK → profiles.id, on delete set null. Indexed. The administrator who approved the farm; null if it was approved by SQL or that account was deleted. Farms can't read it (decided 2026-11-13) |
| contact_phone | text | yes | | |
| contact_email | text | yes | | |
| contact_person | text | yes | | |
| address_street | text | yes | | |
| address_city | text | yes | | |
| address_state | text | yes | | |
| address_zip | text | yes | | |
| time_zone | text | yes | | A standard zone name, such as `America/Chicago`, from the US zones: Eastern, Central, Mountain, Arizona (no daylight saving), Pacific, Alaska, and Hawaii. The server sets it from `address_state` when the state is set or changed, using `state_time_zones`; the farm may pick another, and a zone picked in the same change as the state wins. A state with no known zone leaves it as it was (decided 2026-11-15) |
| latitude | numeric(8,6) | yes | | The farm's point, for the map and Farms near me ([farm map plan](plans/farm-map-plan.md)). Private, like `address_street`: only the farm reads it, apart from members who need to find the farm (`farm_visit_details()`, [api.md](api.md) §6.25), and the audit log hides it. Written only by `set_farm_location()` ([api.md](api.md) §6.21) and the `geocode-farm` Edge Function (§6.22). Cleared when the address changes |
| longitude | numeric(9,6) | yes | | As `latitude` |
| location_source | farm_location_source | yes | | `geocoded` (from the address) or `farm` (the farm placed its pin). Set exactly when there's a point |
| location_precision | farm_location_precision | yes | | `address` (matched the street address), `zip` (matched only the ZIP code), or `farm` (placed by the farm). Set exactly when there's a point |
| show_exact_location | boolean | no | false | The farm's choice: whether farm browsing shows its exact point. Otherwise browsing shows the point rounded to two decimal places, about 1 km (decided 2026-12-02). The farm changes it itself |
| located_at | timestamptz | yes | | When the point was last set |
| geocode_attempted_at | timestamptz | yes | | When geocoding last tried the address, matched or not, so the hourly job tries an unmatched address at most once a day. Internal: the farm can't read it |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (profile_id), unique (public_id), check (farm_name is not blank), check (description is at most 2,000 characters), check (latitude, longitude, location_source, location_precision, and located_at are all set or all null), check (latitude is from -90 to 90 and longitude from -180 to 180), check (location_source is `farm` exactly when location_precision is `farm`), check (once setup_at is set, address_street, address_city, address_state, and address_zip are not blank), check (listed_status only while approval_status), check (approved_at only while approval_status), check (approved_by only with approved_at), check (time_zone is one of the US zones), check (once setup_at is set, time_zone is not null)

**Time zone:** each farm has its own, which replaces the single fixed zone (decided 2026-11-15). A farm's volunteer opportunity times are entered in its zone and shown to everyone in that zone, with a label such as "9:00 AM CT".

### state_time_zones
Each US state's time zone, used to set `farms.time_zone` (decided 2026-11-15). Read only by the database's own functions; the app keeps its own list of states. A ZIP table could replace it later without changing anything else.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| state_name | text | no | | PK. Such as California; the District of Columbia is included |
| state_code | text | no | | Unique. The two-letter postal code |
| time_zone | text | no | | One of the US zones. A state that spans two zones gets the one most of its people use |

### products
One product, offered by exactly one farm, and managed by that farm from its dashboard (not during setup). `token_value` is the number of that farm's tokens the product can be exchanged for; tokens earned at another farm can't be used. Exchanges are recorded in [token_transactions](#token_transactions), which keeps the value charged at the time.

Members redeem products themselves, at once (decided 2026-12-08; [API](api.md) §6.8). They name a product by its `public_id`, never `id`. A product is **sold out** when the farm has marked it (`sold_out`) or its `quantity` is zero; members see only whether it's sold out, never how many are left. Restocking one that ran out makes it available again, while one marked by hand stays sold out until the farm unmarks it. A product that has been redeemed can't be deleted, since the ledger refers to it; the farm can mark it sold out instead.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| public_id | uuid | no | gen_random_uuid() | Unique. What members name the product by, in farm browsing, the wallet, and redeeming. Never written by the farm |
| farm_id | uuid | no | | FK → farms.id, on delete cascade (deleting a farm deletes its products, with its ledger rows). Indexed. Not changeable after creation |
| name | text | no | | |
| category | product_category | no | | |
| token_value | integer | no | | Tokens of the owning farm needed to exchange for this product. Must be greater than zero (check constraint) |
| description | text | yes | | Optional, written by the farm and shown to members. Not blank, at most 500 characters (check constraint) |
| quantity | integer | yes | | How many are left; null for no limit. Each redemption lowers it, in the same transaction. Never below zero (check constraint). Seen only by the owning farm |
| sold_out | boolean | no | false | Marked by the farm by hand, whatever the quantity |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (public_id), check (token_value > 0), check (name is not blank), check (description is null, or not blank and at most 500 characters), check (quantity >= 0)

### criteria
One criterion of a badge type. Evidence fields that make up its rubric point here through `evidence_fields.criteria_id`. Administrators add and edit criteria with their fields, and turn them on or off, only through `save_criterion()` and `set_criterion_active()` ([api.md](api.md) §6.14). A criterion they add starts inactive, as a draft. It can be edited until a farm starts a submission for it, counting an unsubmitted draft; after that it can only be turned on or off (simplified 2026-11-16). The local seed adds placeholder criteria.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| badge_type_id | uuid | no | | FK → badge_types.id, on delete restrict. Indexed. The one badge type this criterion counts toward (decided 2026-11-11). Replaces the placeholder `badge_type` enum column |
| name | text | no | | |
| description | text | yes | | Shown to farms when they submit evidence |
| rubric | text | yes | | The approval rubric reviewers read when reviewing a submission |
| active | boolean | no | true | Only active criteria accept new submissions |
| version | integer | no | 1 | Increases when the criterion or its fields change; recorded on each submission when it's submitted |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** check (name is not blank), check (version is at least 1)

### evidence_fields
One evidence field, part of exactly one criterion. Farms answer each field when submitting evidence for that criterion.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| criteria_id | uuid | no | | FK → criteria.id, on delete restrict. Indexed |
| label | text | no | | The field's heading on the submit screen. Not blank |
| field_type | evidence_field_type | no | | Which kind of answer the field takes |
| required | boolean | no | true | Only required fields must be answered before submitting |
| position | integer | no | | Display order within the criterion |
| help_text | text | yes | | Guidance shown under the label |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (criteria_id, position), check (label is not blank), check (position is at least 0). A criterion that has fields can't be deleted; retire it by setting `active` to false.

### evidence_submissions
One evidence submission from a farm for one criterion. A farm builds a submission over time as a draft, then submits it for review (team decisions, 2026-11-04):

- **draft:** the farm adds answers and files across as many sessions as it likes. Reviewers can't see drafts.
- **submitted:** locked for the farm and waiting for review. A farm can't withdraw a submission once it's submitted.
- **needs_clarification:** a reviewer asked for more information. The submission reopens for the farm to edit and resubmit, which returns it to `submitted`.
- **approved** and **rejected:** final. After a rejection the farm starts a new submission.

Only an approved farm ([farms](#farms) `approval_status`) can start a submission or submit one (decided 2026-11-11).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| farm_id | uuid | no | | FK → farms.id, on delete cascade (a farm's submissions are deleted with it). Indexed |
| criteria_id | uuid | no | | FK → criteria.id, on delete restrict. Indexed |
| status | evidence_submission_status | no | 'draft' | Changes only through the submit and review functions |
| criteria_version | integer | yes | | The criterion's `version` when last submitted. Null while a draft |
| summary | text | yes | | A public-safe summary of the evidence. Not shown anywhere yet: badge verification leaves out an approval summary for now (decided 2026-11-11) |
| submitted_at | timestamptz | yes | | When last submitted (or resubmitted). Null while a draft |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** at most one open submission (`draft`, `submitted`, or `needs_clarification`) per farm and criterion: a unique index on (farm_id, criteria_id) where the status is open. Check: a `draft` has no `submitted_at`, every other status has one, and `criteria_version` (at least 1) is set exactly when `submitted_at` is.

### evidence_submission_fields
Junction between an evidence submission and an evidence field: the farm's answer to that field in that submission. One row per submission and field pair. Which value columns are used depends on the field's type.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| evidence_submission_id | uuid | no | | PK; FK → evidence_submissions.id, on delete cascade |
| evidence_field_id | uuid | no | | PK; FK → evidence_fields.id, on delete restrict. Indexed |
| path | text | yes | | For `image` and `file` fields: the folder in Supabase Storage holding this field's files, at most 5 files ([File storage](#file-storage)) |
| text_value | text | yes | | For `text` fields: the written answer |
| date_value | date | yes | | For `date` fields: the date given |
| description | text | yes | | An optional caption for the answer |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** primary key (evidence_submission_id, evidence_field_id). Answers can be changed only while the submission is `draft` or `needs_clarification`, only for fields of the submission's own criterion, and only in the value column matching the field's type (`path` for `image` and `file`, `text_value` for `text`, `date_value` for `date`; `description` for any). A trigger enforces these for every writer, including server functions. An answer to an `image` or `file` field may exist without a `path`, for example a caption saved before the first upload.

### review_decisions
One review decision on one evidence submission: one per review round, so a submission that goes through clarification has several, and together they're its review history (team decision, 2026-11-04). Only users with the reviewer role make review decisions.

- **Starting a review** creates an `in_progress` decision for that reviewer, which locks the submission to them. Only one unfinished decision can exist per submission.
- **Releasing** a review deletes the unfinished decision, so another reviewer can take it. The reviewer who started it, or an administrator for a stuck review, can release it.
- **Finishing** sets the outcome, the reason, and `submitted_at`, and updates the submission's status. Finished decisions never change.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| evidence_submission_id | uuid | no | | FK → evidence_submissions.id, on delete cascade. Indexed |
| reviewer_id | uuid | no | | FK → profiles.id, on delete restrict. Indexed |
| decision | review_decision_outcome | no | 'in_progress' | |
| reason | text | yes | | The reviewer's rationale, required for every finished decision (iteration plan 2B, decided 2026-11-17). Approvals recorded before then may have none: they were optional notes |
| submitted_at | timestamptz | yes | | Null while the review is in progress |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** at most one `in_progress` decision per submission (a unique index on evidence_submission_id where the decision is `in_progress`); a finished decision has `submitted_at` set; a finished decision has a non-blank `reason` (added `NOT VALID`, so approvals recorded without one before 2026-11-17 stay as they are).

### badge_types
One practice a farm can earn a badge for, such as Soil Health (decided 2026-11-11). Every criterion belongs to exactly one badge type. The six types are created by migration, since every environment needs them. Administrators add more, edit them, and turn them on or off only through `save_badge_type()` and `set_badge_type_active()` ([api.md](api.md) §6.15). A type they add goes last and starts turned off. Types are never deleted, and reordering comes later (simplified 2026-11-16). A table rather than an enum, so adding one doesn't need a migration.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| name | text | no | | Shown on medals, farm cards, and verification. Unique |
| description | text | yes | | Shown on the badge's page |
| icon | text | no | | One of the app's practice icons: `soil`, `cover`, `leaf`, `water`, `flower`, or `community` |
| position | integer | no | | Order on the Badges tab. Unique |
| duration_months | integer | no | 12 | How long a badge of this type stays valid, and how recent an approval must be to count toward one |
| active | boolean | no | true | Inactive types can't be earned and aren't shown to farms; badges already issued stay verifiable |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (name), unique (position), check (name is not blank), check (icon is one of the six), check (duration_months > 0)

The six: Soil Health (`soil`), Cover Cropping (`cover`), No-Till (`leaf`), Water Care (`water`), Biodiversity (`flower`), and Community (`community`), each for 12 months.

### badges
One badge earned by one farm for one badge type (decided 2026-11-11). `public_id` is the identifier shown publicly.

- **Issued automatically** in the same transaction as the review approval that completes the badge type: every active criterion of the type has an approved submission from the farm, decided within the type's `duration_months` ([api.md](api.md) §6.3). Approvals against an earlier version of a criterion count; inactive criteria don't. A type with no active criteria can't be earned.
- **Expiry:** `expires_at` is `granted_at` plus the type's `duration_months`. After that the badge is expired. There's no stored expired status; verification works it out from the date, so no job is needed.
- **Renewing:** approvals older than the duration don't count, so the farm resubmits.
  - After a badge expires, completing the type again issues a new badge with a new `public_id`, and the old one verifies as expired.
  - Before it expires, getting every criterion approved again, each after the approvals the badge was issued or last renewed from, renews the same badge: `expires_at` moves to that approval's date plus the duration. The badge keeps its `public_id` and `granted_at`, and its `badge_submissions` switch to the approvals that renewed it.
- **Adding a criterion** to a type doesn't affect badges already issued. They stay valid until they expire, and the new criterion counts at renewal.
- **Revoking:** administrators only, with a reason ([api.md](api.md) §6.7). A revoked badge stays verifiable as revoked. The farm can earn the type again, but approvals decided before the revocation don't count toward a new one, so it resubmits.
- **Expiring early** (decided 2026-11-17): administrators only, with a reason. `expires_at` moves to the moment it's done, so the badge verifies as expired. As with revoking, approvals decided before it don't count toward the type again.
- **Every manual change** (revoking or expiring early) is kept in [badge_status_changes](#badge_status_changes), with the administrator, the reason, and the date, which is when the administrator acted.
- **Deleting a farm** deletes its badges, which then verify as not found.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| public_id | uuid | no | gen_random_uuid() | Unique. Public identifier; the only badge ID exposed outside the database |
| farm_id | uuid | no | | FK → farms.id, on delete cascade (a farm's badges are deleted with it). Indexed |
| badge_type_id | uuid | no | | FK → badge_types.id, on delete restrict. Indexed |
| status | badge_status | no | 'valid' | Changes only through revocation |
| granted_at | timestamptz | no | now() | When the badge was issued |
| expires_at | timestamptz | no | | `granted_at` plus the type's `duration_months`, set when issued. Moved when the badge is renewed before it expires |
| revoked_at | timestamptz | yes | | Set when revoked |
| revoked_reason | text | yes | | The administrator's reason. Never shown publicly |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (public_id); check (expires_at is after granted_at); check (status is `revoked` exactly when revoked_at and a nonblank revoked_reason are set); at most one valid badge per farm and badge type at a time: no two `valid` badges for the same farm and type have overlapping `granted_at` to `expires_at` periods (an exclusion constraint).

### badge_submissions
Junction between a badge and the approved submissions it was issued or last renewed from: one per criterion of the badge type at that time. Verification lists their criteria.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| badge_id | uuid | no | | PK; FK → badges.id, on delete cascade |
| evidence_submission_id | uuid | no | | PK; FK → evidence_submissions.id, on delete cascade. Indexed |
| review_decision_id | uuid | no | | FK → review_decisions.id, on delete cascade: the review that approved the submission (iteration plan 4B, decided 2026-11-17) |
| approved_by | uuid | no | | FK → profiles.id, on delete restrict: that review's reviewer. Indexed. Not readable by farms directly; the farm and administrators read reviewers' names through `badge_approvals()` ([api.md](api.md) §6.7) |
| approved_at | timestamptz | no | | When it was approved |

**Constraints:** primary key (badge_id, evidence_submission_id). Rows are written only when the badge is issued or renewed, for approved submissions of the badge's farm whose criteria belong to the badge's type. A trigger fills the review, reviewer, and date from the submission's approved review, whatever the write gives, and refuses a submission with no approval, so a badge can't be linked to anything a reviewer didn't approve.

### badge_status_changes
The append-only history of manual changes to a badge's status (iteration plan 4C, decided 2026-11-17): revoking, and expiring early.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| badge_id | uuid | no | | FK → badges.id, on delete cascade. Indexed |
| from_status | text | no | | `valid` or `expired`: what the badge showed before |
| to_status | text | no | | `revoked` or `expired` |
| reason | text | no | | The administrator's reason, not blank. Never shown publicly |
| changed_by | uuid | yes | | FK → profiles.id, on delete restrict: the administrator. Indexed. Null only for revocations made by SQL before this table existed, filled in from the audit log where it had one |
| effective_at | timestamptz | no | now() | When the change took effect: when the administrator made it |
| created_at | timestamptz | no | now() | |

**Constraints:** written only by `revoke_badge()` and `expire_badge()` ([api.md](api.md) §6.7). Rows are never changed, and are deleted only with their badge. Administrators read them; nobody else does.

### volunteer_opportunities
One volunteer opportunity posted by a farm. Only approved farms post or change volunteer opportunities, and only their own (decided 2026-11-11). Posting publishes at once; there are no drafts (decided 2026-11-15).

Derived, not stored: an opportunity is full when its count of signups with status `signed_up` or `complete` equals `capacity`, and it has ended once `end_at` has passed. Both are worked out when read.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| farm_id | uuid | no | | FK → farms.id, on delete cascade: deleting a farm deletes its opportunities (decided 2026-11-16). Indexed. Can't change |
| title | text | no | | Not blank, at most 100 characters |
| description | text | yes | | At most 1,000 characters |
| capacity | integer | no | | From 1 to 500 (decided 2026-11-15) |
| start_at | timestamptz | no | | In the future when the opportunity is posted or rescheduled |
| end_at | timestamptz | no | | After `start_at`. The schedule is one date with a start and an end time, entered in the farm's time zone |
| status | volunteer_opportunity_status | no | 'accepting_volunteers' | The farm switches between the two |
| token_amt | integer | no | | Tokens of the posting farm credited per completed signup. Must be >= zero (check constraint) |
| completion_requirements | text | yes | | At most 1,000 characters |
| safety_info | text | yes | | At most 1,000 characters |
| accessibility_features | text[] | no | '{}' | Any of `wheelchair_accessible`, `moderate_physical_activity`, and `outdoor_terrain`, the Create opportunity form's choices |
| accessibility_info | text | yes | | Free text beside the choices. At most 1,000 characters |
| cancelled_at | timestamptz | yes | | When the farm cancelled it, before its start; null if it hasn't. Final (decided 2026-11-17) |
| cancelled_reason | text | yes | | The farm's optional reason for cancelling, shown to its volunteers. At most 500 characters |
| terms_version | integer | no | 1 | The current version of its terms in `volunteer_opportunity_terms`. Set only by a trigger: 1 when posted, one more whenever a term changes (decided 2026-11-17) |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** check (title is not blank and at most 100 characters), check (capacity from 1 to 500), check (end_at after start_at), check (token_amt >= 0), check (each long text at most 1,000 characters), check (accessibility_features only from the fixed list), check (cancelled_reason is set only with cancelled_at, not blank, at most 500 characters), check (a cancelled opportunity is `not_accepting_volunteers`)

**While anyone is signed up** (any signup that isn't cancelled), a trigger keeps `token_amt`, `start_at`, `end_at`, and `completion_requirements` from changing, and `capacity` from going below the spots taken. The locks lift if everyone withdraws. **Deleting** an opportunity is refused once anyone has ever signed up, since signups are kept (decided 2026-11-15). Deleting the farm itself deletes all its opportunities and their signups (decided 2026-11-16), as it does its badges.

**Cancelling** (decided 2026-11-17): the owning farm cancels an opportunity before it starts, through `cancel_volunteer_opportunity()` ([api.md](api.md) §6.13), which sets `cancelled_at`, the optional `cancelled_reason`, and `not_accepting_volunteers` together. The app can't write either column directly. A trigger refuses any later change to a cancelled opportunity, and cancelling one that has started, whichever way the row is changed. Its signups are kept as they were; nobody can join or withdraw, and none can be marked, so none is credited.

### volunteer_opportunity_terms
Each version of an opportunity's disclosed terms (iteration plan 3B, decided 2026-11-17). The terms are the schedule, token amount, completion requirements, safety information, and accessibility; not the title, description, or capacity. A trigger on `volunteer_opportunities` adds version 1 when it's posted and the next version whenever one of these changes, whichever way the row is changed. Opportunities posted before this table existed got their terms at the time as version 1.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| volunteer_opportunity_id | uuid | no | | PK; FK → volunteer_opportunities.id, on delete cascade |
| version | integer | no | | PK; from 1 |
| start_at | timestamptz | no | | |
| end_at | timestamptz | no | | |
| token_amt | integer | no | | >= 0. What a signup that accepted this version is credited on completion |
| completion_requirements | text | yes | | |
| safety_info | text | yes | | |
| accessibility_features | text[] | no | | |
| accessibility_info | text | yes | | |
| created_at | timestamptz | no | now() | When this version was made |

**Constraints:** primary key (volunteer_opportunity_id, version). A version is never changed, and is deleted only with its opportunity. The app can't read or write the table; `volunteer_opportunity_terms_version()` ([api.md](api.md) §6.4) gives a farm its versions and a member the version they accepted.

### volunteer_signups
One volunteer's signup for one volunteer opportunity. Only community members can sign up for volunteer opportunities.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| volunteer_opportunity_id | uuid | no | | FK → volunteer_opportunities.id, on delete cascade, which happens only when the farm is deleted. Indexed |
| profile_id | uuid | no | | FK → profiles.id, on delete cascade: deleting a member deletes their signups (decided 2026-11-16). Indexed |
| status | volunteer_signup_status | no | 'signed_up' | |
| signed_up_at | timestamptz | no | now() | |
| cancelled_at | timestamptz | yes | | Null unless cancelled |
| reason_incomplete | text | yes | | Filled in by the farm when required |
| terms_version | integer | no | | The terms version the member accepted when joining; with `volunteer_opportunity_id`, FK → volunteer_opportunity_terms, on delete cascade. Rejoining after withdrawing accepts the version current then (decided 2026-11-17) |
| terms_accepted_at | timestamptz | no | | When the member accepted it |
| decided_at | timestamptz | yes | | When the farm marked it complete or incomplete. Set exactly when it's one of those |
| decided_by | uuid | yes | | FK → profiles.id, on delete cascade: the farm account that decided; null when SQL did. Deleting that account deletes the farm and its signups anyway |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (volunteer_opportunity_id, profile_id), check (cancelled_at is set exactly when status is cancelled), check (reason_incomplete is set exactly when status is incomplete, at most 500 characters), check (decided_at is set exactly when status is complete or incomplete), foreign key (volunteer_opportunity_id, terms_version) → volunteer_opportunity_terms

**The farm's decision is final** (iteration plan 3C, decided 2026-11-17): a trigger refuses any change to a complete or incomplete signup's status, reason, decision time, or accepted terms, whichever way the row is changed. A signup added by SQL without them gets the opportunity's current version, accepted when it signed up, and a decision time if it's already decided.

Signups aren't deleted on their own; a withdrawal is kept as cancelled. A signup's `cancelled` means the member withdrew; when the farm cancels the opportunity, its signups keep their status, and the opportunity's `cancelled_at` says so. They go only when their farm or their member is deleted. They're written only through `join_volunteer_opportunity()` and `withdraw_volunteer_signup()` ([api.md](api.md) §6.4 and §6.5), and later by the farm's completion function (§6.6). A member reads their own; a farm sees its volunteers' names and statuses only through a function.

### notifications
Durable in-app notices for community members who are signed up when a farm changes or cancels an opportunity (GLE-191). One farm save creates at most one notice per active signup, naming every user-facing field changed. Withdrawn volunteers receive none.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| profile_id | uuid | no | | FK → profiles.id, on delete cascade. The recipient; indexed with created_at and id |
| volunteer_opportunity_id | uuid | yes | | FK → volunteer_opportunities.id, on delete set null; indexed. Null once the opportunity is gone, so a member still sees that it was cancelled after its farm deletes its account (decided 2026-12-07); the title and message carry the details |
| kind | notification_kind | no | | Changed or cancelled |
| title | text | no | | Nonblank, safe display title |
| message | text | no | | Nonblank description of the changed fields or cancellation reason |
| changed_fields | text[] | no | | At least one user-facing field |
| created_at | timestamptz | no | now() | |
| read_at | timestamptz | yes | | Set through the read RPCs; never before created_at |

Only the recipient can select a row. The app cannot insert, update, or delete notifications directly: an opportunity trigger creates them, as does a farm deleting its account ([api.md](api.md) §3.2), and the protected functions in [api.md](api.md) §6.19 mark them read.

### token_transactions
Ledger of token movements. Each row is one of three kinds, recorded in `kind`:
- **Credit:** tokens earned for a completed volunteer signup, one per signup. `volunteer_signup_id` is set and `amount` is zero or greater.
- **Exchange:** a member's tokens spent on a quantity of one product, as a negative entry. The member redeems it themselves, and it's recorded at once (decided 2026-12-08; [API](api.md) §6.8). The farm marks each one handed over in [redemption_handovers](#redemption_handovers), since these rows never change. `product_id` and `quantity` are set and `amount` is the negative of the product's `token_value` at the time of the exchange times `quantity`, so later price changes don't alter past exchanges.
- **Correction:** an adjustment that fixes an earlier row, made only by an administrator. `corrects_transaction_id` points to the row being fixed and `amount` is the positive or negative adjustment. A row can be corrected more than once.

**Append-only:** rows are never updated or deleted, enforced by a trigger. Mistakes are fixed only by adding correction rows. The one exception: deleting a farm deletes its ledger rows, and deleting a member deletes theirs, since a farm's tokens can be spent nowhere else (decided 2026-11-16). Token balances are not stored on profiles or farms; they are calculated from this ledger.

**Tokens are per farm:** each farm issues its own tokens, and they aren't interchangeable between farms. `farm_id` records whose tokens a row moves: for a credit, the farm that posted the opportunity; for an exchange, the farm that offers the product; for a correction, the same farm as the corrected row. A profile's tokens from one farm can be exchanged only for that farm's products.

The server function that writes a row sets `profile_id` and `farm_id` from the server-side signup, opportunity, product, or corrected-row records, never from the request, and they must match those records. Credit and exchange amounts also come from those records; only a correction's amount is supplied by the administrator. An exchange or correction must lock the profile's balance at that farm and is rejected if it would bring the balance below zero, so concurrent requests can't overspend.

A trigger refuses any row whose member, farm, or credit or exchange amount doesn't match the records behind it, however the row is written.

Derived balance, as a view: `profile_token_balances`, the sum of `amount` per profile and farm. It reads the ledger as the caller (`security_invoker`), so a member sees only their own balances. One row per profile and farm the profile has transactions with. Columns: `profile_id`, `farm_id`, `token_balance`. A balance is never negative.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| kind | token_transaction_kind | no | | |
| profile_id | uuid | no | | FK → profiles.id, on delete cascade (decided 2026-11-16). The profile whose balance changes: the volunteer for a credit, the exchanging member for an exchange, the corrected row's profile for a correction |
| farm_id | uuid | no | | FK → farms.id, on delete cascade (decided 2026-11-16). Indexed. The farm whose tokens are moved |
| volunteer_signup_id | uuid | yes | | FK → volunteer_signups.id, on delete cascade, which happens only when its farm or member is deleted. Unique (a signup is credited at most once). Set on credits only |
| product_id | uuid | yes | | FK → products.id, checked at the end of the statement, so a farm's deletion can take its products with these rows, while a product with exchanges can't be deleted on its own. Indexed. Set on exchanges only. One product per exchange |
| quantity | integer | yes | | Set on exchanges only: how many units of the product were exchanged. Must be greater than zero (check constraint) |
| corrects_transaction_id | uuid | yes | | FK → token_transactions.id, checked at the end of the statement. Indexed. Set on corrections only: the row being fixed |
| request_id | uuid | yes | | Unique. Set on exchanges and corrections: the client generates one per attempt, so a retried request returns the existing row instead of applying it again |
| amount | integer | no | | Zero or greater for a credit, less than zero for an exchange, not zero for a correction (check constraint) |
| created_at | timestamptz | no | now() | |

**Constraints:** unique (volunteer_signup_id), unique (request_id); check that each row's columns match its `kind`:
- `credit`: `volunteer_signup_id` set, `amount >= 0`; `product_id`, `quantity`, `corrects_transaction_id`, and `request_id` null
- `exchange`: `product_id`, `request_id` set, `quantity > 0`, `amount < 0`; `volunteer_signup_id` and `corrects_transaction_id` null
- `correction`: `corrects_transaction_id`, `request_id` set, `amount <> 0`; `volunteer_signup_id`, `product_id`, and `quantity` null

**Indexes:** (profile_id, farm_id), for balance lookups

### redemption_handovers
When a farm handed over a redemption (an exchange row in [token_transactions](#token_transactions)) to the member who redeemed it (decided 2026-12-08; [API](api.md) §6.23). A redemption with no row here is waiting for pickup. Written only by `mark_redemption_handed_over()`; no role reads or writes the table directly. There's no undo yet ([remaining work plan](plans/remaining-work-plan.md), Decisions needed first).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| exchange_id | uuid | no | | PK. FK → token_transactions.id, on delete cascade, which happens only when its farm or member is deleted. Audit rows are logged against it, so they read as the redemption's |
| handed_over_at | timestamptz | no | now() | |

### invitations
One administrator-issued invitation for a reviewer or administrator, one row per email address. It is the server-side record the role comes from ([api.md](api.md) §3 and §6.10).

Invitations use Supabase's invitation links: creating one creates the invitee's `auth.users` row straight away, and the sign-up trigger creates their profile from this row at that moment, matching it by the invitation's `id`, which the Edge Function passes along. Supabase emails the link to the invitee, or the sending administrator passes it on themselves ([api.md](api.md) §6.10), and the invitee opens it and sets a password.

**Server-only:** Row Level Security is on with no policies, and app users have no privileges on the table. Only database functions and the invite Edge Function read or write it.

Derived status, not stored:
- **Pending:** `accepted_at` is null and `expires_at` is in the future.
- **Expired:** `accepted_at` is null and `expires_at` has passed. An expired invitation can be re-sent: the row is updated in place, Supabase reuses the invitee's never-used login and issues a new link (the previous link stops working), and the profile's role and name are updated to match.
- **Accepted:** `accepted_at` is set.
- **Revoked:** `revoked_at` is set (admin and volunteering plan entry 8.3, decided 2026-11-17). Only a pending invitation can be revoked. Revoking deletes the invitee's profile, then their login, so the link stops working and the invitation grants nothing: the sign-up trigger and accepting ignore it. The row is kept.

An email with a pending or accepted invitation, or with any other existing account, can't be invited. If an accepted invitee's account has since been deleted, the email can be invited again, like an expired one, and so can a revoked invitation's, which clears `revoked_at`. A reviewer or administrator who deletes their own account deletes their invitation with it, since it holds their email and name ([api.md](api.md) §3.2); inviting the email again then creates a new one.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| email | text | no | | Unique. Stored in lowercase (check constraint) |
| role | user_role | no | | Must be `reviewer` or `admin` (check constraint) |
| name | text | no | | The invitee's name, used for their profile. Must not be blank (check constraint). Where it's entered is for the UI team to decide; the profile is created when the invitation is sent, so it's needed then |
| invited_by | uuid | yes | | FK → profiles.id, on delete set null. The administrator who sent (or last re-sent) it; null if that account was deleted |
| expires_at | timestamptz | no | | 24 hours after it was sent or re-sent, matching Supabase's invitation link |
| accepted_at | timestamptz | yes | | Set when the invitee finishes setting a password; null until then |
| revoked_at | timestamptz | yes | | Set when an administrator revokes the pending invitation; cleared if the email is invited again. Never set together with `accepted_at` (check constraint) |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (email), check (email = lower(email)), check (role in ('reviewer', 'admin')), check (name is not blank), check (revoked_at is null or accepted_at is null)

## Enums

### user_role (enum)
Used by `profiles.role` and `invitations.role`.

| Value |
|---|
| farm |
| community_member |
| reviewer |
| admin |

### consent_type (enum)
Used by `consents.type`. Will expand to cover more types of user consents as necessary. 

| Value |
|---|
| data_collection_consent |

### product_category (enum)
Used by `products.category`. The prototype's product categories, plus `other` for anything else.

| Value |
|---|
| vegetables |
| fruits |
| grains |
| dairy |
| eggs |
| honey |
| herbs |
| flowers |
| meat |
| poultry |
| other |

### evidence_submission_status (enum)
Used by `evidence_submissions.status`. See [evidence_submissions](#evidence_submissions) for how a submission moves between them.

| Value |
|---|
| draft |
| submitted |
| needs_clarification |
| approved |
| rejected |

### evidence_field_type (enum)
Used by `evidence_fields.field_type`.

| Value | Answer |
|---|---|
| image | Up to 5 JPEG images |
| file | Up to 5 PDF documents |
| date | A date |
| text | Written text |

### volunteer_opportunity_status (enum)
Used by `volunteer_opportunities.status`.

| Value |
|---|
| accepting_volunteers |
| not_accepting_volunteers |

Ended isn't stored; it's worked out from `end_at` (decided 2026-11-15).

### volunteer_signup_status (enum)
Used by `volunteer_signups.status`.

| Value |
|---|
| signed_up |
| cancelled |
| complete |
| incomplete |

### notification_kind (enum)
Used by `notifications.kind`.

| Value |
|---|
| volunteer_opportunity_changed |
| volunteer_opportunity_cancelled |

### review_decision_outcome (enum)
Used by `review_decisions.decision`. `in_progress` is a review a reviewer has started and not finished; the others are final.

| Value |
|---|
| approved |
| rejected |
| requires_clarification |
| in_progress |

### badge_status (enum)
Used by `badges.status`. Expired isn't a status: a valid badge is expired once its `expires_at` has passed.

| Value |
|---|
| valid |
| revoked |

### token_transaction_kind (enum)
Used by `token_transactions.kind`.

| Value |
|---|
| credit |
| exchange |
| correction |

### badge_type (enum, dropped)
Badge types are a table, [badge_types](#badge_types), not an enum (decided 2026-11-11). The placeholder `badge_type` enum is dropped.

### audit_log
**Append-only:** rows are never deleted, by any role, including the rows of a farm or member that has since been deleted, and never updated, with one exception, enforced by the same trigger: when someone deletes their own account ([api.md](api.md) §3.2), `delete_account()` blanks the data of every row about a record it deleted down to the row's IDs (`id` and the `…_id` columns), once, and sets `redacted_at` (decided 2026-12-07). Who did what to which record, and when, stays. Nothing else in a row can change, and the trigger allows even that only when the function asks for it in the same transaction. Logs every create, update, and delete on the tables that hold user or farm data, recording which user made the change. Kept indefinitely, to meet the business requirement to record all actions for accountability. Shape decided 2026-11-17 ([audit log plan](plans/audit-log-plan.md)).

Lives in the `audit` schema, which the public API doesn't expose and no application role can use. Each logged table fires `audit.log_change()` after every insert, update, and delete, in the same transaction as the change:
- **Logged:** every table in `public` except `state_time_zones`, which is reference data set by migration. Supabase's own `auth` and `storage` tables aren't logged.
- **Not recorded:** an update that changes nothing but `updated_at`, and anything that happened before the log existed, such as the six badge types created by migration.

The data columns copy whole rows, so they hold private evidence answers, file paths, and contact details. Only `admin_audit_events()` reads them, for administrators, and it never returns private values ([api.md](api.md) §6.17).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| profile_id | uuid | yes | | The user who made the change (see below). Null when nobody is recorded. Not a foreign key, so a deleted account's rows stay |
| table_name | text | no | | The table where the change took place |
| record_id | uuid | no | | The changed row's `id`. An `evidence_submission_fields` row is recorded against its `evidence_submission_id`, and a `badge_submissions` row against its `badge_id` |
| action | audit_action | no | | |
| old_data | jsonb | yes | | The whole row before the change. Null for create |
| new_data | jsonb | yes | | The whole row after the change. Null for delete |
| transaction_id | xid8 | no | pg_current_xact_id() | Groups the rows one action wrote, such as a review decision with the badge it issues |
| changed_at | timestamptz | no | clock_timestamp() | The time of the change itself, not of its transaction's start, so one transaction's rows keep their order |
| redacted_at | timestamptz | yes | | When the row's data was blanked down to its IDs because its account was deleted; null otherwise. Events built from such rows have no names or field values |

**Who a change is recorded against:**
- the signed-in user, whenever there is one, including through database functions;
- for a public sign-up, or the first administrator's, the new account;
- for an invitation, and the invitee's account it creates or updates, the administrator who sent it. Supabase's sign-up and the invite function run with nobody signed in, so `handle_new_user()` and `prepare_invitation()` name the user themselves;
- for deleting your own account, the person deleting it, named by `delete_account()`;
- otherwise nobody: SQL, Supabase Studio, the seed's own steps, scheduled jobs, and the invite function undoing an invitation it couldn't send.

### audit_action (enum)
In the `audit` schema. Used by `audit_log.action`.

| Value |
|---|
| create |
| update |
| delete |

## Relationships

How entities connect. The foreign key lives on the "From" side. Cardinality is read from From to To.

| From | To | Cardinality | Notes |
|---|---|---|---|
| profiles.id | auth.users.id | 1:1 | Shared ID |
| consents.profile_id | profiles | N:1 | |
| farms.profile_id | profiles | 1:1 | Unique: one farm per profile. Deleted with the profile |
| products.farm_id | farms | N:1 | Deleted with the farm |
| criteria.badge_type_id | badge_types | N:1 | Each criterion counts toward exactly one badge type |
| evidence_fields.criteria_id | criteria | N:1 | |
| evidence_submissions.farm_id | farms | N:1 | Deleted with the farm |
| evidence_submissions.criteria_id | criteria | N:1 | |
| evidence_submission_fields.evidence_submission_id | evidence_submissions | N:1 | Junction. Deleted with the submission |
| evidence_submission_fields.evidence_field_id | evidence_fields | N:1 | Junction |
| review_decisions.evidence_submission_id | evidence_submissions | N:1 | One per review round. Deleted with the submission |
| review_decisions.reviewer_id | profiles | N:1 | Keeps a reviewer's account from being deleted, as do `badge_submissions.approved_by` and an administrator's `badge_status_changes.changed_by` ([api.md](api.md) §3.2). A review still in progress is released instead |
| badges.farm_id | farms | N:1 | Deleted with the farm |
| badges.badge_type_id | badge_types | N:1 | |
| badge_submissions.badge_id | badges | N:1 | Junction. Deleted with the badge |
| badge_submissions.evidence_submission_id | evidence_submissions | N:1 | Junction. Deleted with the submission. A badge cites one approved submission per criterion of its type |
| volunteer_opportunities.farm_id | farms | N:1 | Deleted with the farm |
| volunteer_signups.volunteer_opportunity_id | volunteer_opportunities | N:1 | Deleted with the opportunity, which happens only when its farm is deleted |
| volunteer_signups.profile_id | profiles | N:1 | Deleted with the member |
| token_transactions.profile_id | profiles | N:1 | Deleted with the member |
| token_transactions.farm_id | farms | N:1 | The farm whose tokens are moved. Deleted with the farm |
| token_transactions.volunteer_signup_id | volunteer_signups | 1:1, nullable | Unique: one credit per signup. Credits only. Deleted with the signup, which goes only with its farm or member |
| token_transactions.product_id | products | N:1, nullable | Exchanges only |
| token_transactions.corrects_transaction_id | token_transactions | N:1, nullable | Corrections only. Self-reference; a row can have many corrections |
| redemption_handovers.exchange_id | token_transactions | 1:1 | Exchanges only. Deleted with its ledger row |
| invitations.invited_by | profiles | N:1, nullable | Set to null if the sending administrator's account is deleted |
| notifications.profile_id | profiles | N:1 | Deleted with the member |
| notifications.volunteer_opportunity_id | volunteer_opportunities | N:1, nullable | Set to null when the opportunity goes, so the notification stays (decided 2026-12-07) |

## File storage
Evidence files pass through two stages in Supabase Storage: a temporary staging bucket, then a final bucket. Documents must be PDFs, and images are stored as JPEG. The app converts images to JPEG on device with `expo-image-manipulator` before upload. The server checks that each file is a PDF or JPEG, but it doesn't convert anything.

### Stage 1: upload to staging
1. The app asks an Edge Function for an upload. The function generates an `upload_id` (UUID) and returns a signed upload token for `{profile_id}/{upload_id}` in the staging bucket ([api.md §7.1](api.md#71-prepare-upload)).
2. `profile_id` comes from the user's session, so the path doesn't need the submission. The app uploads the file to that path with the token.

### Stage 2: process and store
3. The Edge Function validates the file and rejects anything that isn't a PDF or JPEG. Rejected files are deleted from staging.
4. The accepted file is stored in the final bucket as `{farm_id}/{evidence_submission_id}/{evidence_field_id}/{upload_id}.{ext}`. The farm comes from the submission's `farm_id`, which is the foreign key chain: submission → farm → profile.
5. The field's folder path, `{farm_id}/{evidence_submission_id}/{evidence_field_id}/`, is saved to `evidence_submission_fields.path`, and the staging file is deleted.

Files are accepted only while the submission is `draft` or `needs_clarification`, and only for `image` fields (JPEG) or `file` fields (PDF). A field holds at most 5 files; the farm can remove one of its own files while the submission is editable ([api.md §7.4](api.md#74-remove-a-file)). Once it's submitted, the database refuses removing or moving its files, whoever asks.

### Access and limits
- Both buckets are private. Users can write only to their own folder in staging, and nothing in staging is readable by users.
- Images are resized on device to a maximum of 1000×1000 pixels before upload. The server rejects any image larger than that.
- Maximum PDF size is 10 MB.
- At most 5 files per evidence field.
- Deleting a farm deletes its folder in the final bucket along with its submissions, so its evidence doesn't outlive the account ([security.md](security.md)). The submissions go at once; an hourly cleanup job then deletes any final-bucket file whose submission no longer exists.
- Staging uploads are deleted by the same job 24 hours after they're written, finalized or not.
- File sizes and total bucket size for the pilot must stay within the limits given by Supabase's free plan, which can be changed down the line as the client requires. 




Farm account names (2026-11-08): the account holder and farm contact are the
same person. Database triggers synchronize profiles.name and farms.contact_person
in the same transaction when either changes. Missing contact values fall back
to the profile name. Existing nonblank farm contact names take precedence during
migration; signup metadata is historical and is not the current display name.
