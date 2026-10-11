## Purpose
This file defines the Green Leaf database schema: its entities, their columns and constraints, the relationships between them, and the enums and file storage rules they depend on. It is the authoritative reference for the schema. It also details how files (documents/images) are uploaded and stored. 

## Entities
Below are the entities contained in the PostgreSQL database hosted by Supabase, their attributes, and connections to other entities, as well as a table which documents all relationships.

### auth.users
Supabase-managed table. Supabase also stores the password hash and other auth fields here, and manages them. Only `id` and `email` appear in our schema, and our migrations don't create or change this table.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | | PK; referenced by profiles.id |
| email | text | no | | |

### profiles
One row per user profile.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | | PK; FK → auth.users.id, on delete cascade. Same value as the auth user's id |
| name | text | no | | |
| role | user_role | no | | |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### consents
One data collection consent given by a profile, with its grant and revoke dates.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| profile_id | uuid | no | | FK → profiles.id, on delete restrict. Indexed |
| type | consent_type | no | | |
| version | text | no | | |
| granted_at | timestamptz | no | | |
| revoked_at | timestamptz | yes | | Null while the consent is active |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### farms
One farm, owned by exactly one profile.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| profile_id | uuid | no | | FK → profiles.id, on delete restrict. Unique (one farm per profile). Indexed |
| farm_name | text | no | | |
| description | text | yes | | |
| setup_at | timestamptz | yes | | |
| listed_status | boolean | no | false | |
| approval_status | boolean | no | false | |
| contact_phone | text | yes | | |
| contact_email | text | yes | | |
| contact_person | text | yes | | |
| address_street | text | yes | | |
| address_city | text | yes | | |
| address_state | text | yes | | |
| address_zip | text | yes | | |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (profile_id)

**Time zone:** for now, all farms are constrained to the project's single fixed time zone, so every volunteer time displays in that zone. Per-farm time zones are not yet implemented.

### products
One product, offered by exactly one farm.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| farm_id | uuid | no | | FK → farms.id, on delete restrict. Indexed |
| name | text | no | | |
| category | product_category | no | | |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### criteria
One criterion of a badge type. Evidence fields that make up its rubric point here through `evidence_fields.criteria_id`.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| badge_type | badge_type | yes | | The badge type this criterion belongs to |
| name | text | no | | |
| description | text | yes | | |
| active | boolean | no | true | |
| version | integer | no | 1 | |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### evidence_fields
One evidence field, required by exactly one criterion.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| criteria_id | uuid | no | | FK → criteria.id, on delete restrict. Indexed |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### evidence_submissions
One evidence submission from a farm.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| farm_id | uuid | no | | FK → farms.id, on delete restrict. Indexed |
| criteria_id | uuid | no | | FK → criteria.id, on delete restrict. Indexed |
| review_decision_id | uuid | yes | | FK → review_decisions.id, on delete restrict. Indexed. Null until reviewed |
| status | evidence_submission_status | no | 'pending' | |
| summary | text | yes | | |
| submitted_at | timestamptz | yes | | Null until the submission is sent |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### evidence_submission_fields
Junction between an evidence submission and an evidence field: the farm's answer to that field in that submission. One row per submission and field pair.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| evidence_submission_id | uuid | no | | PK; FK → evidence_submissions.id, on delete restrict |
| evidence_field_id | uuid | no | | PK; FK → evidence_fields.id, on delete restrict. Indexed |
| path | text | yes | | Folder path in Supabase Storage holding this field's files |
| description | text | yes | | |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** primary key (evidence_submission_id, evidence_field_id)

### review_decisions
One review decision on one or more evidence submissions. Each submission links to its decision through `evidence_submissions.review_decision_id`, so a decision with many submissions needs no foreign key here. Only users with the reviewer role can make review decisions.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| reviewer_id | uuid | no | | FK → profiles.id, on delete restrict. Indexed |
| decision | review_decision_outcome | no | 'in_progress' | |
| reason | text | yes | | |
| submitted_at | timestamptz | yes | | Null while review is in progress |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** every review decision must have at least one linked evidence submission. The schema can't enforce this from the decision side, so the verify function must create the decision and link its submissions in one transaction.

### badges
One badge earned by one farm. `public_id` is the identifier shown publicly; it links to the farm's evidence submissions and approval reasons.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| public_id | uuid | no | gen_random_uuid() | Unique. Public identifier; the only ID exposed outside the database |
| farm_id | uuid | no | | FK → farms.id, on delete restrict. Indexed |
| evidence_submission_id | uuid | yes | | FK → evidence_submissions.id, on delete restrict. Indexed. Null until the badge is granted |
| badge_type | badge_type | no | | |
| status | badge_status | no | 'valid' | |
| granted_at | timestamptz | no | now() | Set when the badge is granted. Serves as the creation time |
| revoked_at | timestamptz | yes | | Null unless revoked |

**Constraints:** unique (public_id)

### volunteer_opportunities
One volunteer opportunity posted by a farm. Only farms can post volunteer opportunities.

Derived: an opportunity is full when its count of signups with status `signed_up` or `complete` equals `capacity`. Computed from `volunteer_signups` when read, not stored. Opportunities with a null capacity are never full.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| farm_id | uuid | no | | FK → farms.id, on delete restrict. Indexed |
| title | text | no | | |
| description | text | yes | | |
| capacity | integer | yes | | |
| start_at | timestamptz | yes | | |
| end_at | timestamptz | yes | | |
| status | volunteer_opportunity_status | no | 'accepting_volunteers' | |
| token_amt | integer | no | | Must be >= zero (check constraint) |
| accessibility_info | text | yes | | |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** check (token_amt >= 0)

### volunteer_signups
One volunteer's signup for one volunteer opportunity. Only community members can sign up for volunteer opportunities.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| volunteer_opportunity_id | uuid | no | | FK → volunteer_opportunities.id, on delete restrict. Indexed |
| profile_id | uuid | no | | FK → profiles.id, on delete restrict. Indexed |
| status | volunteer_signup_status | no | 'signed_up' | |
| signed_up_at | timestamptz | no | now() | |
| cancelled_at | timestamptz | yes | | Null unless cancelled |
| reason_incomplete | text | yes | | Filled in by the farm when required |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

**Constraints:** unique (volunteer_opportunity_id, profile_id)

### token_transactions
Ledger of tokens credited for volunteer signups, one transaction per signup. **Append-only:** rows are never updated or deleted. Corrections are made by adding new rows. Token balances are not stored on profiles or farms; they are calculated from this ledger.

Derived balance, as a view: `profile_token_balances`, the sum of `amount` per profile, joined through `volunteer_signups`. Columns: `profile_id`, `token_balance`.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| volunteer_signup_id | uuid | no | | FK → volunteer_signups.id, on delete restrict. Unique (a signup is credited at most once) |
| amount | integer | no | | Must be zero or greater (check constraint) |
| credited_at | timestamptz | no | now() | |

**Constraints:** unique (volunteer_signup_id), check (amount >= 0)

## Enums

### user_role (enum)
Used by `profiles.role`.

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
Used by `products.category`. Placeholder: values to be defined after discussions with stakeholders.

### evidence_submission_status (enum)
Used by `evidence_submissions.status`.

| Value |
|---|
| approved |
| pending |
| denied |

### volunteer_opportunity_status (enum)
Used by `volunteer_opportunities.status`.

| Value |
|---|
| accepting_volunteers |
| not_accepting_volunteers |
| ended |

### volunteer_signup_status (enum)
Used by `volunteer_signups.status`.

| Value |
|---|
| signed_up |
| cancelled |
| complete |
| incomplete |

### review_decision_outcome (enum)
Used by `review_decisions.decision`.

| Value |
|---|
| approved |
| rejected |
| requires_clarification |
| in_progress |

### badge_status (enum)
Used by `badges.status`.

| Value |
|---|
| valid |
| invalid |

### badge_type (enum)
Used by `badges.badge_type` and `criteria.badge_type`. Placeholder: values to be defined.

| Value |
|---|



### audit_log
**Append-only:** rows are never updated or deleted. Logs every create, update, and delete on any table, recording which user made the change. Kept to meet the business requirement to record all actions for accountability.

Lives in a separate schema that the public API cannot read. Every table that holds user or farm data fires a log trigger after each insert, update, and delete, so every table except `audit_log` itself is logged.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK |
| profile_id | uuid | no | | The user who made the change. Not a foreign key |
| table_name | text | no | | The table where the change took place |
| action | audit_action | no | | |
| old_data | text | yes | | Null for create |
| new_data | text | yes | | Null for delete |
| changed_at | timestamptz | no | now() | |

### audit_action (enum)
Used by `audit_log.action`.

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
| farms.profile_id | profiles | 1:1 | Unique: one farm per profile |
| products.farm_id | farms | N:1 | |
| evidence_fields.criteria_id | criteria | N:1 | |
| evidence_submissions.farm_id | farms | N:1 | |
| evidence_submissions.criteria_id | criteria | N:1 | |
| evidence_submissions.review_decision_id | review_decisions | N:1, nullable | Many submissions share one decision |
| evidence_submission_fields.evidence_submission_id | evidence_submissions | N:1 | Junction |
| evidence_submission_fields.evidence_field_id | evidence_fields | N:1 | Junction |
| review_decisions.reviewer_id | profiles | N:1 | |
| badges.farm_id | farms | N:1 | |
| badges.evidence_submission_id | evidence_submissions | N:1, nullable | Null until the badge is granted |
| badges.evidence_submission_id | evidence_submissions | N:1, nullable | Many badges can cite one submission. A badge is granted from one submission only |
| volunteer_opportunities.farm_id | farms | N:1 | |
| volunteer_signups.volunteer_opportunity_id | volunteer_opportunities | N:1 | |
| volunteer_signups.profile_id | profiles | N:1 | |
| token_transactions.volunteer_signup_id | volunteer_signups | 1:1 | Unique: one credit per signup |

## File storage
Evidence files pass through two stages in Supabase Storage: a temporary staging bucket, then a final bucket. Documents must be PDFs, and images are stored as JPEG. The app converts images to JPEG on device with `expo-image-manipulator` before upload. The server checks that each file is a PDF or JPEG, but it doesn't convert anything.

### Stage 1: upload to staging
1. The app asks an Edge Function for an upload. The function generates an `upload_id` (UUID) and returns a signed upload URL for `{profile_id}/{upload_id}` in the staging bucket.
2. `profile_id` comes from the user's session, so the path doesn't need the submission. The app uploads the file to that URL.

### Stage 2: process and store
3. The Edge Function validates the file and rejects anything that isn't a PDF or JPEG. Rejected files are deleted from staging.
4. The accepted file is stored in the final bucket as `{farm_id}/{evidence_submission_id}/{evidence_field_id}/{upload_id}.{ext}`. The farm comes from the submission's `farm_id`, which is the foreign key chain: submission → farm → profile.
5. The field's folder path, `{farm_id}/{evidence_submission_id}/{evidence_field_id}/`, is saved to `evidence_submission_fields.path`, and the staging file is deleted.

### Access and limits
- Both buckets are private. Users can write only to their own folder in staging, and nothing in staging is readable by users.
- Images are resized on device to a maximum of 1000×1000 pixels before upload. The server rejects any image larger than that.
- Maximum PDF size is 10 MB. 
- File sizes and total bucket size for the pilot must stay within the limits given by Supabase's free plan, which can be changed down the line as the client requires. 


## ERD changes

- Remove the `rubric` attribute from `criteria`. Note that a view of the evidence fields under each criterion makes up its rubric.
- Change the farm–product relationship to 1:M (one farm, many products).
- Add `path` and `description` to the junction between evidence submissions and evidence fields. In the schema, that junction is `evidence_submission_fields`.
- Add `created_at` and `updated_at` to `products`, `evidence_submission_fields`, and `volunteer_signups`.
- Add `badge_type` to `badges` as an enum attribute, so each badge row records which type of badge the farm earned.
- Replace `criteria.badge_id` with `criteria.badge_type` (enum), so criteria attach to a badge type and are shared by every farm that earns it, instead of being duplicated per farm.
- Add an FK from `badges.evidence_submission_id` to `evidence_submissions.id`, so each badge records the submission it was granted from.
- Once the schema is done, update the ERD to match it.


