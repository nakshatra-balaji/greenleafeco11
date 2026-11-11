# ERD updates needed

`erd 10-11.drawio` and its `.jpg` export predate the token changes made to the specifications on 2026-10-25 and the invitations table added on 2026-10-27. [data-model.md](../data-model.md) is the authoritative schema; update the `.drawio` to match it, then re-export the `.jpg`.

The diagram shows foreign keys as relationships rather than attributes, so the foreign-key columns below are listed as relationships to add.

## Token changes (2026-10-25)

See [products](../data-model.md#products) and [token_transactions](../data-model.md#token_transactions).

### Products
- Add attribute `token_value`.
- Add a relationship to Token Transaction (see below).

### Token Transaction
Currently shows `id`, `amount`, and `credited_at`, with one relationship: Generates, to Volunteer Signup.

Attributes:
- Rename `credited_at` to `created_at`.
- Add `kind` (credit, exchange, or correction).
- Add `quantity` (exchanges only).
- Add `request_id` (exchanges and corrections only).

Relationships:
- **Generates** (Volunteer Signup to Token Transaction): make it optional on both sides. Only credit transactions have a signup, and a signup has at most one credit.
- **New: Profiles to Token Transaction**, 1:M. Every transaction belongs to one profile, whose balance it changes.
- **New: Farm to Token Transaction**, 1:M. Every transaction is in one farm's tokens.
- **New: Products to Token Transaction**, 1:M, optional on the transaction side. Exchanges only.
- **New: Token Transaction to itself ("Corrects")**, 1:M, optional. A correction points to the one transaction it fixes, and a transaction can have many corrections.

Optionally, add a note that each transaction is one kind: a credit uses Generates, an exchange uses the Products relationship, and a correction uses Corrects.

No relationship is needed for the farm user who records an exchange or the administrator who makes a correction; the audit log records who made each change.

## Invitations (2026-10-27)

See [invitations](../data-model.md#invitations). The ERD has no Invitations entity yet.

### New entity: Invitations
Attributes: `id`, `email`, `role` (reviewer or admin), `name`, `expires_at`, `accepted_at`, `created_at`, `updated_at`.

Relationships:
- **New: Profiles to Invitations ("Sends")**, 1:M, optional on both sides. An administrator sends many invitations; an invitation's sender becomes empty if that administrator's account is deleted.

No relationship is needed to the invitee: an invitation is matched to the invitee's login by email address.

## Evidence submission and review (2026-11-04)

See [evidence_submissions](../data-model.md#evidence_submissions) and [review_decisions](../data-model.md#review_decisions).

### Criteria
- **New attribute:** `rubric`.

### Evidence field
- **New attributes:** `label`, `field_type` (image, file, date, or text), `required`, `position`, `help_text`. This replaces the `label`, `field_type`, `order` mismatch below.

### Evidence submission
- **New attribute:** `criteria_version`.
- **Removed attribute:** `review_decision_id`.
- `status` values are now draft, submitted, needs_clarification, approved, and rejected.

### Evidence submission field
- **New attributes:** `text_value`, `date_value`.

### Review decision
- **New attribute:** `evidence_submission_id`.
- **Changed relationship: Evidence Submission to Review Decision** is now 1:M ("Receives"). A submission has a decision for each review round. Previously one decision covered many submissions.

## Other mismatches noticed

These were already out of date before the token changes. This is not a full audit of the diagram.

| Entity | ERD shows | Data model has |
|---|---|---|
| Profiles | `date_created` | `created_at`, `updated_at` |
| Volunteer Opportunity | `start_time`, `end_time` | `start_at`, `end_at` |
| Volunteer Signup | `signed_up_time`; no `cancelled_at` | `signed_up_at`, `cancelled_at` |
| Criteria | `active_flag` | `active` |
| Evidence field | `order` | `position` (see Evidence submission and review above) |
| Audit Log | `table`, `record_id`, `actor`, `timestamp` | `table_name`, `profile_id`, `changed_at`; no `record_id` |

## Badges and farm browsing (2026-11-11)

See [badge_types](../data-model.md#badge_types), [badges](../data-model.md#badges), [badge_submissions](../data-model.md#badge_submissions), and [farms](../data-model.md#farms).

### New entity: Badge Type
Attributes: `id`, `name`, `description`, `icon`, `position`, `duration_months`, `active`, `created_at`, `updated_at`.

Relationships:
- **New: Badge Type to Criteria ("Includes")**, 1:M. Every criterion belongs to exactly one badge type.
- **New: Badge Type to Badge**, 1:M. Every badge is of one type.

### Badge
- **New attributes:** `expires_at`, `revoked_reason`, `created_at`, `updated_at`.
- **Removed attributes:** `badge_type` (now the relationship to Badge Type) and `evidence_submission_id` (now Badge Submission).
- `status` values are now valid and revoked. Expired is worked out from `expires_at`.
- The relationship to Farm deletes a farm's badges with the farm.

### New entity: Badge Submission
A junction between Badge and Evidence Submission, with no attributes of its own.

Relationships:
- **New: Badge to Badge Submission**, 1:M. A badge cites one approved submission per criterion of its type.
- **New: Evidence Submission to Badge Submission**, 1:M, optional on the submission side.

### Farm
- **New attribute:** `public_id`.

### Criteria
- **Removed attribute:** `badge_type` (now the relationship to Badge Type).
