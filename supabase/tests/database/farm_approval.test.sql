begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
insert into auth.users(id,email,raw_user_meta_data) values
('15500000-0000-0000-0000-000000000001','approval@test.example','{"name":"Farmer","role":"farm","consent_version":"v1"}');
insert into public.farms(id,profile_id,farm_name) values
('15500000-0000-0000-0000-000000000002','15500000-0000-0000-0000-000000000001','Approval farm');
insert into public.criteria(id,name,badge_type_id) values
('15500000-0000-0000-0000-000000000003','Approval criterion','b4d9e000-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"15500000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select throws_ok($$insert into public.evidence_submissions(farm_id,criteria_id) values ('15500000-0000-0000-0000-000000000002','15500000-0000-0000-0000-000000000003')$$,'42501',null,'unapproved farms cannot start drafts');
select throws_ok($$update public.farms set listed_status=true$$,'42501',null,'unapproved farms cannot list');
select throws_ok($$update public.farms set approval_status=true$$,'42501',null,'farms cannot approve themselves');
reset role;
update public.farms set approval_status=true where id='15500000-0000-0000-0000-000000000002';
set local role authenticated;
select lives_ok($$insert into public.evidence_submissions(farm_id,criteria_id) values ('15500000-0000-0000-0000-000000000002','15500000-0000-0000-0000-000000000003')$$,'approved farm starts draft');
select lives_ok($$update public.farms set listed_status=true$$,'approved farm lists itself');
select lives_ok($$update public.farms set listed_status=false$$,'approved farm unlists itself');
update public.farms set listed_status=true;
reset role;
update public.farms set approval_status=false where id='15500000-0000-0000-0000-000000000002';
select ok((select not listed_status from public.farms where id='15500000-0000-0000-0000-000000000002'),'removing approval unlists farm');
set local role authenticated;
select is((select status::text from public.evidence_submissions where farm_id='15500000-0000-0000-0000-000000000002'),'draft','existing draft remains readable');
select throws_ok($$select public.submit_evidence((select id from public.evidence_submissions where farm_id='15500000-0000-0000-0000-000000000002'))$$,'42501',null,'unapproved farm cannot submit existing draft');
reset role;
update public.farms set approval_status=true where id='15500000-0000-0000-0000-000000000002';
set local role authenticated;
select lives_ok($$select public.submit_evidence((select id from public.evidence_submissions where farm_id='15500000-0000-0000-0000-000000000002'))$$,'approved farm submits evidence');
reset role;
select * from finish();
rollback;
