-- In-app notifications for community members when a farm changes an
-- opportunity they are currently signed up for (GLE-191). Delivery is stored
-- in Postgres so it is reliable across devices and app restarts; email and
-- push delivery remain outside this ticket.

create type public.notification_kind as enum (
  'volunteer_opportunity_changed',
  'volunteer_opportunity_cancelled'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  volunteer_opportunity_id uuid not null references public.volunteer_opportunities (id) on delete cascade,
  kind public.notification_kind not null,
  title text not null check (btrim(title) <> ''),
  message text not null check (btrim(message) <> ''),
  changed_fields text[] not null check (cardinality(changed_fields) > 0),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (read_at is null or read_at >= created_at)
);

create index notifications_profile_created_idx
  on public.notifications (profile_id, created_at desc, id desc);
create index notifications_profile_unread_idx
  on public.notifications (profile_id, created_at desc)
  where read_at is null;
create index notifications_opportunity_idx
  on public.notifications (volunteer_opportunity_id);

alter table public.notifications enable row level security;

create policy "Members read their own notifications"
  on public.notifications for select
  to authenticated
  using (profile_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

-- Notifications contain user data and therefore follow the repository's
-- append-only audit rule for every public table.
create trigger notifications_audit
  after insert or update or delete on public.notifications
  for each row execute function audit.log_change();

-- Makes one notification per update, per currently signed-up member. A farm
-- may change several fields in one save; those changes belong in one message,
-- not a burst of notifications. Withdrawn or already-decided volunteers are
-- left out. Internal-only changes such as updated_at and terms_version do not
-- notify by themselves.
create function public.notify_volunteer_opportunity_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fields text[];
  notification_kind public.notification_kind;
  notification_message text;
begin
  fields := array_remove(array[
    case when new.title is distinct from old.title then 'title' end,
    case when new.description is distinct from old.description then 'description' end,
    case when new.capacity is distinct from old.capacity then 'capacity' end,
    case when (new.start_at, new.end_at) is distinct from (old.start_at, old.end_at) then 'schedule' end,
    case when new.status is distinct from old.status then 'availability' end,
    case when new.token_amt is distinct from old.token_amt then 'token amount' end,
    case when new.completion_requirements is distinct from old.completion_requirements then 'completion requirements' end,
    case when new.safety_info is distinct from old.safety_info then 'safety information' end,
    case when (new.accessibility_features, new.accessibility_info)
      is distinct from (old.accessibility_features, old.accessibility_info) then 'accessibility information' end,
    case when (new.cancelled_at, new.cancelled_reason)
      is distinct from (old.cancelled_at, old.cancelled_reason) then 'cancellation' end
  ], null);

  if cardinality(fields) = 0 then
    return new;
  end if;

  if new.cancelled_at is not null and old.cancelled_at is null then
    notification_kind := 'volunteer_opportunity_cancelled';
    notification_message := format(
      'The farm cancelled “%s”.%s',
      new.title,
      case when new.cancelled_reason is null then '' else format(' Reason: %s', new.cancelled_reason) end
    );
  else
    notification_kind := 'volunteer_opportunity_changed';
    notification_message := format(
      'The farm changed %s for “%s”. Review the latest details.',
      array_to_string(fields, ', '),
      new.title
    );
  end if;

  insert into public.notifications (
    profile_id, volunteer_opportunity_id, kind, title, message, changed_fields
  )
  select s.profile_id, new.id, notification_kind,
    case notification_kind
      when 'volunteer_opportunity_cancelled' then 'Volunteer opportunity cancelled'
      else 'Volunteer opportunity changed'
    end,
    notification_message,
    fields
  from public.volunteer_signups s
  where s.volunteer_opportunity_id = new.id
    and s.status = 'signed_up';

  return new;
end;
$$;

revoke all on function public.notify_volunteer_opportunity_changes() from public, anon, authenticated;

create trigger volunteer_opportunities_notify_changes
  after update of title, description, capacity, start_at, end_at, status,
    token_amt, completion_requirements, safety_info, accessibility_features,
    accessibility_info, cancelled_at, cancelled_reason
  on public.volunteer_opportunities
  for each row execute function public.notify_volunteer_opportunity_changes();

-- One stable page of the signed-in community member's notifications, newest
-- first. Other roles have no notification center under this ticket.
create function public.my_notifications(
  p_limit integer default 20,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  volunteer_opportunity_id uuid,
  kind public.notification_kind,
  title text,
  message text,
  changed_fields text[],
  created_at timestamptz,
  read_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'community_member'
  ) then
    raise exception 'Community member account required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_before_created_at is null) <> (p_before_id is null) then
    raise exception 'A page cursor needs both created_at and id' using errcode = '22023';
  end if;

  return query
  select n.id, n.volunteer_opportunity_id, n.kind, n.title, n.message,
    n.changed_fields, n.created_at, n.read_at
  from public.notifications n
  where n.profile_id = auth.uid()
    and (p_before_id is null or (n.created_at, n.id) < (p_before_created_at, p_before_id))
  order by n.created_at desc, n.id desc
  limit p_limit;
end;
$$;

create function public.unread_notification_count()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'community_member'
  ) then
    raise exception 'Community member account required' using errcode = '42501';
  end if;
  return (select count(*)::integer from public.notifications n
    where n.profile_id = auth.uid() and n.read_at is null);
end;
$$;

create function public.mark_notification_read(p_notification_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  marked_at timestamptz;
begin
  update public.notifications n
  set read_at = coalesce(n.read_at, now())
  where n.id = p_notification_id and n.profile_id = auth.uid()
  returning n.read_at into marked_at;
  if marked_at is null then
    raise exception 'Notification not found' using errcode = '42501';
  end if;
  return marked_at;
end;
$$;

create function public.mark_all_notifications_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  marked integer;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'community_member'
  ) then
    raise exception 'Community member account required' using errcode = '42501';
  end if;
  update public.notifications set read_at = now()
  where profile_id = auth.uid() and read_at is null;
  get diagnostics marked = row_count;
  return marked;
end;
$$;

revoke execute on function public.my_notifications(integer, timestamptz, uuid) from public, anon;
revoke execute on function public.unread_notification_count() from public, anon;
revoke execute on function public.mark_notification_read(uuid) from public, anon;
revoke execute on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.my_notifications(integer, timestamptz, uuid) to authenticated;
grant execute on function public.unread_notification_count() to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
