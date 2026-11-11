-- Evidence cleanup (api.md §7.2; data-model.md, File storage). Once an hour,
-- the database asks the evidence-cleanup Edge Function to delete:
--
-- - staging uploads more than 24 hours old, finalized or not; and
-- - files in the final bucket whose submission no longer exists, such as a
--   deleted farm's, or that aren't filed under their submission's farm.
--
-- Only Storage's own API deletes a file's stored copy (deleting the row in
-- SQL would leave the copy behind), so the database finds the files and the
-- function deletes them. The function calls the two listing functions below
-- with the server's key.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Staging uploads written more than 24 hours ago, oldest first. An upload
-- token lasts two hours, so anything this old was finalized (and its copy
-- left behind), refused for a reason a retry might fix, or abandoned.
create function public.expired_staging_uploads(p_limit integer default 500)
returns table (file_path text)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'evidence-staging'
    and o.created_at < now() - interval '24 hours'
  order by o.created_at, o.name
  limit least(greatest(p_limit, 1), 500);
$$;

-- Files in the final bucket that no submission counts: those whose
-- submission was deleted (with its farm), and any not filed under their
-- submission's farm. evidence_files_protect lets all of these be deleted.
create function public.orphaned_evidence_files(p_limit integer default 500)
returns table (file_path text)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'evidence'
    and not exists (
      select 1 from public.evidence_submissions s
      where s.id::text = split_part(o.name, '/', 2)
        and s.farm_id::text = split_part(o.name, '/', 1)
    )
  order by o.created_at, o.name
  limit least(greatest(p_limit, 1), 500);
$$;

-- Asks the evidence-cleanup function to run, and returns pg_net's request
-- ID. It reads the project's address and service role key from Supabase
-- Vault, as the secrets project_url and service_role_key, which are added
-- by hand in each environment and never committed (docs/dependencies.md).
-- Until both are there it does nothing and returns null, so a local
-- database without them runs the schedule harmlessly.
create function public.request_evidence_cleanup()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'service_role_key';

  if v_url is null or v_key is null then
    return null;
  end if;

  return net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/evidence-cleanup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.expired_staging_uploads(integer) from public, anon, authenticated;
grant execute on function public.expired_staging_uploads(integer) to service_role;
revoke execute on function public.orphaned_evidence_files(integer) from public, anon, authenticated;
grant execute on function public.orphaned_evidence_files(integer) to service_role;
revoke execute on function public.request_evidence_cleanup() from public, anon, authenticated, service_role;

-- Every hour, at 17 minutes past.
select cron.schedule('evidence-cleanup', '17 * * * *', 'select public.request_evidence_cleanup()');
