-- Turning a reviewer's access off and on (admin and volunteering plan entry
-- 8.4; iteration plan 1D, "an administrator can disable reviewer access
-- without deleting audit history", and 2B, "only an active reviewer";
-- project owner's decisions, 2026-11-15 and 2026-11-17).
--
-- A reviewer whose access is off can still sign in, but can't start, decide,
-- or release a review, and reads no submissions, their evidence, their review
-- decisions, or the queue. Turning access off releases the reviews they had
-- in progress, so those submissions go back to the queue. Their past
-- decisions are untouched. Turning it back on restores everything. Only
-- reviewers, and only once they've accepted their invitation: a pending one
-- is revoked instead (entry 8.3).

alter table public.profiles
  add column disabled_at timestamptz,
  add constraint profiles_disabled_reviewer check (disabled_at is null or role = 'reviewer');

-- Profiles are readable by their owner through the existing select rule, so
-- a reviewer reads their own disabled_at. The app may update only the name.

-- Whether the signed-in user may read submitted evidence: an administrator,
-- or a reviewer whose access is on. Used by the read rules and functions
-- below in place of a bare role check.
create function public.can_read_submitted_evidence()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (role = 'admin' or (role = 'reviewer' and disabled_at is null))
  );
$$;

revoke execute on function public.can_read_submitted_evidence() from public, anon;
grant execute on function public.can_read_submitted_evidence() to authenticated;

-- Submissions, and through them their answers, files, and the storage rule,
-- which read them as the caller.
drop policy "Reviewers and admins read submitted submissions" on public.evidence_submissions;
create policy "Reviewers and admins read submitted submissions"
  on public.evidence_submissions for select
  to authenticated
  using (status <> 'draft' and (select public.can_read_submitted_evidence()));

drop policy "Reviewers and admins read review decisions" on public.review_decisions;
create policy "Reviewers and admins read review decisions"
  on public.review_decisions for select
  to authenticated
  using ((select public.can_read_submitted_evidence()));

-- Each submission's farm, for the queue. Otherwise unchanged from
-- 20261107174712_submission_farm_details.sql.
create or replace function public.submission_farm_details(p_submission_ids uuid[])
returns table (
  evidence_submission_id uuid,
  farm_name text,
  address_city text,
  address_state text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, f.farm_name, f.address_city, f.address_state
  from public.evidence_submissions s
  join public.farms f on f.id = s.farm_id
  where s.id = any(p_submission_ids)
    and s.status <> 'draft'
    and public.can_read_submitted_evidence();
$$;

-- Who holds each review in progress. Otherwise unchanged from
-- 20261109160803_review_holders.sql.
create or replace function public.review_holders(p_submission_ids uuid[])
returns table (
  evidence_submission_id uuid,
  reviewer_id uuid,
  reviewer_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.evidence_submission_id, d.reviewer_id, p.name
  from public.review_decisions d
  join public.profiles p on p.id = d.reviewer_id
  where d.evidence_submission_id = any(p_submission_ids)
    and d.decision = 'in_progress'
    and public.can_read_submitted_evidence();
$$;

-- Starting a review now needs the reviewer's access on. The check holds the
-- profile, so turning access off waits for a start in progress, then releases
-- it. Otherwise unchanged from 20261107173534_submit_and_review_functions.sql.
create or replace function public.start_review(p_submission_id uuid)
returns public.review_decisions
language plpgsql
security definer
set search_path = ''
as $$
declare
  submission public.evidence_submissions;
  review public.review_decisions;
  caller public.profiles;
begin
  select * into caller from public.profiles where id = auth.uid() for share;
  if caller.id is null or caller.role <> 'reviewer' then
    raise exception 'Reviewer account required' using errcode = '42501';
  end if;
  if caller.disabled_at is not null then
    raise exception 'Your reviewing access has been turned off' using errcode = '42501';
  end if;

  select * into submission from public.evidence_submissions where id = p_submission_id for update;
  if not found or submission.status = 'draft' then
    raise exception 'Submission not found' using errcode = '42501';
  end if;

  select * into review from public.review_decisions
  where evidence_submission_id = submission.id and decision = 'in_progress';
  if found then
    if review.reviewer_id = auth.uid() then
      return review;
    end if;
    raise exception 'Another reviewer is already reviewing this submission' using errcode = '23505';
  end if;
  if submission.status <> 'submitted' then
    raise exception 'This submission isn''t waiting for review' using errcode = '55000';
  end if;

  insert into public.review_decisions (evidence_submission_id, reviewer_id)
  values (submission.id, auth.uid())
  returning * into review;
  return review;
end;
$$;

-- Releasing: a reviewer whose access is off has nothing to release, since
-- turning it off released their reviews, and is refused. Otherwise unchanged
-- from 20261107173534_submit_and_review_functions.sql.
create or replace function public.release_review(p_submission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller public.profiles;
  review public.review_decisions;
begin
  select * into caller from public.profiles where id = auth.uid() for share;
  if caller.id is null or caller.role not in ('reviewer', 'admin') then
    raise exception 'Reviewer or administrator account required' using errcode = '42501';
  end if;
  if caller.disabled_at is not null then
    raise exception 'Your reviewing access has been turned off' using errcode = '42501';
  end if;

  perform 1 from public.evidence_submissions where id = p_submission_id for update;
  select * into review from public.review_decisions
  where evidence_submission_id = p_submission_id and decision = 'in_progress';
  if not found then
    return;
  end if;
  if caller.role = 'reviewer' and review.reviewer_id <> auth.uid() then
    raise exception 'Only the reviewer holding this review can release it' using errcode = '42501';
  end if;

  delete from public.review_decisions where id = review.id;
end;
$$;

-- An administrator turns a reviewer's access off or on, and returns when it
-- was turned off (null once on) and how many reviews in progress turning it
-- off released. Repeating either changes nothing. Errors:
--   42501 not an administrator
--   P0002 no such account
--   22023 the account isn't a reviewer
--   55000 the reviewer hasn't accepted their invitation (revoke it instead)
create function public.set_reviewer_access(p_profile_id uuid, p_enabled boolean)
returns table (disabled_at timestamptz, released_reviews integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.profiles;
  released integer := 0;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_enabled is null then
    raise exception 'Say whether to turn access on or off' using errcode = '22023';
  end if;

  -- Holding the profile makes a review the reviewer is starting finish first.
  select * into target from public.profiles p where p.id = p_profile_id for update;
  if target.id is null then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  if target.role <> 'reviewer' then
    raise exception 'Only a reviewer''s access can be turned off or on' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.invitations i join auth.users u on lower(u.email::text) = i.email
    where u.id = target.id and i.accepted_at is null
  ) then
    raise exception 'This reviewer hasn''t accepted their invitation yet; revoke it instead' using errcode = '55000';
  end if;

  if p_enabled then
    if target.disabled_at is not null then
      update public.profiles p set disabled_at = null where p.id = target.id;
    end if;
    return query select null::timestamptz, 0;
    return;
  end if;

  if target.disabled_at is not null then
    return query select target.disabled_at, 0;
    return;
  end if;

  update public.profiles p set disabled_at = now() where p.id = target.id returning p.disabled_at into target.disabled_at;
  -- Their reviews in progress go back to the queue. Finished decisions stay.
  delete from public.review_decisions d where d.reviewer_id = target.id and d.decision = 'in_progress';
  get diagnostics released = row_count;
  return query select target.disabled_at, released;
end;
$$;

revoke execute on function public.set_reviewer_access(uuid, boolean) from public, anon;
grant execute on function public.set_reviewer_access(uuid, boolean) to authenticated;

-- Deciding a review now needs the reviewer's access on, held as in
-- start_review. Otherwise unchanged from 20261117180000_approval_rationale.sql.
create or replace function public.record_review_decision(
  p_submission_id uuid,
  p_decision public.review_decision_outcome,
  p_reason text default null
)
returns public.review_decisions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  submission public.evidence_submissions;
  review public.review_decisions;
  caller public.profiles;
begin
  select * into caller from public.profiles where id = auth.uid() for share;
  if caller.id is null or caller.role <> 'reviewer' then
    raise exception 'Reviewer account required' using errcode = '42501';
  end if;
  if caller.disabled_at is not null then
    raise exception 'Your reviewing access has been turned off' using errcode = '42501';
  end if;
  if p_decision is null or p_decision = 'in_progress' then
    raise exception 'Choose approved, rejected, or requires_clarification' using errcode = '22023';
  end if;
  -- Every decision needs a rationale, approval included (iteration plan 2B).
  if v_reason is null then
    raise exception 'A reason is required' using errcode = '22023';
  end if;

  select * into submission from public.evidence_submissions where id = p_submission_id for update;
  if not found or submission.status = 'draft' then
    raise exception 'Submission not found' using errcode = '42501';
  end if;

  select * into review from public.review_decisions
  where evidence_submission_id = submission.id and decision = 'in_progress';
  if not found then
    select * into review from public.review_decisions
    where evidence_submission_id = submission.id
    order by submitted_at desc, id desc
    limit 1;
    if found and review.reviewer_id = auth.uid() and review.decision = p_decision
      and review.reason is not distinct from v_reason then
      return review;
    end if;
    raise exception 'Start a review of this submission first' using errcode = '55000';
  end if;
  if review.reviewer_id <> auth.uid() then
    raise exception 'Only the reviewer holding this review can decide it' using errcode = '42501';
  end if;

  update public.review_decisions
  set decision = p_decision, reason = v_reason, submitted_at = now()
  where id = review.id
  returning * into review;

  update public.evidence_submissions
  set status = (case p_decision
    when 'approved' then 'approved'
    when 'rejected' then 'rejected'
    else 'needs_clarification'
  end)::public.evidence_submission_status
  where id = submission.id;

  if p_decision = 'approved' then
    perform public.issue_badge_if_complete(
      submission.farm_id,
      (select badge_type_id from public.criteria where id = submission.criteria_id)
    );
  end if;

  return review;
end;
$$;

-- Listing users (entry 8.1) now shows a reviewer whose access is off as
-- disabled. Otherwise unchanged from 20261117220000_revoke_invitations.sql.
create or replace function public.admin_users(
  p_search text default null,
  p_role public.user_role default null,
  p_status text default null,
  p_limit integer default 11,
  p_after_name text default null,
  p_after_id uuid default null
)
returns table (
  id uuid,
  profile_id uuid,
  invitation_id uuid,
  name text,
  person_name text,
  farm_name text,
  email text,
  role public.user_role,
  status text,
  since timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := nullif(lower(btrim(p_search)), '');
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101 then
    raise exception 'The page size must be from 1 to 101' using errcode = '22023';
  end if;
  if (p_after_name is null) <> (p_after_id is null) then
    raise exception 'A page cursor needs both name and id' using errcode = '22023';
  end if;
  if char_length(search_text) > 100 then
    raise exception 'Search for at most 100 characters' using errcode = '22023';
  end if;
  if p_status is not null and p_status not in ('active', 'invited', 'invitation_expired', 'revoked', 'disabled') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;

  return query
  with everyone as (
    -- Accounts, with their invitation if they had one.
    select p.id as row_id, p.id as account_id, i.id as invite_id,
      coalesce(nullif(btrim(f.farm_name), ''), p.name) as shown_name,
      p.name as person, f.farm_name as farm, lower(u.email::text) as address, p.role as account_role,
      case
        when (i.id is null or i.accepted_at is not null) and p.disabled_at is not null then 'disabled'
        when i.id is null or i.accepted_at is not null then 'active'
        when i.expires_at > now() then 'invited'
        else 'invitation_expired'
      end as account_status,
      case when i.id is not null and i.accepted_at is null then i.updated_at else p.created_at end as since_at
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.invitations i on i.email = lower(u.email::text)
    left join public.farms f on f.profile_id = p.id
    union all
    -- Invitations not accepted that have no account: revoked ones, whose
    -- profile revoking deleted, and open ones whose login no longer exists.
    -- A revoked one's date is when it was revoked, its last change.
    select i.id, null, i.id, i.name, i.name, null, i.email, i.role,
      case
        when i.revoked_at is not null then 'revoked'
        when i.expires_at > now() then 'invited'
        else 'invitation_expired'
      end,
      i.updated_at
    from public.invitations i
    where i.accepted_at is null
      and not exists (
        select 1 from public.profiles p join auth.users u on u.id = p.id
        where lower(u.email::text) = i.email
      )
  ),
  matching as (
    select e.* from everyone e
    where (p_role is null or e.account_role = p_role)
      and (p_status is null or e.account_status = p_status)
      and (search_text is null
        or position(search_text in lower(concat_ws(' ', e.person, e.farm, e.address))) > 0)
  ),
  counted as (
    select m.*, count(*) over () as matched from matching m
  )
  select c.row_id, c.account_id, c.invite_id, c.shown_name, c.person, c.farm, c.address,
    c.account_role, c.account_status, c.since_at, c.matched
  from counted c
  where p_after_id is null or (c.shown_name, c.row_id) > (p_after_name, p_after_id)
  order by c.shown_name, c.row_id
  limit p_limit;
end;
$$;
