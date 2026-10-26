-- Smoke test: confirms pgTAP runs against the local database.
-- Access-matrix (RLS) tests go in this folder as the schema is built.
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
select ok(true, 'pgTAP is working');
select * from finish();
rollback;
