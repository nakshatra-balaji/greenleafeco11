-- Deleting your own account (remaining work plan §2; api.md §3.2; project
-- owner's decisions, 2026-12-07).
--
-- delete_account() deletes a person's profile in one transaction, which
-- deletes everything that hangs off it (decided 2026-11-16), and the
-- delete-account Edge Function then deletes their login through Supabase's
-- admin API, as revoking an invitation does. Running it again finishes a
-- login whose deletion failed.
--
-- - Community members and farms can always delete their accounts. Reviewers
--   and administrators can too, unless decisions that must be kept point to
--   them: a finished review decision, a badge approval, or a badge status
--   change. Those keep the account (the foreign keys refuse), and they're
--   told to have an administrator turn their access off instead. Reviews
--   still in progress are released, as turning access off does. The last
--   administrator can't delete their account.
-- - The audit log keeps who did what and when, but the copies of the deleted
--   records' data are blanked down to their IDs: the log's one permitted
--   change, made only here.
-- - A farm's volunteers signed up for opportunities that haven't ended are
--   told they're cancelled, and notifications now outlive their opportunity.

-- Notifications ---------------------------------------------------------------

-- A notification outlives its opportunity, so a member still sees that it was
-- cancelled once the farm is gone. Its title and message carry the details.
alter table public.notifications
  alter column volunteer_opportunity_id drop not null,
  drop constraint notifications_volunteer_opportunity_id_fkey,
  add constraint notifications_volunteer_opportunity_id_fkey
    foreign key (volunteer_opportunity_id) references public.volunteer_opportunities (id) on delete set null;

-- The audit log ---------------------------------------------------------------

-- When a row's data was blanked because its account was deleted.
alter table audit.audit_log add column redacted_at timestamptz;

-- A row's data with only its IDs left: `id` and the `…_id` columns, which
-- still say which records an event was about.
create function audit.keep_ids(p_data jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when p_data is null then null else coalesce(
    (select jsonb_object_agg(e.key, e.value) from jsonb_each(p_data) e
     where e.key = 'id' or e.key like '%\_id'),
    '{}'::jsonb
  ) end;
$$;

-- Append-only, with one exception: delete_account() blanks the data of the
-- rows about the records it deleted, down to their IDs, once. Nothing else
-- in a row may change, and it has to be asked for in the same transaction.
create function audit.refuse_change_except_redaction()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and current_setting('green_leaf.audit_redaction', true) = 'on'
    and old.redacted_at is null
    and new.redacted_at is not null
    and (new.id, new.profile_id, new.table_name, new.record_id, new.action, new.transaction_id, new.changed_at)
      is not distinct from (old.id, old.profile_id, old.table_name, old.record_id, old.action, old.transaction_id, old.changed_at)
    and new.old_data is not distinct from audit.keep_ids(old.old_data)
    and new.new_data is not distinct from audit.keep_ids(old.new_data) then
    return new;
  end if;
  raise exception 'The audit log is append-only' using errcode = '55000';
end;
$$;

drop trigger audit_log_append_only on audit.audit_log;
create trigger audit_log_append_only
  before update or delete on audit.audit_log
  for each row execute function audit.refuse_change_except_redaction();

revoke execute on all functions in schema audit from public, anon, authenticated, service_role;

-- Deleting an account -----------------------------------------------------------

-- Deletes the account p_profile_id, with everything that hangs off it, and
-- returns nothing; the delete-account Edge Function, which has checked the
-- caller's password, then deletes their login. Errors:
--   P0002 no such profile, which is also what a repeat finds: the Edge
--         Function then just deletes the login
--   55000 the last administrator, or decisions that must be kept point to
--         the account; the message says which, written to be shown
create function public.delete_account(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- The log rows this call writes are the ones from now on, in this
  -- transaction.
  v_started timestamptz := clock_timestamp();
  v_profile public.profiles;
  v_email text;
  v_previous_actor uuid;
begin
  select * into v_profile from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;

  -- The same lock as sign-up and the last-administrator rule, so two
  -- administrators can't both leave at once.
  if v_profile.role = 'admin' then
    perform pg_advisory_xact_lock(hashtext('green_leaf_administrators'));
    if not exists (select 1 from public.profiles where role = 'admin' and id <> p_profile_id) then
      raise exception 'You''re the only administrator, so your account can''t be deleted. Invite another administrator first'
        using errcode = '55000';
    end if;
  end if;

  v_previous_actor := audit.act_as(p_profile_id);

  -- A reviewer's reviews in progress are released, as turning their access
  -- off does, so those submissions go back to the queue.
  perform 1 from public.evidence_submissions s
  where s.id in (
    select d.evidence_submission_id from public.review_decisions d
    where d.reviewer_id = p_profile_id and d.decision = 'in_progress'
  )
  order by s.id
  for update;
  delete from public.review_decisions where reviewer_id = p_profile_id and decision = 'in_progress';

  -- A farm's volunteers signed up for an opportunity that hasn't ended are
  -- told it's cancelled. The notification stays once the opportunity goes.
  insert into public.notifications (profile_id, volunteer_opportunity_id, kind, title, message, changed_fields)
  select s.profile_id, o.id, 'volunteer_opportunity_cancelled', 'Volunteer opportunity cancelled',
    format('%s cancelled “%s” when it left Green Leaf.', coalesce(nullif(btrim(f.farm_name), ''), 'The farm'), o.title),
    array['cancellation']
  from public.farms f
  join public.volunteer_opportunities o on o.farm_id = f.id
  join public.volunteer_signups s on s.volunteer_opportunity_id = o.id
  where f.profile_id = p_profile_id
    and o.cancelled_at is null
    and o.end_at > now()
    and s.status = 'signed_up';

  -- A reviewer's or administrator's invitation holds their email and name.
  select lower(email) into v_email from auth.users where id = p_profile_id;
  if v_email is not null then
    delete from public.invitations where email = v_email;
  end if;

  begin
    delete from public.profiles where id = p_profile_id;
  exception when foreign_key_violation then
    raise exception '%', case v_profile.role
        when 'reviewer' then 'Your review decisions are kept for accountability, so your account can''t be deleted. Ask an administrator to turn off your access instead'
        when 'admin' then 'Your decisions as an administrator are kept for accountability, so your account can''t be deleted'
        else 'Records that must be kept point to your account, so it can''t be deleted'
      end
      using errcode = '55000';
  end;

  -- Every record this deleted keeps its log rows, but only their IDs: who
  -- did what to which record, and when, without the data.
  perform set_config('green_leaf.audit_redaction', 'on', true);
  update audit.audit_log l
  set old_data = audit.keep_ids(l.old_data),
      new_data = audit.keep_ids(l.new_data),
      redacted_at = now()
  where l.redacted_at is null
    and (l.table_name, l.record_id) in (
      select d.table_name, d.record_id from audit.audit_log d
      where d.transaction_id = pg_current_xact_id() and d.changed_at >= v_started and d.action = 'delete'
    );
  perform set_config('green_leaf.audit_redaction', '', true);

  perform audit.act_as(v_previous_actor);
end;
$$;

revoke execute on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;
