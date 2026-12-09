-- The app is renamed Wundergrow (decided 2026-12-08). delete_account() tells a
-- leaving farm's volunteers that it cancelled their opportunities "when it left
-- Green Leaf"; it now says Wundergrow. Notifications already sent keep their
-- text. Otherwise unchanged from 20261207100000_account_deletion.sql.
--
-- Internal names such as the green_leaf_* advisory-lock keys and the
-- green_leaf.* settings stay as they are: nobody sees them, and every function
-- sharing a lock key would have to change at once to keep serializing.

create or replace function public.delete_account(p_profile_id uuid)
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
    format('%s cancelled “%s” when it left Wundergrow.', coalesce(nullif(btrim(f.farm_name), ''), 'The farm'), o.title),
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
