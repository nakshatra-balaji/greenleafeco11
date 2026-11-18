-- Reading the audit log as events (audit log plan step 2; decisions
-- 2026-11-17). Administrators read the log only through admin_audit_events(),
-- never the raw rows: it groups the rows one action wrote into an event,
-- names who and what the event is about, and replaces private values with a
-- mark that they changed. Every change is available; filters narrow it.

-- A row as it is now, or, once deleted, as the log last recorded it. Only
-- the event function calls it, with table names of its own.
create function audit.row_data(p_table text, p_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  found_row jsonb;
begin
  if p_id is null then
    return null;
  end if;

  execute format('select to_jsonb(t) from public.%I t where t.id = $1', p_table)
    into found_row using p_id;
  if found_row is null then
    select coalesce(l.new_data, l.old_data) into found_row
    from audit.audit_log l
    where l.table_name = p_table and l.record_id = p_id
    order by l.changed_at desc, l.id desc
    limit 1;
  end if;
  return found_row;
end;
$$;

-- The fields a logged change made, before and after, by name. IDs and
-- timestamps the database keeps for itself are left out. A private field
-- shows only that it changed: evidence answers, captions, file paths, and
-- summaries; contact phone and email; street addresses; and invitees'
-- emails (decided 2026-11-17).
create function audit.changed_fields(p_table text, p_old jsonb, p_new jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    case when f.private
      then jsonb_build_object('name', f.key, 'private', true)
      else jsonb_build_object('name', f.key, 'private', false, 'old', p_old -> f.key, 'new', p_new -> f.key)
    end
    order by f.key
  ), '[]'::jsonb)
  from (
    select k.key,
      k.key = any (case p_table
        when 'farms' then array['contact_phone', 'contact_email', 'address_street']
        when 'invitations' then array['email']
        when 'evidence_submissions' then array['summary']
        when 'evidence_submission_fields' then array['path', 'text_value', 'date_value', 'description']
        else array[]::text[]
      end) as private
    from jsonb_object_keys(coalesce(p_old, '{}'::jsonb) || coalesce(p_new, '{}'::jsonb)) as k(key)
    where k.key not in ('id', 'public_id', 'created_at', 'updated_at', 'approved_by', 'invited_by')
      and k.key not like '%\_id'
      and coalesce(p_old -> k.key, 'null'::jsonb) is distinct from coalesce(p_new -> k.key, 'null'::jsonb)
  ) f;
$$;

revoke execute on all functions in schema audit from public, anon, authenticated, service_role;

-- Events from the audit log, newest first, for administrators (api.md
-- §6.17). An event is what one user did to one thing in one transaction:
-- a review decision and the submission status it sets are one event, while
-- the badge it issues is another, at the same moment. Each event has one
-- type:
--   accounts      profiles and consents
--   invitations   invitations
--   farms         farms
--   products      products
--   criteria      criteria, their evidence fields, and badge types
--   evidence      submissions and their answers, outside a review
--   reviews       review holds and decisions, with the status they set
--   badges        badges and the submissions that earned them
--   volunteering  opportunities and signups
--   tokens        token ledger rows
-- Filters: p_types (null or empty for every type); p_search, matched
-- without regard to case against the person who acted, the event's subject,
-- its farm, and its volunteer; and p_from (inclusive) to p_to (exclusive).
-- p_event_id gives one event. Names are current; a deleted farm, product, or
-- other record keeps the name the log last recorded, while a deleted account
-- has no name, for the screen to show "Deleted user". Paged by
-- (occurred_at, event_id) before the cursor; total_count counts every event
-- the filters match. Errors: 42501 not an administrator; 22023 an unknown
-- type, a limit outside 1-101, a search over 100 characters, a range that
-- ends before it starts, or half a cursor.
create function public.admin_audit_events(
  p_types text[] default null,
  p_search text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 20,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_event_id uuid default null
)
returns table (
  event_id uuid,
  event_type text,
  occurred_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_role public.user_role,
  subject_kind text,
  subject_id uuid,
  subject_name text,
  farm_id uuid,
  farm_name text,
  member_id uuid,
  member_name text,
  changes jsonb,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := nullif(lower(btrim(p_search)), '');
  event_transaction xid8;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_types is not null and not p_types <@ array[
    'accounts', 'invitations', 'farms', 'products', 'criteria', 'evidence', 'reviews', 'badges',
    'volunteering', 'tokens'
  ] then
    raise exception 'Unknown event type' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101 then
    raise exception 'The limit must be between 1 and 101' using errcode = '22023';
  end if;
  if length(search_text) > 100 then
    raise exception 'Search for at most 100 characters' using errcode = '22023';
  end if;
  if p_from is not null and p_to is not null and p_from >= p_to then
    raise exception 'The date range must end after it starts' using errcode = '22023';
  end if;
  if (p_before_at is null) <> (p_before_id is null) then
    raise exception 'A cursor needs both its time and its ID' using errcode = '22023';
  end if;

  if p_event_id is not null then
    select l.transaction_id into event_transaction from audit.audit_log l where l.id = p_event_id;
    if not found then
      return;
    end if;
  end if;

  return query
  with logged as (
    select l.id, l.profile_id, l.table_name, l.action, l.old_data, l.new_data, l.transaction_id, l.changed_at,
      case l.table_name
        when 'profiles' then 'profile'
        when 'consents' then 'profile'
        when 'invitations' then 'invitation'
        when 'farms' then 'farm'
        when 'products' then 'product'
        when 'criteria' then 'criterion'
        when 'evidence_fields' then 'criterion'
        when 'badge_types' then 'badge_type'
        when 'evidence_submissions' then 'submission'
        when 'evidence_submission_fields' then 'submission'
        when 'review_decisions' then 'submission'
        when 'badges' then 'badge'
        when 'badge_submissions' then 'badge'
        when 'volunteer_opportunities' then 'opportunity'
        when 'volunteer_signups' then 'signup'
        when 'token_transactions' then 'token'
      end as kind,
      -- Answers are logged against their submission and a badge's links
      -- against their badge already.
      case l.table_name
        when 'consents' then (coalesce(l.new_data, l.old_data) ->> 'profile_id')::uuid
        when 'evidence_fields' then (coalesce(l.new_data, l.old_data) ->> 'criteria_id')::uuid
        when 'review_decisions' then (coalesce(l.new_data, l.old_data) ->> 'evidence_submission_id')::uuid
        else l.record_id
      end as subject
    from audit.audit_log l
    where (event_transaction is null or l.transaction_id = event_transaction)
      and (p_from is null or l.changed_at >= p_from)
      and (p_to is null or l.changed_at < p_to)
  ),
  grouped as (
    select
      (array_agg(g.id order by g.changed_at, g.id))[1] as e_id,
      min(g.changed_at) as e_at,
      g.profile_id as e_actor,
      g.kind as e_kind,
      g.subject as e_subject,
      bool_or(g.table_name = 'review_decisions') as e_reviewed,
      jsonb_agg(jsonb_build_object(
        'table', g.table_name,
        'action', g.action,
        'label', case g.table_name
          when 'evidence_fields' then coalesce(g.new_data, g.old_data) ->> 'label'
          when 'evidence_submission_fields' then audit.row_data('evidence_fields',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_field_id')::uuid) ->> 'label'
          when 'badge_submissions' then audit.row_data('criteria', (audit.row_data('evidence_submissions',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_submission_id')::uuid) ->> 'criteria_id')::uuid) ->> 'name'
        end,
        'fields', audit.changed_fields(g.table_name, g.old_data, g.new_data)
      ) order by g.changed_at, g.id) as e_changes
    from logged g
    group by g.transaction_id, g.profile_id, g.kind, g.subject
  ),
  described as (
    select e.*,
      case e.e_kind
        when 'profile' then 'accounts'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'criteria'
        when 'submission' then case when e.e_reviewed then 'reviews' else 'evidence' end
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteering'
        when 'signup' then 'volunteering'
        else 'tokens'
      end as e_type,
      audit.row_data(case e.e_kind
        when 'profile' then 'profiles'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'badge_types'
        when 'submission' then 'evidence_submissions'
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteer_opportunities'
        when 'signup' then 'volunteer_signups'
        else 'token_transactions'
      end, e.e_subject) as e_row
    from grouped e
  ),
  labeled as (
    select d.e_id, d.e_at, d.e_actor, d.e_kind, d.e_subject, d.e_type, d.e_changes,
      actor_profile.name as a_name,
      actor_profile.role as a_role,
      case d.e_kind
        when 'profile' then subject_profile.name
        when 'invitation' then d.e_row ->> 'name'
        when 'farm' then d.e_row ->> 'farm_name'
        when 'product' then d.e_row ->> 'name'
        when 'criterion' then d.e_row ->> 'name'
        when 'badge_type' then d.e_row ->> 'name'
        when 'submission' then audit.row_data('criteria', (d.e_row ->> 'criteria_id')::uuid) ->> 'name'
        when 'badge' then audit.row_data('badge_types', (d.e_row ->> 'badge_type_id')::uuid) ->> 'name'
        when 'opportunity' then d.e_row ->> 'title'
        else coalesce(o.opportunity ->> 'title',
          audit.row_data('products', (d.e_row ->> 'product_id')::uuid) ->> 'name')
      end as s_name,
      fr.farm_ref as f_id,
      audit.row_data('farms', fr.farm_ref) ->> 'farm_name' as f_name,
      mr.member_ref as m_id,
      member_profile.name as m_name
    from described d
    left join public.profiles actor_profile on actor_profile.id = d.e_actor
    left join public.profiles subject_profile on d.e_kind = 'profile' and subject_profile.id = d.e_subject
    cross join lateral (
      select case d.e_kind
        when 'signup' then audit.row_data('volunteer_opportunities', (d.e_row ->> 'volunteer_opportunity_id')::uuid)
        when 'token' then audit.row_data('volunteer_opportunities', (audit.row_data('volunteer_signups',
          (d.e_row ->> 'volunteer_signup_id')::uuid) ->> 'volunteer_opportunity_id')::uuid)
      end as opportunity
    ) o
    cross join lateral (
      select case d.e_kind
        when 'farm' then d.e_subject
        when 'profile' then (select f.id from public.farms f where f.profile_id = d.e_subject)
        when 'signup' then (o.opportunity ->> 'farm_id')::uuid
        else (d.e_row ->> 'farm_id')::uuid
      end as farm_ref
    ) fr
    cross join lateral (
      select case when d.e_kind in ('signup', 'token') then (d.e_row ->> 'profile_id')::uuid end as member_ref
    ) mr
    left join public.profiles member_profile on member_profile.id = mr.member_ref
  ),
  matching as (
    select m.* from labeled m
    where (p_event_id is null or m.e_id = p_event_id)
      and (p_types is null or cardinality(p_types) = 0 or m.e_type = any (p_types))
      and (search_text is null
        or position(search_text in lower(concat_ws(' ', m.a_name, m.s_name, m.f_name, m.m_name))) > 0)
  )
  select m.e_id, m.e_type, m.e_at, m.e_actor, m.a_name, m.a_role, m.e_kind, m.e_subject, m.s_name,
    m.f_id, m.f_name, m.m_id, m.m_name, m.e_changes,
    (select count(*) from matching)
  from matching m
  where p_before_at is null or (m.e_at, m.e_id) < (p_before_at, p_before_id)
  order by m.e_at desc, m.e_id desc
  limit p_limit;
end;
$$;

revoke execute on function public.admin_audit_events(text[], text, timestamptz, timestamptz, integer, timestamptz, uuid, uuid)
  from public, anon;
grant execute on function public.admin_audit_events(text[], text, timestamptz, timestamptz, integer, timestamptz, uuid, uuid)
  to authenticated;
