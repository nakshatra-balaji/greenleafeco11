-- Review decisions (docs/data-model.md, review_decisions; team decisions,
-- 2026-11-04). One decision per review round on a submission, so a submission
-- that goes through clarification has several: together they're its review
-- history. Starting, releasing, and finishing a review are functions added
-- later (api.md §6.3); this migration only lets people read decisions.

-- in_progress is a review a reviewer has started and not finished; the others
-- are final.
create type public.review_decision_outcome as enum (
  'approved', 'rejected', 'requires_clarification', 'in_progress'
);

create table public.review_decisions (
  id uuid primary key default gen_random_uuid(),
  -- A submission's decisions are deleted with it.
  evidence_submission_id uuid not null
    references public.evidence_submissions (id) on delete cascade,
  -- A reviewer who has made decisions is kept.
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  decision public.review_decision_outcome not null default 'in_progress',
  -- Required for rejected and requires_clarification; optional notes for
  -- approved.
  reason text,
  -- When the review was finished.
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- An in-progress review hasn't been finished; a finished one has.
  constraint review_decisions_finished_check check (
    (decision = 'in_progress') = (submitted_at is null)
  ),
  constraint review_decisions_reason_check check (
    decision not in ('rejected', 'requires_clarification')
    or nullif(btrim(reason), '') is not null
  )
);

create index review_decisions_submission_idx
  on public.review_decisions (evidence_submission_id);
create index review_decisions_reviewer_idx on public.review_decisions (reviewer_id);

-- One review in progress per submission: it locks the submission to its
-- reviewer, and a second reviewer starting at the same time fails here.
create unique index review_decisions_one_in_progress_idx
  on public.review_decisions (evidence_submission_id)
  where decision = 'in_progress';

create trigger review_decisions_set_updated_at
  before update on public.review_decisions
  for each row execute function public.set_updated_at();

-- Finished decisions never change, for every writer. Deletes aren't blocked:
-- deleting a submission deletes its decisions, and releasing a review deletes
-- only an in-progress one (the release function checks that).
create function public.protect_finished_review_decision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.decision <> 'in_progress' then
    raise exception 'A finished review decision can''t be changed' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger review_decisions_protect_finished
  before update on public.review_decisions
  for each row execute function public.protect_finished_review_decision();

-- Access: reviewers and administrators read every decision. Farms read their
-- own through farm_review_decisions below, which leaves out the reviewer and
-- reviews still in progress. Nobody writes from the app; only the review
-- functions will.
alter table public.review_decisions enable row level security;

create policy "Reviewers and admins read review decisions"
  on public.review_decisions for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('reviewer', 'admin')
    )
  );

revoke all on public.review_decisions from anon, authenticated;
grant select on public.review_decisions to authenticated;

-- A farm's finished decisions on one of its own submissions, oldest first:
-- the outcome, the reason, and when it was decided, but never who decided.
-- Anyone else gets no rows.
create function public.farm_review_decisions(p_submission_id uuid)
returns table (
  id uuid,
  decision public.review_decision_outcome,
  reason text,
  submitted_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.decision, d.reason, d.submitted_at
  from public.review_decisions d
  join public.evidence_submissions s on s.id = d.evidence_submission_id
  join public.farms f on f.id = s.farm_id
  where d.evidence_submission_id = p_submission_id
    and f.profile_id = (select auth.uid())
    and d.decision <> 'in_progress'
  order by d.submitted_at, d.id;
$$;

revoke execute on function public.farm_review_decisions(uuid) from public, anon;
grant execute on function public.farm_review_decisions(uuid) to authenticated;
