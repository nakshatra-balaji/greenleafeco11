-- Viewing and removing evidence files (api.md §7.3 and §7.4; data-model.md,
-- File storage).
--
-- Viewing: evidence_files lists a submission's files, and the app asks
-- Storage for short-lived signed links to them with the user's own session.
-- Both go through the final bucket's read rule (the evidence_storage
-- migration), so a caller sees and opens only files whose submission they
-- can read.
--
-- Removing: the evidence-upload function checks a removal with
-- check_evidence_removal, then deletes the file through Storage with the
-- server's key. A trigger on the final bucket refuses removing or moving a
-- file once its submission is under review, whoever asks.

-- The files of a submission that the caller can read, in each field's
-- folder, oldest first: a farm's own files at any state, and for reviewers
-- and administrators, those of submissions past draft. It runs as the
-- caller, so the access rules on the answers and on the final bucket decide
-- which rows come back; nobody else gets an error, only no rows.
--
-- file_path is the file's path in the evidence bucket, for requesting a
-- signed link. It isn't for showing to people (api.md §2.2).
create function public.evidence_files(p_submission_id uuid)
returns table (
  evidence_field_id uuid,
  upload_id uuid,
  file_kind text,
  file_path text,
  size_bytes bigint,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    a.evidence_field_id,
    split_part(split_part(o.name, '/', 4), '.', 1)::uuid,
    case right(o.name, 3) when 'jpg' then 'jpeg' else 'pdf' end,
    o.name,
    (o.metadata ->> 'size')::bigint,
    o.created_at
  from public.evidence_submission_fields a
  join storage.objects o
    on o.bucket_id = 'evidence'
   and starts_with(o.name, a.path)
   and o.name ~ ('^' || a.path
                 || '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|pdf)$')
  where a.evidence_submission_id = p_submission_id
  order by a.evidence_field_id, o.created_at, o.name;
$$;

-- The upload function calls this as the signed-in farm before removing a
-- file. It returns the file's path in the final bucket and whether it's
-- there.
--
-- Errors: 42501 for anyone but the owning farm (a missing submission looks
-- the same); 22023 for a field that isn't one of the criterion's image or
-- file fields; 55000 when the file is there but the submission isn't draft
-- or needs_clarification. A file that isn't there reports present = false
-- without the state check, so a retried removal succeeds even after the
-- farm has submitted.
create function public.check_evidence_removal(
  p_submission_id uuid,
  p_field_id uuid,
  p_upload_id uuid
)
returns table (file_path text, present boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  submission public.evidence_submissions;
  field public.evidence_fields;
  v_path text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'farm') then
    raise exception 'Farm account required' using errcode = '42501';
  end if;

  select s.* into submission
  from public.evidence_submissions s
  join public.farms f on f.id = s.farm_id
  where s.id = p_submission_id and f.profile_id = auth.uid();
  if not found then
    raise exception 'Submission not found' using errcode = '42501';
  end if;

  select f.* into field
  from public.evidence_fields f
  where f.id = p_field_id
    and f.criteria_id = submission.criteria_id
    and f.field_type in ('image', 'file');
  if not found then
    raise exception 'That field doesn''t take files' using errcode = '22023';
  end if;

  v_path := submission.farm_id::text || '/' || submission.id::text || '/' || field.id::text || '/'
            || p_upload_id::text || case field.field_type when 'image' then '.jpg' else '.pdf' end;

  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'evidence' and o.name = v_path
  ) then
    return query select v_path, false;
    return;
  end if;

  if submission.status not in ('draft', 'needs_clarification') then
    raise exception 'This submission can''t be changed now' using errcode = '55000';
  end if;

  return query select v_path, true;
end;
$$;

-- Runs before a file in the final bucket is deleted, or moved elsewhere. If
-- the file belongs to a submission, it locks the submission as
-- submit_evidence does, and refuses unless the submission is draft or
-- needs_clarification. So a removal during a submit either finishes first,
-- and the submit sees the field without the file, or waits and is refused.
--
-- A file whose submission no longer exists can always be deleted: that's
-- how a deleted farm's files are cleared (plan step 2.5). So is a file that
-- isn't named and filed as an evidence file, which no submission counts.
--
-- Error: 55000 for a submission under review or decided.
create function public.protect_evidence_file()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uuid_pattern constant text := '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  v_status public.evidence_submission_status;
begin
  if tg_op = 'UPDATE' and new.bucket_id = old.bucket_id and new.name = old.name then
    return new;
  end if;

  if old.name ~ ('^' || uuid_pattern || '/' || uuid_pattern || '/' || uuid_pattern || '/'
                 || uuid_pattern || '\.(jpg|pdf)$') then
    select s.status into v_status
    from public.evidence_submissions s
    where s.id = split_part(old.name, '/', 2)::uuid
      and s.farm_id::text = split_part(old.name, '/', 1)
    for update;

    if found and v_status not in ('draft', 'needs_clarification') then
      raise exception 'Files can be removed only while a submission is draft or needs clarification'
        using errcode = '55000';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger evidence_files_protect
  before delete or update of bucket_id, name on storage.objects
  for each row
  when (old.bucket_id = 'evidence')
  execute function public.protect_evidence_file();

revoke execute on function public.evidence_files(uuid) from public, anon;
grant execute on function public.evidence_files(uuid) to authenticated;
revoke execute on function public.check_evidence_removal(uuid, uuid, uuid) from public, anon;
grant execute on function public.check_evidence_removal(uuid, uuid, uuid) to authenticated;
revoke execute on function public.protect_evidence_file() from public, anon, authenticated;
