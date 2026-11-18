# Implementation Plan: Evidence Submission and Review

**Status:** In progress. Database steps 1.1–1.6, storage access rules (2.1), the upload Edge Function (2.2 and 2.3), viewing and removing files (2.4), cleanup (2.5), the criteria service (3.1), the evidence service (3.2), the upload service (3.3), the review service (3.4), and the frontend previews described below are complete. The farm's screens (4.1–4.4, GLE-147) and the reviewer's screens (4.5–4.8, `reviewer-screens`) are connected to the services, with placeholders where designs are missing. Branch: `submit-and-review`, based on `main`. The specs were compared with the team's screens and docs on 2026-11-04 (see Notes).

## Submitted criteria in Keep growing (2026-11-08)

Opening an in-progress sample badge carries its existing sample submissions into
the criterion list: Water Care has two submitted criteria, Biodiversity has one,
and Community has none. Submitted criteria show a checkmark and **Complete ·
Submitted for review**, with **View submission** instead of **Submit evidence**.
Unsubmitted criteria retain their submission buttons. “Complete” here means the
farm has submitted its evidence; it does not indicate reviewer approval or a
badge award. Approved criteria show **Complete · Approved**. New local sample
submissions retain the same behavior when returning to the criterion list.

## Multiple example criteria per badge (2026-11-08)

Every sample badge now has multiple independent criterion cards using the Soil
Health layout, each with a description, evidence requirements, and its own form.
Soil Health retains its four examples. Cover Cropping, No-Till, Water Care, and
Biodiversity each have three; Community has two. Added examples cover species
mixes and seasonal cover, residue management and disturbance monitoring,
efficient irrigation and water monitoring, pollinator planting and habitat
connections, and community education. These remain illustrative frontend fixtures;
no seeded criteria, official program assignments, or badge-award rules change.
Earned badges still open their Valid result; criterion lists remain available
through the existing badge-to-criteria flow.

## Badge status navigation clarification (2026-11-08)

Earned badge cards open the **Valid** badge result, showing the selected badge's
public summary, rather than criterion selection. **Verify another badge** opens
the verification input. Under **Keep growing**, badge cards open criteria;
a separate **Check submission status** action opens read-only **Submission details**
with pending-review status and that badge's criterion evidence. Back returns to
Badges. These status actions currently appear only in the opt-in sample preview;
there are no connected live badge or submission records. Public badge results
remain explicitly labeled sample data, and never expose private evidence.

## Submission screen design update (2026-11-08)

The latest supplied screen sequence supersedes earlier preview layouts below.
The latest Badges reference removes **Choose a criterion**; individual badge
cards remain the entry points to their criteria. Earned and in-progress cards
use compact grouped sections with green outlines, progress bars, and the review
notice. Sample controls remain below the main content, with sample records
explicitly labeled and opt-in until badge services are connected.
The picker keeps criterion cards and shows “Choose a criterion to submit evidence
for.” beneath its badge title. Selecting a criterion opens a form titled with
that criterion's name. Every criterion now uses two steps: **Add evidence**
with **Continue**, then **Review evidence** with **Submit**. Photos are selected
in the form and shown in review; there is no separate photo-check screen.
The review's **Edit** action and back arrow return to the form.

Answers and sample file selections survive step navigation and review edits.
Required fields and calendar dates gate the local sample submission action.
Confirmation has no page heading/back arrow and returns to the same badge
with **Back to badge**. Submitted criterion cards offer **View submission** to
open read-only details, preserving the actual local answers, files, and timestamp
during the current route visit. Confirmation and details have Home, Badges, and
Settings tabs, with Badges selected. Primary actions sit below the scroll area.
Confirmation and details use local sample status and time, never a fabricated
backend submission identifier. All screens remain explicitly labeled previews;
real browse/upload and submit/resubmit actions remain disabled. Image previews
use a labeled placeholder until real file selection is implemented. File rules
continue to follow [the data model](../data-model.md#file-storage), including
JPEG images up to 1000×1000 and PDFs up to 10 MB, at most five files per field.
Clarification remains editable; rejected previews can start a fresh form.

## Current criteria screen design (2026-11-08)

The project owner's latest screenshot supersedes the earlier row/plus layouts
and field-as-criterion preview examples below. Each badge opens a page titled
with its name and an unboxed badge description underneath (latest header update).
The badge page has no “Select criterion” heading or generic selection instruction. Every criterion has its own card with a name, description,
evidence-field list, and full-width **Submit evidence** button opening only
that criterion's form. Evidence fields may be optional; the criteria themselves
are all required. Photos, dates, and reports are evidence fields, not independent
criteria. Submitted sample criteria retain a checkmark/status in their cards.

The Soil Health sample page uses the four cards shown in the screenshot:
Cover Cropping, Soil Testing, Water Care, and Habitat for Wildlife, in that order.
Assignments remain illustrative frontend data, not official program definitions.
Existing local sample submission behavior and loading/empty/error states remain.

## GLE-138 implementation scope

GLE-138 is **frontend only** (project-owner decision, 2026-11-07).
Steps 4.1–4.4 have presentation components and screen previews. The temporary
dashboard sample controls were removed after review; Submit evidence opens **Select criterion**, listing all four local sample criteria; selecting one opens **Evidence for [criterion name]** with its own fields and a back-to-selection action; the form
covers all four evidence field types, captions, date validation, sample file
counts/removal, clarification, and read-only submitted/approved/rejected states.
A rejected example can start a fresh form preview. Undesigned layouts retain
`TODO(design)` and reuse the farm components.

All examples are labeled sample data. Values last only while the form is mounted.
Real file selection/viewing, uploads, saved drafts, submit/resubmit, and live
criteria/status data remain unconnected. Buttons for those operations are
disabled. Steps 2 and 3 remain separate prerequisites; this story adds no service,
Edge Function, migration, or dependency. Reviewer screens remain outside GLE-138.

## Badge-to-criterion navigation update

Project-owner decision, 2026-11-07: practice cards now open **Select criterion**
with badge context, rather than opening a badge-named evidence form. Selecting a
criterion opens **Evidence for [criterion]**; **Back to criterion selection**
returns to the same badge's list. The redundant **Choose a criterion** button has been removed from Badges;
practice cards provide the entry into criterion selection. These illustrative assignments are
frontend fixtures only: Soil Health shows Soil Testing, Cover Cropping, and Reduced
Tillage; other practices have one example criterion. Official assignments and
badge-award rules remain undefined. This supersedes the earlier direct-to-form
navigation notes below.

Project-owner update: all criteria are **Required** for now. Each criterion has
an outlined circular plus action beside its name that opens only its evidence
form. A submitted criterion stays visible with a filled circle and checkmark,
replacing the plus; this indicates evidence submitted, not approval or a badge
award. Draft and clarification-needed criteria remain excluded from new selection.
Individual evidence fields retain their existing required/optional flags.

The frontend's **Preview sample submission** action becomes available when all
required fields are complete and marks only that criterion as submitted in local
screen state. Nothing is sent to the backend or persisted; leaving the route
clears this sample state. Real submit/resubmit buttons remain disabled.

Latest frontend clarification: the rows shown within a badge are independently
submitted and reviewed criteria. In the Water Care preview, **How you conserve
water**, **Photo of the system**, and **Date started** are now separate required
sample criteria, each with its own form and plus/check action. The badge card
has no overall submission action and no field-level required/optional list.
Other single-practice examples use the same row-based presentation; Soil Health
retains its three illustrative criteria. This supersedes the earlier preview
assignments above. These fixtures do not redefine the seeded database criteria:
live integration must supply program-approved criterion definitions and fields.
Each submission and review in the existing backend already targets one criterion,
not an entire badge; no backend approval or badge issuance was added here.

## GLE-139 implementation scope

GLE-139 — **Criteria selection screen** is complete for its frontend-only scope
(project-owner decision and supplied Figma wireframes, 2026-11-07).

- Badges practice cards open their criterion lists; there is no separate picker button.
- The picker follows the supplied cards, with criterion descriptions, evidence
  labels, evidence-field required/optional indicators, and circular plus actions opening
  the corresponding existing local form preview.
- Loading uses three skeleton cards. Empty and error states use centered icon
  cards with **Back to dashboard** and **Try again**, respectively.
- The component excludes inactive criteria and criteria with an open submission.
  The route still supplies sample criteria with no existing submissions; real
  eligibility and fetching remain future integration work. Retry restores the
  sample list without making a network request.
- Preview each state at `/submit-evidence?selectionState=loading`,
  `/submit-evidence?selectionState=empty`, or
  `/submit-evidence?selectionState=error`. The default route shows the sample list.
- No backend, upload, or draft-persistence changes, new services, or dependencies.

## Goal

A farm builds an evidence submission for a criterion over time (written answers, dates, photos, and PDFs), then submits it for review. A reviewer picks it up from a queue, reads the rubric and the evidence, and approves it, rejects it, or asks for clarification. A farm answers a clarification request by editing and resubmitting; a rejection is final. Every decision is kept as the submission's review history.

This covers user stories 4C (evidence submission) and the review half of 2A. Badge issuance (4A) is a separate, later plan: approval only marks the submission approved.

## Decisions

Team decisions from 2026-11-04. The rules behind them are in [data-model.md](../data-model.md#evidence_submissions) (evidence and review sections, and File storage), [api.md](../api.md) §4, §6.2, §6.3, and §7, and [security.md](../security.md).

- **Only reviewers record decisions.** Administrators can read submissions and decisions, and can release a stuck review, but don't decide.
- **Submission states:** `draft → submitted → approved / rejected / needs_clarification`.
  - A farm builds a draft over as many sessions as it likes. Reviewers never see drafts.
  - Clarification reopens the submission for the farm to edit and resubmit. A rejection is final; the farm starts a new submission.
  - A farm can't withdraw a submission once it's submitted.
  - One open submission (`draft`, `submitted`, or `needs_clarification`) per farm and criterion.
- **Reviews:** starting a review creates an `in_progress` decision that locks the submission to that reviewer. They can release it; an administrator can release a stuck one. Finishing records the outcome, reason, and time. Finished decisions never change.
- **One decision per submission per review round**, linked from the decision to the submission. "One decision covers many submissions" is dropped.
- **Evidence fields** have a label, a type (`image`, `file`, `date`, `text`), a required flag, a position, and optional help text. Fields can be optional.
- **Answers:** up to **5 files** for `image` (JPEG) and `file` (PDF) fields, a `text_value` or `date_value` for the others, and an optional caption (`description`).
- **Criteria** get a `rubric`, and each submission records the criterion `version` it was submitted against. Criteria are seeded until administrators can manage them.
- **What reviewers see of a farm:** its name, city, and state, through the submission. Never contact details or the street address.
- **Deleting a farm** deletes its submissions, answers, decisions, and evidence files.
- **Files** follow the two-stage upload in [data-model.md](../data-model.md#file-storage): resized to 1000×1000 JPEG on the device, uploaded to a private staging bucket, checked by an Edge Function, and moved to a private final bucket. Files are viewed only through short-lived signed links.
- **Real criteria in one list** (project-owner decision, 2026-11-09). Criteria aren't assigned to badges yet (`badge_type` is a placeholder), so the farm reaches every active criterion from one list (user-flows Flow 6): first the dashboard's `+ Submit evidence`, and since 2026-11-11 the Badges tab's `All program criteria`, after the button was removed in `4f1197e`. The Badges tab's practice cards stay labeled samples until criteria are assigned to badges ([badges plan](badges-and-discovery-plan.md)).
- **Only approved farms submit evidence** (project-owner decision, 2026-11-11). Starting a draft and submitting both require the farm to be approved. That changes this plan's rules, so it's built in the [badges plan](badges-and-discovery-plan.md), step 1.4.
- **Who holds a review** (project-owner decision, 2026-11-09). Queue cards show "In review by {name}". Profiles stay readable only by their owner, so `review_holders()` returns the holding reviewer's name to reviewers and administrators ([api.md](../api.md) §6.3; migration `20261109160803_review_holders.sql`, `review_holders.test.sql`, 9 checks).

**Out of scope:** badge issuance and anything badge-related; managing criteria in the app (Flows 16–17); the audit log; email or push notifications to farms and reviewers.

## Overview

Sizes: **S** about half a day, **M** one to two days, **L** two to three days. Every step includes its own tests.

| Step | Size | Needs |
|---|---|---|
| **1. Database** | | |
| 1.1 Criteria and evidence fields | M | Done (GLE-124) |
| 1.2 Submissions and answers | L | Done (GLE-125) |
| 1.3 Review decisions | M | Done (GLE-126) |
| 1.4 Submit and review functions | L | Done (GLE-127) |
| 1.5 Farm details for reviewers | S | Done (GLE-128) |
| 1.6 Seed data | S | Done (GLE-128) |
| **2. Storage and uploads** | | |
| 2.1 Buckets and storage access rules | M | Done (GLE-129) |
| 2.2 Prepare upload (Edge Function) | M | Done (GLE-130) |
| 2.3 Finalize upload (Edge Function) | L | Done (GLE-130) |
| 2.4 Viewing and removing files | M | Done (GLE-131) |
| 2.5 Cleanup | M | Done (GLE-132) |
| **3. Services** | | |
| 3.1 Criteria service | S | Done (GLE-133) |
| 3.2 Evidence service | M | Done (GLE-134) |
| 3.3 Upload service | L | Done (GLE-135) |
| 3.4 Review service | M | Done (GLE-136) |
| **4. Screens** | | |
| 4.1 Dashboard evidence section | S | Connected (GLE-147) |
| 4.2 Choosing a criterion | S | Connected (GLE-147) |
| 4.3 Submit evidence | L | Connected (GLE-147) |
| 4.4 Clarification and rejection, for the farm | M | Connected (GLE-147) |
| 4.5 Reviewer home and queue | M | Connected (`reviewer-screens`) |
| 4.6 Review submission | L | Connected (`reviewer-screens`) |
| 4.7 Decision screens | M | Connected (`reviewer-screens`) |
| 4.8 Review history | S | Partly: a plain list (`reviewer-screens`) |
| **5. Docs and final check** | S | Everything |

## Steps

### 1. Database

Each step is a migration with pgTAP tests in `supabase/tests/database/`, done when `npm run test:db` passes locally and in CI. None of these tables exist yet. Run `npm run db:types` after each.

**1.1 Criteria and evidence fields · Done (GLE-124).** `20261106175308_criteria_and_evidence_fields.sql`, with `criteria_access.test.sql` (30 checks).
- `criteria` and `evidence_fields` as in the data model, with the `evidence_field_type` enum.
- `badge_type` is created as an empty placeholder enum, so `criteria.badge_type` stays null and its generated type is `unknown` until badge types are defined.
- Added checks: a nonblank criterion name, a version of at least 1, and a field position of at least 0. A criterion with fields can't be deleted; it's retired by setting `active` to false.
- Access: signed-in farms, reviewers, and administrators read **active** criteria and their fields. Administrators also read inactive ones. Nobody writes from the app; seed data and later admin work do that.
- Tests: active criteria visible to each role, inactive hidden from farms, no writes, nothing for anonymous users.

**1.2 Submissions and answers · Done (GLE-125).** `20261107010820_evidence_submissions.sql`, with `evidence_submissions.test.sql` (51 checks).
- A trigger, `check_evidence_answer()`, enforces the answer rules for every writer, not only the app: the submission must be open (`55000` otherwise), and the field must belong to its criterion with the matching value column (`23514` otherwise).
- A check keeps the status and submission columns consistent: a draft has no `submitted_at` or `criteria_version`, and every other status has both.
- Nothing is deleted from the app: a farm clears an answer by setting it to null, can't delete a draft, and removes files through the server (2.4).
- `evidence_submissions` and `evidence_submission_fields` with the new status list, `criteria_version`, `text_value`, `date_value`, and cascades from `farms`.
- The one-open-submission-per-criterion rule, as a partial unique index.
- Access:
  - A farm creates drafts for its own farm and active criteria, reads all its own submissions, and edits its summary and answers only while `draft` or `needs_clarification`.
  - Reviewers and administrators read submissions that aren't drafts, and their answers.
  - The status, `criteria_version`, and `submitted_at` change only through the functions in 1.4. `path` is set only by the upload function (2.3).
- An answer's field must belong to the submission's criterion, and only the value column matching the field's type may be set.
- Tests: own drafts only, a second open submission per criterion rejected, no edits once submitted, no status changes from the client, drafts hidden from reviewers, wrong-criterion and wrong-type answers rejected, deleting a farm deletes its submissions and answers.

**1.3 Review decisions · Done (GLE-126).** `20261107172046_review_decisions.sql`, with `review_decisions.test.sql` (36 checks).
- Farms read their decisions through `farm_review_decisions(p_submission_id)`: finished decisions only, with the outcome, reason, and `submitted_at`, but not the reviewer.
- Checks: an `in_progress` decision has no `submitted_at` and a finished one has it; `rejected` and `requires_clarification` need a reason that isn't blank.
- A trigger, `protect_finished_review_decision()`, blocks any change to a finished decision for every writer (`55000`). It doesn't block deletes, so deleting a submission still deletes its decisions; `release_review` (1.4) must delete only an `in_progress` one.
- The generated type for `farm_review_decisions` marks `reason` as non-null, but it's null for an approval without notes.
- `review_decisions` with `evidence_submission_id`, the one-unfinished-decision-per-submission index, and cascade from submissions.
- Access:
  - Reviewers and administrators read all decisions.
  - A farm reads **finished** decisions on its own submissions (outcome, reason, date) but **not** `reviewer_id`, through a view or function.
  - No direct writes; only the functions in 1.4.
- Tests: farms see only finished decisions on their own submissions and never the reviewer, no direct writes, decisions deleted with their submission.

**1.4 Submit and review functions · Done (GLE-127).** `20261107173534_submit_and_review_functions.sql`, with `submit_and_review.test.sql` (51 checks).
- A required photo or PDF field counts as answered when its answer's folder holds at least one file in the `evidence` bucket, counted from `storage.objects`, so removing the last file makes it unanswered again. 2.1 must name the bucket `evidence` and leave versioning off, or old copies would count.
- Every function locks the submission row first. `check_evidence_answer()` now locks it too, so an answer saved during a submit waits and is then refused (`55000`), and a submit during an answer save waits and sees the saved answer.
- Errors:
  - `23514` for missing answers, with the missing field IDs, in form order, in the error's detail;
  - `22023` for a missing or blank reason, or `in_progress` as the outcome;
  - `23505` for a review another reviewer holds;
  - `55000` for the wrong state;
  - `42501` for the wrong role, or another farm's submission or another reviewer's review.
- Retries: submitting a submitted submission returns it unchanged; starting a review the caller holds returns it; releasing with nothing in progress does nothing; repeating a finished decision with the same outcome and reason returns it.
- Simultaneous requests can't be tested in pgTAP's single session, so they were checked with two database sessions on 2026-11-07, using temporary data that was deleted afterwards:
  - two reviewers starting at once, ten rounds: one review and one `CONFLICT` every time;
  - an answer save during a submit waited for it and was refused;
  - a submit during an answer save waited for it and saw the cleared answer.
- `submit_evidence(p_submission_id)` (api.md §6.2): the farm owns it; it's `draft` or `needs_clarification`; the criterion is active; every required field is answered (at least one file, or a value); it records `criteria_version`, sets `submitted_at` and `submitted`.
- `start_review`, `release_review`, and `record_review_decision` (api.md §6.3): reviewers only (administrators can also release), the lock, a reason required for rejection and clarification, and the submission's new status set in the same transaction.
- Concurrency and retries: two reviewers starting at once get one review and one `CONFLICT`; repeating a start or a finished decision returns the existing one rather than creating another.
- Tests: each rule and each role's denial, plus the concurrency and retry cases (simultaneous requests checked with two sessions, as `first_admin.test.sql` notes).

**1.5 Farm details for reviewers · Done (GLE-128).** `20261107174712_submission_farm_details.sql`, with `submission_farm_details.test.sql` (9 checks). `submission_farm_details(p_submission_ids)` takes the submissions the caller has already listed, such as a page of the queue (3.4), and returns each one's farm name, city, and state; drafts and other roles get no rows.

A view or function giving reviewers and administrators the submitting farm's name, city, and state for submissions they can see, and nothing else from `farms`. Tests: no contact details or street address, nothing for drafts or for other roles.

**1.6 Seed data · Done (GLE-128).**
- Four placeholder criteria rather than three, so each open submission has its own criterion (one open per farm and criterion) and the approved one doesn't share a criterion with an open one. The rejected and submitted ones are both soil testing: the farm started a new submission after the rejection.
- Written directly with past dates, recording what the functions would. The draft's required photo is unanswered, for testing uploads by hand; the other criteria's photo and PDF fields are optional.
- CI loads the seed before the database tests, so tests count only their own rows; `review_decisions.test.sql` was changed to do so. The seed was checked in a throwaway copy of the local schema: it loads, the seeded accounts can use the functions, and every database test passes with it.
- Two or three **placeholder criteria**, clearly marked as placeholders until the client supplies real ones, between them covering all four field types, with a mix of required and optional fields.
- Fern Valley Farm gets submissions in several states (a draft, one submitted, one needing clarification with its decision, one approved, one rejected), so every screen has data. Seeded files aren't needed: answers can use text and dates, and file fields can be left to manual testing.
- Update [dev-env-setup.md](../dev-env-setup.md#test-accounts).

### 2. Storage and uploads

Edge Function logic is tested with Jest like `invite-user`; buckets and storage rules with pgTAP against `storage.objects`.

**2.1 Buckets and storage access rules · Done (GLE-129).** `20261107175552_evidence_storage.sql`, with `evidence_storage.test.sql` (20 checks).
- The buckets are created in the migration, not `config.toml`: CI starts only the database (`supabase db start`), which doesn't create `config.toml` buckets, and a hosted project gets them with its migrations. Both are private, with a 10 MB limit and JPEG and PDF only.
- Staging: a farm inserts only directly under `{profile_id}/`; there's no read rule, and uploading needs none.
- Final bucket: a file is readable when its submission is (through the `evidence_submissions` policies) and the farm in its path is the submission's farm. No write rules.
- Storage blocks direct SQL deletes on `storage.objects` (`protect_objects_delete`, `42501`), so removing files (2.4) and deleting a farm's folder (2.5) must use the Storage API.
- Checked by hand on 2026-11-07 against the local Storage service, with two temporary farm accounts, deleted afterwards:
  - Storage refuses the wrong type, an 11 MB file, another account's staging folder, reading staging, and direct uploads or deletes in the final bucket.
  - The owning farm downloads its file and creates a signed link; another farm and a signed-out caller get "not found".
- CI's steps were rehearsed in a throwaway database (`db start`, then `test db`): every migration and the seed load, and all database tests pass.
- Two private buckets: `evidence-staging` and `evidence`.
- Staging: a farm can write only under `{its profile_id}/`; nobody can read it.
- Final: no client writes. A farm reads its own farm's folder; reviewers and administrators read files of submissions that aren't drafts.
- Both buckets' sizes and allowed types are set in the migration (above), not in `supabase/config.toml`, so local, CI, and hosted match.

**2.2 and 2.3 · Done (GLE-130).** One Edge Function, `supabase/functions/evidence-upload/`, with `/prepare` and `/finalize` routes, and the migration `20261108015917_evidence_upload.sql`. Tests: `evidence_upload.test.sql` (35 checks), `handler.test.ts` and `file-check.test.ts` (64 Jest tests), and updated files in `evidence_storage.test.sql` and `submit_and_review.test.sql`, whose test files are now named and filed the way the trigger requires.
- `check_evidence_upload(p_submission_id, p_field_id, p_upload_id)` runs as the farm. It checks ownership, the field, the state, and the cap, and returns the field's folder, the kind of file it takes, and whether the upload is already stored. A stored upload skips the state and cap checks, so a retried finalize succeeds even after submitting.
- **A trigger on `storage.objects`, `evidence_files_accept`, checks every file stored in the final bucket**, whoever stores it: the name and folder, the submission's farm, a field of its criterion, the extension matching the field, an open submission, and at most 5 files. It locks the submission as `submit_evidence` does, and sets the answer's `path` in the same transaction. The move happens outside our transaction, so this is what keeps requests from crossing; the post-move re-check the plan first suggested would have deleted a file a submit had already counted. Storage deletes its copy of a file the trigger refuses. Requests from the app skip the trigger's checks, leaving them to the bucket's access rules, so its errors can't reveal another farm's submission state. Supabase allows triggers on `storage.objects`; its 2025 restrictions cover `storage.buckets` and `storage.migrations`.
- **Prepare returns `path` and `token` instead of a full URL** (decided 2026-11-08; api.md §7.1 updated). Locally the function reaches Supabase at `http://kong:8000`, which the app can't use, and the app's `uploadToSignedUrl` takes a path and token. The token lasts two hours, Supabase's fixed lifetime; security.md said an hour and now says two (decided 2026-11-08).
- File contents are checked without new packages: JPEGs by walking their segments to the frame header for the size, and PDFs by their `%PDF-` header and an `%%EOF` near the end.
- Assumed, as small reversible details: a full field is `CAPACITY_REACHED` (409), a wrong file kind or an oversize file `FILE_REJECTED` (422), and a missing upload `NOT_FOUND`. Finalize returns `upload_id` and `file_kind` (api.md §7.2 had no response).
- Checked by hand on 2026-11-08 against the local stack (`supabase functions serve`, real Storage), with two temporary farm accounts and a temporary criterion, all deleted afterwards. 30 checks passed:
  - the app's `uploadToSignedUrl` with the returned path and token, finalize, the stored path and answer, a retry, and the farm downloading its file;
  - a PNG renamed `.jpg`, a 1200×900 JPEG, a PDF sent for a photo field, an 11 MB file, a token used for another path, an upload never sent, another farm, and a signed-out caller;
  - two finalizes at once for a field's fifth place (one accepted, one `CAPACITY_REACHED`, five files), and a finalize racing a submit.
- The trigger was also checked with two database sessions: a file being stored makes a submit wait and is counted by it; a submit in progress makes a file wait and be refused; two files for the fifth place leave five.

**2.2 Prepare upload.** `evidence-upload/prepare` (api.md §7.1): checks the caller, the submission's state, the field's criterion and type, and the 5-file cap, then returns a signed upload token for staging. The token is never logged.

**2.3 Finalize upload.** `evidence-upload/finalize` (api.md §7.2):
- Checks the file's actual contents, not its name or declared type: JPEG within 1000×1000, or PDF within 10 MB, matching the field's type.
- Re-checks the 5-file cap and the submission's state.
- Moves the file to `{farm_id}/{submission_id}/{field_id}/{upload_id}.{ext}`, sets the answer's `path`, and deletes the staging file.
- The move happens outside the database transaction, so the farm could submit between the move and setting `path`. (Done instead with the trigger above, which checks the state and sets `path` as the file is stored.)
- A rejected file is deleted from staging and returns `FILE_REJECTED`.
- Tests: valid and invalid files of each kind, a renamed file with the wrong contents, oversize files, the cap, a locked submission, another farm's submission.

**2.4 Viewing and removing files · Done (GLE-131).** The migration `20261108040646_evidence_files.sql` and a `/remove` route in `evidence-upload`. Tests: `evidence_files.test.sql` (32 checks) and 16 more Jest tests in `handler.test.ts`.
- **The app signs viewing links itself** with the user's own session (decided 2026-11-08; api.md §7.3 updated): `evidence_files(p_submission_id)` lists the files the caller can read, then `createSignedUrls(paths, 300)` on the `evidence` bucket. Storage checks the 2.1 read rule on every link request. The five minutes is the app's choice, since Storage doesn't cap a link's lifetime, but a longer link reaches only a file its requester can already download. An Edge Function signing them was the alternative; it would have needed the same path-and-token workaround as uploads.
- `evidence_files` runs as the caller, so the access rules on the answers and the final bucket decide what comes back. It doesn't join `evidence_fields`, whose rules hide retired criteria from farms. Its generated type marks `size_bytes` as non-null, but it can be null.
- **Removing:** `check_evidence_removal(p_submission_id, p_field_id, p_upload_id)` runs as the farm and returns the file's path and whether it's there. A file that's gone reports `present = false` without the state check, so a retried removal succeeds after submitting. `/remove` then deletes it through Storage with the server's key and returns `{upload_id}` (assumed, as a small reversible detail; api.md §7.4).
- **A trigger, `evidence_files_protect`, refuses deleting or moving a file out of a submission that's under review or decided** (`55000`), whoever asks, locking the submission as `submit_evidence` does. It lets through files whose submission no longer exists (a deleted farm's, for 2.5) and files not named as evidence files. Storage deletes a file's database row in a transaction before its stored copy, so a refused removal leaves both.
- Checked by hand on 2026-11-08 against the local stack (`supabase functions serve`, real Storage), with two temporary farms, a temporary reviewer and administrator, and a temporary criterion, all deleted afterwards. 26 checks passed:
  - the farm lists its files and opens each through signed links; a one-second link stops working once expired;
  - another farm, a reviewer on a draft, and a signed-out caller list nothing and can't sign a link, even knowing the path; after submitting, the reviewer and administrator list and open the files;
  - a removal deletes the stored copy too; a retry succeeds; another farm, a reviewer, a signed-out caller, and malformed details are refused; the farm's own Storage delete removes nothing;
  - a removal racing a submit of the field's only required photo: the submit landed first and the removal was refused; after submitting, removing is refused and the file stays;
  - after deleting the farms, their submitted files could be deleted.
- Also checked with two database sessions: a removal in progress makes a submit wait and then refuse the missing photo; a submit in progress makes a removal wait and then be refused, keeping the file.

The plan for this step:
- Viewing (api.md §7.3): signed links that expire after a few minutes, for the farm's own files and for reviewers and administrators on non-draft submissions.
- Removing: a farm removes one of its own files while the submission is editable. Lock the submission as `check_evidence_answer()` does (1.4), so a removal can't slip in after a submit's checks.
  - A delete trigger on `storage.objects` like `evidence_files_accept` (GLE-130) can do this for every writer. It must still let deletes through for a deleted farm's files (2.5), whose submission no longer exists.
- Tests: each role's access, expired-link behavior where testable, removal blocked once submitted.

**2.5 Cleanup · Done (GLE-132).** The migration `20261108171608_evidence_cleanup.sql` and the `evidence-cleanup` Edge Function. Tests: `evidence_cleanup.test.sql` (16 checks) and `evidence-cleanup/handler.test.ts` (15 Jest tests).
- **An hourly database job calls the function** (decided 2026-11-08). `pg_cron` runs `request_evidence_cleanup()` at 17 minutes past each hour, which sends the request with `pg_net`, reading the project's address and the service role key from Vault (`project_url` and `service_role_key`). Each environment adds those by hand; until then the job does nothing. A GitHub Actions schedule was the alternative, keeping the key out of the database but depending on GitHub.
- The function accepts only the service role key, compared in constant time. It deletes through Storage in batches of 500 (Storage's own limit per delete), up to 20 batches of each kind per run, and returns counts only. Each bucket is cleaned even if the other fails; a failure returns `503` and the next hour continues.
- **What's deleted:** staging uploads more than 24 hours old, finalized or not (`expired_staging_uploads`), and final-bucket files whose submission no longer exists or that aren't under their submission's farm (`orphaned_evidence_files`). Both are server-only. Finding orphans this way covers every way a submission disappears, not only deleting a farm, so no trigger on `farms` is needed; a deleted farm's files go within the hour.
- Assumed, as small reversible details: 24 hours (the plan's example; an upload token lasts two hours), hourly, and no grace period for a deleted farm's files.
- Checked by hand on 2026-11-08 against the local stack (`supabase functions serve`, real Storage), with two temporary farms and a temporary criterion, all deleted afterwards. 14 checks passed:
  - a deleted farm's submitted photo was left behind until the run, then deleted, stored copy included; the kept farm's photo stayed and still opened;
  - a staging upload backdated past 24 hours was deleted, and a fresh one kept;
  - no key, the publishable key, and a farm's session were refused and deleted nothing; a second run found nothing;
  - with the Vault secrets set for the check only, the database's own request reached the function and ran it.
- CI's steps were rehearsed in a throwaway database: the migrations, including `pg_cron` and `pg_net`, and the seed load, and every database test passes.

The plan for this step:
- Abandoned staging uploads are deleted after a set time, for example 24 hours (api.md §7.2 requires this).
  - Finalize leaves a staging file behind when it fails in a way a retry might fix, or when deleting the staging copy fails after storing the file. Prepared uploads that were never finalized also stay.
- Deleting a farm deletes its folder in the final bucket. The database can't delete storage files on its own, so this needs a server-side step; choose the approach here.
  - Delete the farm's rows before its files: `evidence_files_protect` (GLE-131) refuses deleting a submitted submission's files while the submission exists, and lets them through once it's gone.
- Record any Supabase Storage limits that apply in [dependencies.md](../dependencies.md).

### 3. Services

Each step is a typed module in `src/services/` with Jest tests using the fake Supabase client, returning app types rather than database rows (api.md §10).

**3.1 Criteria service · Done (GLE-133).** `listActiveCriteria()` returns each active criterion's name, description, rubric, and version, with app-facing evidence fields sorted by position. The query explicitly excludes retired criteria even for administrators, whose database access also permits inactive rows. Database and transport failures use the shared app error model.

**3.2 Evidence service · Done (GLE-134).**
- `startSubmission(criterionId)`, `getSubmission(id)`, and `listMySubmissions()` return app-facing submission, criterion, answer, status, and latest-finished-decision types rather than database rows.
- `saveAnswer()` upserts text, date, and caption values without accepting storage paths; `saveSummary()` changes only the summary; and `submit(id)` uses the protected database function.
- PostgreSQL `55000` maps to `INVALID_STATE_TRANSITION`. A submit rejected for missing answers maps the field IDs from the database error details into `fieldErrors` so the form can identify every required field.
- Checked against the local stack on 2026-11-09 (GLE-147), with the criteria, upload, and review services, each user signed in as the app would be, and a temporary farm, two reviewers, and a criterion, deleted afterwards. 31 checks: starting a draft and a refused second one; text, date, and caption answers; a submit naming the missing photo; uploading and listing it; submitting; answers locked after submitting; the reviewer's queue, stats, and detail with the farm's name, city, and state; one reviewer's lock refused to another; releasing; a clarification needing a reason; the farm reading the request, editing, and resubmitting; the queue marking it resubmitted; approval; the reviewer's history and weekly count; and a new draft after approval. One fix: an impossible date such as 2026-02-30 (`22008`) now maps to `VALIDATION_FAILED`, like a badly written one (`22007`).

**3.3 Upload service · Done (GLE-135).** `src/services/evidence-file-service.ts`, with its device side in `src/services/evidence-device.ts`. Tests: `evidence-file-service.test.ts` (39) and `evidence-device.test.ts` (11).
- `pickEvidencePhoto(source)` (library or camera) re-encodes every photo as a JPEG within 1000 × 1000 at quality 0.8, even one that already fits, which leaves out its metadata; if the saved copy is still too large, it resizes again. `pickEvidenceDocument()` takes one PDF of up to 10 MB. Both return null when the farm cancels; `discardPickedFile()` deletes a pick that isn't uploaded.
- `uploadEvidenceFile(target, file)` calls prepare, `uploadToSignedUrl`, and finalize, then deletes the picked copy. On a failure the copy is kept for another try. Requests that are safe to repeat (prepare, the staging upload, finalize, and remove) are retried twice after `UNAVAILABLE`, waiting 0.5 s and then 1.5 s; a staging upload that finds its file already sent counts as done. A `NOT_FOUND` from finalize starts once more from prepare. The server's own errors, such as `FILE_REJECTED` or `CAPACITY_REACHED`, are passed on with their messages.
- `listEvidenceFiles(submissionId)` returns each file's field, upload ID, kind, size (or null), and a link with its expiry time; `removeEvidenceFile()` calls `evidence-upload/remove`.
- New packages: `expo-image-picker`, `expo-document-picker`, and `expo-image-manipulator`, as planned, and `expo-file-system`, already installed with Expo, now listed because the service deletes temporary copies with it.
- The function-error reading from `invitation-service` moved to `mapFunctionError` in `errors.ts`, so both services share it.
- Assumed, as small reversible details: a denied camera is `FORBIDDEN` with a message about device settings; a photo that can't be re-encoded is `FILE_REJECTED`; quality 0.8.
- Checked by hand on 2026-11-08: the service, compiled for Node (Jest's Expo setup replaces `fetch`), against the local stack with a temporary farm and criterion, deleted afterwards. 17 checks passed: a photo and a PDF uploaded with nothing left in staging; both listed with sizes and opened through their links; the server's refusals of a 1200 × 900 photo, a PNG named `.jpg`, and a PDF for a photo field passed on; removing, and removing again; refusals to remove or upload after submitting; a signed-out caller refused. The pickers and re-encoding run only on a device or in a browser, so they're covered by tests with the modules mocked and still need checking by hand in Expo Go.

The plan for this step:
- Picks a photo or PDF, resizes and re-encodes photos to a 1000×1000 JPEG on the device (which also strips location data), and calls prepare, the upload, and finalize.
  - Upload with `supabase.storage.from('evidence-staging').uploadToSignedUrl(path, token, file)`, using prepare's `path` and `token` (GLE-130). The function's errors are already in the app error shape (`code`, `message`, `retryable`).
  - Retry finalize on `UNAVAILABLE`; it's safe to repeat. On `NOT_FOUND`, upload again from prepare. Staging uploads are deleted after 24 hours (GLE-132), so a draft can't rely on an unfinalized upload.
- `removeFile()` and `getFileLinks()` for viewing.
  - `removeFile()` calls `evidence-upload/remove` (api.md §7.4); retry on `UNAVAILABLE`.
  - `getFileLinks()` lists with `evidence_files` and signs with `createSignedUrls(paths, 300)` on `evidence` (api.md §7.3). Treat `size_bytes` as possibly null.
- Deletes temporary copies on the device after uploading.
- New packages, installed with `npx expo install`: `expo-image-picker`, `expo-document-picker`, and `expo-image-manipulator`.

**3.4 Review service · Done (GLE-136).** `src/services/review-service.ts`, tested by `review-service.test.ts`.
- `listQueue()`: submitted submissions, oldest first, with criterion, farm name and city, when submitted, whether resubmitted, and who holds an in-progress review.
- `getStats()` for the reviewer home's strip: **pending** (submissions in `submitted`), **awaiting farm** (in `needs_clarification`), and **reviewed this week** (the reviewer's own decisions finished in the last 7 days).
- `getSubmissionForReview(id)`, `startReview()`, `releaseReview()`, `recordDecision()`.
- `listMyHistory()`: the reviewer's own finished decisions, newest first, as the reviewer home already expects.
- Review-holder metadata exposes the holder's profile ID and whether it is the signed-in reviewer. It deliberately does not expose another reviewer's name: profile RLS permits users to read only their own profile, while the decision row already makes its reviewer ID available to authorized reviewers and administrators.

### 4. Screens

Follow [ui-spec.md](../design/ui-spec.md) §7: don't invent screens, fields, or copy. Mark anything undesigned `TODO(design)` and use the §8 fallbacks. The Figma frames are in the prototype's `[REVIEWER] evidence review` and `farm dashboard` sections.

**4.1 Dashboard evidence section.** The dashboard’s **Badge Evidence Status** section has **Explore badges**, opening the Badges tab, and an empty-state card. Replace the empty state with a row per submission (ui-spec §3.4): `{criterion} — awaiting review` (clock icon), `— needs more info` (amber), drafts, and approved and rejected rows (not designed). Tapping a row opens it. **Explore badges** opens the Badges tab; its practice cards open the matching sample evidence form directly.
- GLE-137 progress: `FarmEvidence` now renders all five submission states and loading,
  empty, unavailable, and retryable error states, with callbacks for opening a
  submission and choosing a criterion. The dashboard uses its unavailable state
  until 3.2 is connected. Explore badges opens the Badges tab, whose practice
  cards open the matching labeled evidence-form preview; live submission data and detail navigation remain unimplemented.
  Frontend status treatments are complete: awaiting review has a clock icon,
  clarification uses the specified amber with dark text and a warning icon,
  and the entire row opens through its callback, with press feedback and an
  accessible label. Draft, approved, and rejected rows use the documented plain
  fallback pending final designs (`TODO(design)`). Backend integration remains
  outside this frontend scope.
- GLE-147: the dashboard's rows come from `listMySubmissions()`, newest first, loading again whenever Home comes into view, with the loading, error and retry, and empty states. A row opens its submission. The sample dashboard toggle still shows its labeled sample rows.

**4.2 Choosing a criterion.** A list of active criteria, without those the farm already has an open submission for. Frontend complete (GLE-139), using the project owner’s supplied wireframes.
- GLE-147: `/submit-evidence` with no parameters is **Program criteria**, every active criterion through `listActiveCriteria()` and the farm's submissions through `listMySubmissions()`, in the GLE-139 cards. It's opened from the Badges tab's `All program criteria` (`TODO(design)`), which replaced the dashboard's `+ Submit evidence` on 2026-11-11; that button was removed in `4f1197e` because it isn't in the Home frames. Both were replaced on 2026-11-12 by the badge pages ([badges plan](badges-and-discovery-plan.md) 3.2). Choosing one starts a draft (`startSubmission()`) and opens its form; a submitted or approved criterion opens its latest submission. If a draft can't be started, for example because one was started elsewhere, the error shows and the list refreshes.
- The Badges tab's practice cards (`Submit evidence for {practice}`, PR #18) also lead here. Practice cards now open their matching **Evidence for [practice]** form directly via a `practice` route parameter. These are frontend examples only, not official badge-to-criterion assignments.
- Frontend-only implementation (project-owner decision, 2026-11-07):
  `CriteriaSelection` accepts loading, error/retry, and ready states. It lists
  active criteria, excludes criteria with `draft` or `needs_clarification`
  submissions, shows submitted/approved criteria with checkmarks, and shows an empty
  state when none remain.
  Cards show descriptions and required/optional evidence fields; selecting a card
  opens that criterion's local form preview. The Badges tab's practice cards
  open the picker with badge context and preserve the tab on return. The route supplies
  sample criteria and an empty sample submission list; live eligibility,
  fetching/retry, and draft creation remain unconnected. Component tests exercise
  eligibility and all display states without backend calls.

**4.3 Submit evidence** (`submit-evidence`)
- GLE-147: `/submit-evidence?submission={id}` loads the submission and its files (`getSubmission()`, `listEvidenceFiles()`). In the GLE-138 layout: Add evidence, then Review evidence, then Submit for review, then Submission received.
  - Text and date answers save when the farm leaves the field, and before Continue, Submit, or Back; saves run one at a time. An impossible date shows an error and isn't sent. A save failure shows on its field and keeps the farm on the form.
  - Photo fields have **Take photo** and **Choose photo**, and PDF fields **Choose PDF**, through the upload service (3.3), up to 5 files each, with an optional caption per field. Files are listed with a thumbnail or icon and size, **View** (the five-minute link, refreshed first if it's about to expire, opened in the browser or the device's viewer), and **Remove** with an inline confirmation. A refused file's message (`FILE_REJECTED`, `CAPACITY_REACHED`, a denied camera) shows on the field, and the picked copy is discarded. All of these are `TODO(design)`.
  - Submit for review stays disabled until every required field is answered and every date is valid. If the server still finds a field missing, the form reopens with that field marked.
  - Submitted and approved submissions show read-only Submission details, with the reviewer's approval notes if any.
  - Not done: the summary (`saveSummary()`) has no field on the designed form, and the style guide's upload progress bar isn't used ("Uploading…" text instead).

The plan for this step:
- Connect the existing preview from PR #16 (`src/app/(app)/(farm)/submit-evidence.tsx`), which already lays out a criterion's title, description, and a "Required evidence" card with a photo, a date, and a text field. It takes a submission instead of the hard-coded Cover Cropping preview, and drops the "Form preview" and "not available yet" notes.
- The criterion's description, then each field in order by type: photo or PDF pickers with the files added so far (up to 5), a date field, or a text area, each with its label, help text, and caption.
- Answers save as the farm goes, so the draft survives leaving the screen.
- `Submit for review` stays disabled until every required field is answered. "First submission • Not yet reviewed" for a first submission.
- Upload errors such as `FILE_REJECTED` show on the field.

**4.4 Clarification and rejection, for the farm.**
- **Needs clarification:** the reviewer's request above the editable form, then resubmit.
- **Rejected:** the reason, read-only, and a way to start a new submission for the criterion.
- Not designed (`TODO(design)`).
- GLE-147: both are in the Submit evidence form, from the latest finished decision. A clarification shows the request in a card above the editable form, and the button reads **Resubmit for review**. A rejection shows the reason read-only with **Start a new submission**, which starts a draft for the same criterion and opens it.

**4.5 Reviewer home and queue** (`reviewer-home`)
- The reviewer home from GLE-114 already has the stats strip, "Next in queue", and the Queue and History tabs, fed by sample data from `useReviewerHomeData()` in `src/hooks/use-role-home-data.ts`. Replace that hook's body with the review service (3.4), keeping its loading, error, and empty states.
- Add what the home doesn't have yet: `Awaiting Review` or `Resubmitted` pills on queue cards, "In review by {name}" when held (`TODO(design)`), filters by criterion and sort order, and opening a card (4.6). The queue item type gains `resubmitted` and the holder's name.
- The admin home's evidence counts (pending, and waiting 5+ days) could then come from submissions too. The rest of the admin home still needs its own services, so it stays on sample data in this plan.
- "In review by {name}": `listQueue()` and `getSubmissionForReview()` now include the holder's name (`reviewerName`) from `review_holders()`, asked for only when a review is in progress (Decisions, 2026-11-09).
- Connected (`reviewer-screens`, 2026-11-09): `useReviewerHomeData()` loads `listQueue()`, `getStats()`, and `listMyHistory()` whenever the home comes into view, so a decision drops off the queue on return. A holder whose name can't be read shows as "another reviewer". The farm's state shows as entered, such as California. The sample home data is no longer used for reviewers.
- GLE-140 progress (frontend only, like GLE-138): the queue follows the Figma
  `reviewer-home`, `-empty`, `-filtered-empty`, and `-error` frames. The queue
  item type gains the farm's city and state, `resubmitted`, and `heldBy` (the
  holder's name, and whether it's the signed-in reviewer); it has no contact
  details or street address. `ReviewQueueCard` renders awaiting review,
  resubmitted, held by another reviewer (disabled, with a lock), held by you
  ("In review by you", Continue), and loading. The Criterion and Sort chips
  filter and sort client-side, with a count line, the filtered-empty state, and
  Clear filters. The header stays fixed, the toggle and filter row stick while
  scrolling, and Retry calls the hook's `refetch`. `useReviewerHomeData()` still
  returns labeled sample data from the frame; it adds no service, Edge Function,
  migration, or dependency. Not designed and marked `TODO(design)`: the criterion
  and sort sheets, loading (plain "Loading…" per ui-spec §8), the held-by-you
  card, and what a reviewer sees on opening a held card. Since GLE-141, queue
  cards and Start review open Review submission (4.6).

**4.6 Review submission** (`evidence-review-detail`)
- The farm's name, city, and state; the criterion and its rubric; each answer, with `View` for files (signed links).
- Starting a review, releasing it, and the three decision actions. Where the decision buttons sit isn't designed (user-flows Flow 11 gaps).
- Earlier decisions on the submission (`evidence-review-history`).
- GLE-141 progress (frontend only, like GLE-138; branch
  `GLE-140-141-review-and-decision-screens`): **Review submission** follows the
  Figma `evidence-review-detail` frame at `/review-submission?id={submission}`,
  in a new reviewer-only `(reviewer)` route group. Queue cards (awaiting,
  resubmitted, held by you) and "Next in queue" Start review open it; a card
  another reviewer holds stays disabled. It shows the farm's name, city, and
  state only, the status chip (Awaiting review or Resubmitted), the criterion
  and rubric, and each answer by type: photo and PDF rows with a disabled
  `View`, captions, dates, and full text. Earlier decisions are a plain
  read-only list, and Start review and Release review are disabled outline
  buttons (both `TODO(design)`). Loading, error with Retry, and not-found use
  the ui-spec §8 fallbacks. `useReviewSubmission(id)` returns labeled sample
  data built on the queue sample (`src/constants/review-samples.ts`), shaped
  like the review service's `getSubmissionForReview()`; it adds no service,
  Edge Function, migration, or dependency.
- Connected (`reviewer-screens`, 2026-11-09): `useReviewSubmission(id)` loads `getSubmissionForReview()` and `listEvidenceFiles()`. Every field is listed; files are named "Photo 1", "PDF 1", and so on in upload order. A submission that isn't `submitted` (already decided, or back with the farm) or can't be found shows the not-found state. Start review and Release review call the service and reload; a refusal, such as another reviewer starting first, shows its message and then who holds it. `View` opens the file's five-minute link, fetched again if it's about to expire (`TODO(design)`: no in-app viewer).

**4.7 Decision screens** (`evidence-review-approve-confirm`, `-reject-confirm`, `-clarify-confirm`, `-reject-default`, `-clarify-filled`): full screens with a context card, notes (optional for approval, required otherwise; since 2026-11-17 required for approval too, [admin and volunteering plan](admin-volunteering-plan.md) step 10), the confirm button, and `Cancel`. Confirming returns to the queue.
- GLE-141 progress (frontend only): one `ReviewDecisionView` with three modes at
  `/review-decision?id={submission}&mode=approve|reject|clarify`, following the
  approve, reject, and clarify frames. Approve's notes are optional; Reject and
  Request clarification stay disabled until the notes have non-blank text, and
  a blank field shows an error once left. `Cancel` and "Back to review" return
  without saving. Confirming records nothing: it returns to the queue, which
  shows a labeled sample toast ("Sample only. Nothing was recorded for
  {farm}."). Left out of the frames' copy: "(visible in audit trail)" (the audit
  log is out of scope) and Reject's "They may resubmit with updated evidence"
  (a rejection is final).
- Connected (`reviewer-screens`, 2026-11-09): confirming starts the review if the reviewer doesn't hold it yet (starting one they hold returns it), then calls `recordDecision()` with the trimmed notes, or none, and returns to the queue. The toast reads "{Approval recorded | Rejection recorded | Clarification requested}" and "{farm} will see it on their dashboard." (`TODO(design)`). A failure shows its message in an error box above the buttons (`TODO(design)`, rather than the §8 error toast), and the reviewer can try again.

**4.8 Review history.** The reviewer home's History tab (GLE-114), with the reviewer's own decisions: outcome pill, criterion, short note, and review date, with filters. Empty state per §8.
- `reviewer-screens`: the tab lists the reviewer's real decisions from `listMyHistory()`, newest first, as a plain row of farm, criterion, outcome, and date. Still to do: the outcome pill, the short note, and filters.

### 5. Docs and final check

**Spec updates,** in the same branch. Done 2026-11-11:
- user-flows Flows 6–8 and 11–12 for the states, the lock, and resubmission. Flow 11's badge rule was updated on 2026-11-11 (see Open items).
- ui-spec §3.4 pills (In review), §4.1 Review decisions, and §6 state coverage.
- [dependencies.md](../dependencies.md): Supabase Storage and Edge Functions limits for evidence.
- [codebase-guide.md](../codebase-guide.md): the evidence screens and services, replacing the "preview" description of Submit evidence.

**By hand:**
- As a farm: start a submission, answer every field type, upload photos and a PDF (including one rejected file), leave and come back to the draft, submit.
- As a reviewer: see it in the queue, start a review, view each file, release it, start again, request clarification.
- As the farm: read the request, edit, resubmit; the reviewer sees `Resubmitted`.
- As a second reviewer: can't take a review someone else holds. As an administrator: release a stuck review.
- Approve one submission and reject another; check History and the farm's dashboard rows.
- Delete a farm account and confirm its submissions and files are gone.

Then `npm run verify` and CI pass. Update this plan's status.

## Open items for others

- **Client:** the real criteria, their fields, and rubrics, to replace the seeded placeholders.
- **UI team:**
  - Design the file and photo pickers and the farm's views of a clarification request and a rejection. Criterion selection wireframes were supplied for GLE-139.
  - Place the decision buttons on Review Submission, and design an "In review by" state on queue cards.
  - Design approved and rejected rows on the farm dashboard.
- **Which criteria belong to which practice:** decided 2026-11-11.
  - The six practices are the badge types, and each criterion belongs to exactly one ([badges plan](badges-and-discovery-plan.md)).
  - The client still supplies the real criteria and their assignments.
  - Until the badges plan connects the Badges tab, practice cards use local sample forms.
- **Before the badge plan:** resolved 2026-11-11 in the [badges plan](badges-and-discovery-plan.md).
  - Approval issues a badge only when it completes a badge type, and farms get no tokens (user-flows Flow 11, ui-spec §4.1).
  - A farm's badges are deleted with the farm.

## Notes

- Specs for this plan (data-model, api.md §4, §6.2, §6.3, §7, §9, security.md, architecture.md, AGENTS.md, the codebase guide, and the ERD notes) were drafted on 2026-11-04, then compared with the team's screens and docs from `finishing-registration` the same day:
  - **Consistent:** the Submit evidence preview's field types (photo, date, text) match `image`, `date`, and `text`; the reviewer home's decision outcomes match `review_decision_type`; its "awaiting farm" count maps to `needs_clarification`; and the admin home's waiting-evidence count maps to `submitted` with `submitted_at`.
  - **Updated to match the decisions:** api.md §9 said only drafts are editable, and the codebase guide said evidence states were unresolved.
  - **Adopted from the team's work:** reviewer history shows the reviewer's own decisions, and the plan connects the existing dashboard section, Submit evidence preview, Badges tab, and reviewer home rather than building new screens.
- Upload is the riskiest part (two Edge Functions, storage rules, and three new packages). Consider building and testing 2.1–2.3 with a throwaway screen before the real ones.

Frontend navigation update: badge practice cards skip selection and open their own sample evidence forms. Home’s Explore badges action opens the Badges tab. The standalone criterion picker remains available at `/submit-evidence` without a practice parameter. Since GLE-147 and `reviewer-screens` (2026-11-09), live submissions, uploads, and reviews are connected; badge assignments come with the [badges plan](badges-and-discovery-plan.md).
