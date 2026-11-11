-- Evidence submissions and their answers (docs/data-model.md,
-- evidence_submissions and evidence_submission_fields; team decisions,
-- 2026-11-04). A farm builds a submission for a criterion as a draft over as
-- many sessions as it likes, answering the criterion's fields, then submits it.
-- Submitting and reviewing are functions added later (api.md §6.2 and §6.3);
-- this migration only lets a farm create drafts and edit them.

-- draft → submitted → approved / rejected / needs_clarification. Needs
-- clarification reopens the submission for the farm; approved and rejected are
-- final.
create type public.evidence_submission_status as enum (
  'draft', 'submitted', 'needs_clarification', 'approved', 'rejected'
);

create table public.evidence_submissions (
  id uuid primary key default gen_random_uuid(),
  -- A farm's submissions are deleted with it.
  farm_id uuid not null references public.farms (id) on delete cascade,
  -- A criterion with submissions is retired, not deleted.
  criteria_id uuid not null references public.criteria (id) on delete restrict,
  -- Changes only through the submit and review functions.
  status public.evidence_submission_status not null default 'draft',
  -- The criterion's version when last submitted.
  criteria_version integer check (criteria_version >= 1),
  -- A public-safe summary of the evidence, for badge verification later.
  summary text,
  -- When last submitted or resubmitted.
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A draft hasn't been submitted; anything past a draft has, against a
  -- recorded criterion version.
  constraint evidence_submissions_submitted_check check (
    (status = 'draft') = (submitted_at is null)
    and (submitted_at is null) = (criteria_version is null)
  )
);

create index evidence_submissions_farm_id_idx on public.evidence_submissions (farm_id);
create index evidence_submissions_criteria_id_idx on public.evidence_submissions (criteria_id);

-- One open submission per farm and criterion. After a rejection or approval,
-- the farm can start a new one.
create unique index evidence_submissions_one_open_idx
  on public.evidence_submissions (farm_id, criteria_id)
  where status in ('draft', 'submitted', 'needs_clarification');

create trigger evidence_submissions_set_updated_at
  before update on public.evidence_submissions
  for each row execute function public.set_updated_at();

-- A submission's answer to one of its criterion's fields: one row per
-- submission and field. Which value column is used depends on the field's type.
create table public.evidence_submission_fields (
  evidence_submission_id uuid not null
    references public.evidence_submissions (id) on delete cascade,
  -- A field with answers is kept; its criterion is retired instead.
  evidence_field_id uuid not null references public.evidence_fields (id) on delete restrict,
  -- image and file fields: the storage folder holding up to 5 files. Set only
  -- by the upload function (api.md §7.2).
  path text,
  -- text fields: the written answer.
  text_value text,
  -- date fields: the date given.
  date_value date,
  -- An optional caption, for any field.
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (evidence_submission_id, evidence_field_id)
);

create index evidence_submission_fields_field_idx
  on public.evidence_submission_fields (evidence_field_id);

create trigger evidence_submission_fields_set_updated_at
  before update on public.evidence_submission_fields
  for each row execute function public.set_updated_at();

-- Answer rules, for every writer (the app now, and the upload function later):
-- the submission must be editable, the field must belong to the submission's
-- criterion, and only the value column matching the field's type may be set.
-- Runs as the caller, so it sees only what the caller may see.
create function public.check_evidence_answer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  submission_status public.evidence_submission_status;
  submission_criteria_id uuid;
  field_criteria_id uuid;
  field_type public.evidence_field_type;
begin
  select s.status, s.criteria_id into submission_status, submission_criteria_id
  from public.evidence_submissions s
  where s.id = new.evidence_submission_id;
  if not found then
    raise exception 'Submission not found' using errcode = '42501';
  end if;
  if submission_status not in ('draft', 'needs_clarification') then
    raise exception 'This submission can''t be changed now' using errcode = '55000';
  end if;

  select f.criteria_id, f.field_type into field_criteria_id, field_type
  from public.evidence_fields f
  where f.id = new.evidence_field_id;
  if not found or field_criteria_id <> submission_criteria_id then
    raise exception 'That field isn''t part of this submission''s criterion' using errcode = '23514';
  end if;

  if (field_type in ('image', 'file') and (new.text_value is not null or new.date_value is not null))
    or (field_type = 'text' and (new.path is not null or new.date_value is not null))
    or (field_type = 'date' and (new.path is not null or new.text_value is not null)) then
    raise exception 'That answer doesn''t match the field''s type' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger evidence_submission_fields_check_answer
  before insert or update on public.evidence_submission_fields
  for each row execute function public.check_evidence_answer();

-- Access
alter table public.evidence_submissions enable row level security;
alter table public.evidence_submission_fields enable row level security;

create policy "Farms read their own submissions"
  on public.evidence_submissions for select
  to authenticated
  using (farm_id in (select id from public.farms where profile_id = (select auth.uid())));

-- Reviewers and administrators never see drafts.
create policy "Reviewers and admins read submitted submissions"
  on public.evidence_submissions for select
  to authenticated
  using (
    status <> 'draft'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('reviewer', 'admin')
    )
  );

-- A draft for the farm's own farm and an active criterion. The status and
-- submission columns aren't insertable, so it starts as a draft.
create policy "Farms start drafts for active criteria"
  on public.evidence_submissions for insert
  to authenticated
  with check (
    farm_id in (select id from public.farms where profile_id = (select auth.uid()))
    and criteria_id in (select id from public.criteria where active)
  );

create policy "Farms edit their own open submissions"
  on public.evidence_submissions for update
  to authenticated
  using (
    status in ('draft', 'needs_clarification')
    and farm_id in (select id from public.farms where profile_id = (select auth.uid()))
  )
  with check (
    status in ('draft', 'needs_clarification')
    and farm_id in (select id from public.farms where profile_id = (select auth.uid()))
  );

-- Answers are readable exactly when their submission is: the subquery applies
-- the submission policies above.
create policy "Answers are readable with their submission"
  on public.evidence_submission_fields for select
  to authenticated
  using (evidence_submission_id in (select id from public.evidence_submissions));

create policy "Farms answer their own open submissions"
  on public.evidence_submission_fields for insert
  to authenticated
  with check (
    evidence_submission_id in (
      select s.id from public.evidence_submissions s
      join public.farms f on f.id = s.farm_id
      where f.profile_id = (select auth.uid())
        and s.status in ('draft', 'needs_clarification')
    )
  );

create policy "Farms change answers on their own open submissions"
  on public.evidence_submission_fields for update
  to authenticated
  using (
    evidence_submission_id in (
      select s.id from public.evidence_submissions s
      join public.farms f on f.id = s.farm_id
      where f.profile_id = (select auth.uid())
        and s.status in ('draft', 'needs_clarification')
    )
  )
  with check (
    evidence_submission_id in (
      select s.id from public.evidence_submissions s
      join public.farms f on f.id = s.farm_id
      where f.profile_id = (select auth.uid())
        and s.status in ('draft', 'needs_clarification')
    )
  );

-- Column privileges: the status, criteria_version, and submitted_at change
-- only through the submit and review functions; path only through the upload
-- function. Nothing is deleted from the app: a farm clears an answer by
-- setting it to null, and files are removed through the server (api.md §7.2).
revoke all on public.evidence_submissions, public.evidence_submission_fields from anon, authenticated;
grant select on public.evidence_submissions, public.evidence_submission_fields to authenticated;
grant insert (farm_id, criteria_id, summary) on public.evidence_submissions to authenticated;
grant update (summary) on public.evidence_submissions to authenticated;
grant insert (evidence_submission_id, evidence_field_id, text_value, date_value, description)
  on public.evidence_submission_fields to authenticated;
grant update (text_value, date_value, description) on public.evidence_submission_fields to authenticated;
