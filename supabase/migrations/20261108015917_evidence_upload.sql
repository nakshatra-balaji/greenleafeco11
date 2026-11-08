-- Evidence uploads (api.md §7.1 and §7.2; data-model.md, File storage). The
-- evidence-upload Edge Function checks each request with
-- check_evidence_upload, then stores accepted files in the final bucket. A
-- trigger on that bucket enforces the rules again at the moment a file is
-- stored, whoever stores it, and records the field's folder on the answer.
--
-- The file is copied into the final bucket outside any transaction of ours,
-- so the trigger is what keeps two requests from crossing: it locks the
-- submission like submit_evidence does, so a file stored while the farm
-- submits either lands first and is counted by the submit, or waits and is
-- refused; and two files arriving at once for a field with four can't both
-- get in.

-- The upload function calls this as the signed-in farm before issuing an
-- upload link, and again before storing the file. It returns the field's
-- folder in the final bucket, the kind of file the field takes ('jpeg' for
-- image fields, 'pdf' for file fields), and whether the given upload is
-- already stored there.
--
-- Errors: 42501 for anyone but the owning farm (a missing submission looks
-- the same); 22023 for a field that isn't one of the criterion's image or
-- file fields; 55000 once the submission isn't draft or needs_clarification;
-- 54000 when the field already holds 5 files. An upload that's already
-- stored reports stored = true without the state or count checks, so a
-- retried finalize succeeds even after the farm has submitted.
create function public.check_evidence_upload(
  p_submission_id uuid,
  p_field_id uuid,
  p_upload_id uuid default null
)
returns table (folder text, file_kind text, stored boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  submission public.evidence_submissions;
  field public.evidence_fields;
  v_folder text;
  v_kind text;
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

  v_folder := submission.farm_id::text || '/' || submission.id::text || '/' || field.id::text || '/';
  v_kind := case field.field_type when 'image' then 'jpeg' else 'pdf' end;

  if p_upload_id is not null and exists (
    select 1 from storage.objects o
    where o.bucket_id = 'evidence'
      and o.name = v_folder || p_upload_id::text || case v_kind when 'jpeg' then '.jpg' else '.pdf' end
  ) then
    return query select v_folder, v_kind, true;
    return;
  end if;

  if submission.status not in ('draft', 'needs_clarification') then
    raise exception 'This submission can''t be changed now' using errcode = '55000';
  end if;
  if (
    select count(*) from storage.objects o
    where o.bucket_id = 'evidence' and starts_with(o.name, v_folder)
  ) >= 5 then
    raise exception 'This field already has 5 files' using errcode = '54000';
  end if;

  return query select v_folder, v_kind, false;
end;
$$;

-- Runs before a file is stored in, or moved into, the final bucket. A file
-- must be named {farm_id}/{evidence_submission_id}/{evidence_field_id}/
-- {upload_id}.jpg or .pdf, with the submission's own farm, a field of its
-- criterion, and the extension matching the field (.jpg for image fields,
-- .pdf for file fields). The submission must be draft or needs_clarification,
-- and the field may hold at most 5 files. The answer's path is then set to
-- the field's folder, creating the answer if there isn't one yet.
--
-- Errors: 22023 for a badly formed name; 23503 for a name that doesn't match
-- a submission, its farm, or a field of its criterion; 23514 for the wrong
-- extension; 55000 for a closed submission; 54000 for a sixth file.
create function public.accept_evidence_file()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uuid_pattern constant text := '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  submission public.evidence_submissions;
  field public.evidence_fields;
  v_folder text;
begin
  -- The app can't write to this bucket at all (it has no insert or update
  -- rules), so app requests are left to the access rules to refuse. Checking
  -- them here first would lock the submission and could reveal the state of
  -- another farm's submission through the error.
  if current_setting('role', true) in ('anon', 'authenticated') then
    return new;
  end if;

  if new.name !~ ('^' || uuid_pattern || '/' || uuid_pattern || '/' || uuid_pattern || '/'
                  || uuid_pattern || '\.(jpg|pdf)$') then
    raise exception 'Evidence files are named {farm}/{submission}/{field}/{upload}.jpg or .pdf'
      using errcode = '22023';
  end if;

  select s.* into submission
  from public.evidence_submissions s
  where s.id = split_part(new.name, '/', 2)::uuid
  for update;
  if not found or submission.farm_id::text <> split_part(new.name, '/', 1) then
    raise exception 'An evidence file must be filed under its submission''s farm' using errcode = '23503';
  end if;
  if submission.status not in ('draft', 'needs_clarification') then
    raise exception 'Files can be added only while a submission is draft or needs clarification'
      using errcode = '55000';
  end if;

  select f.* into field
  from public.evidence_fields f
  where f.id = split_part(new.name, '/', 3)::uuid and f.criteria_id = submission.criteria_id;
  if not found then
    raise exception 'That field isn''t part of this submission''s criterion' using errcode = '23503';
  end if;
  if (field.field_type::text, right(new.name, 3)) not in (('image', 'jpg'), ('file', 'pdf')) then
    raise exception 'Image fields take JPEG photos and file fields take PDFs' using errcode = '23514';
  end if;

  v_folder := split_part(new.name, '/', 1) || '/' || split_part(new.name, '/', 2) || '/'
              || split_part(new.name, '/', 3) || '/';
  if (
    select count(*) from storage.objects o
    where o.bucket_id = 'evidence'
      and starts_with(o.name, v_folder)
      and o.name <> new.name
      and o.id <> new.id
  ) >= 5 then
    raise exception 'A field holds at most 5 files' using errcode = '54000';
  end if;

  insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, path)
  values (submission.id, field.id, v_folder)
  on conflict (evidence_submission_id, evidence_field_id)
  do update set path = excluded.path
  where public.evidence_submission_fields.path is distinct from excluded.path;

  return new;
end;
$$;

create trigger evidence_files_accept
  before insert or update of bucket_id, name on storage.objects
  for each row
  when (new.bucket_id = 'evidence')
  execute function public.accept_evidence_file();

revoke execute on function public.check_evidence_upload(uuid, uuid, uuid) from public, anon;
grant execute on function public.check_evidence_upload(uuid, uuid, uuid) to authenticated;
revoke execute on function public.accept_evidence_file() from public, anon, authenticated;
