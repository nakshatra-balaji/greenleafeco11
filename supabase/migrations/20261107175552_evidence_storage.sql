-- Evidence file storage (docs/data-model.md, File storage; api.md §7;
-- docs/security.md). Files go through two private buckets: a farm's app
-- uploads to staging, and the upload function checks each file and moves it
-- to the final bucket. Nobody reads staging, and only the server writes the
-- final bucket.
--
-- The buckets are created here rather than in config.toml, so they exist
-- wherever the migrations run: locally, in CI (which starts only the
-- database), and on a hosted project.

-- Both take JPEG photos and PDFs up to 10 MB, the PDF limit. Storage checks
-- the declared type and the size on upload; the upload function then checks
-- the actual contents and the photo limit of 1000×1000 (api.md §7.2).
-- Versioning stays off: submit_evidence counts a field's files from
-- storage.objects, and old versions would count too.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('evidence-staging', 'evidence-staging', false, 10485760, array['image/jpeg', 'application/pdf']),
  ('evidence', 'evidence', false, 10485760, array['image/jpeg', 'application/pdf']);

-- Staging: a farm uploads only directly under its own folder,
-- {profile_id}/{upload_id}. There are no read, update, or delete rules, so
-- nobody reads or changes staging files from the app.
create policy "Farms upload evidence to their own staging folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'evidence-staging'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and cardinality(storage.foldername(name)) = 1
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'farm'
    )
  );

-- Final bucket: files live at {farm_id}/{evidence_submission_id}/
-- {evidence_field_id}/{upload_id}.{ext}. A file is readable exactly when its
-- submission is, and only if the submission belongs to the farm in the path:
-- the farm reads its own, and reviewers and administrators read anything past
-- a draft (the evidence_submissions policies, applied through the subquery).
-- There are no write rules: only the upload function writes here.
create policy "Evidence files are readable with their submission"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'evidence'
    and exists (
      select 1 from public.evidence_submissions s
      where s.id::text = (storage.foldername(name))[2]
        and s.farm_id::text = (storage.foldername(name))[1]
    )
  );
