begin;
create extension if not exists pgtap with schema extensions;
select plan(6);
insert into auth.users(id,email,raw_user_meta_data) values
('00000000-0000-0000-0000-0000000000d8','name-farm@example.com','{"name":"Original","role":"farm","consent_version":"v1"}'),
('00000000-0000-0000-0000-0000000000d9','name-other@example.com','{"name":"Other","role":"farm","consent_version":"v1"}');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000d8"}',true);
insert into public.farms(profile_id,farm_name) values ('00000000-0000-0000-0000-0000000000d8','Name farm');
select is((select contact_person from public.farms),'Original','new farm inherits account name');
update public.farms set contact_person='  Maya Balaji  ';
select is((select name from public.profiles),'Maya Balaji','contact edit updates account');
select is((select contact_person from public.farms),'Maya Balaji','contact name trimmed');
update public.profiles set name='Maya Updated';
select is((select contact_person from public.farms),'Maya Updated','account edit updates contact');
update public.farms set contact_person=null;
select is((select contact_person from public.farms),'Maya Updated','legacy empty contact retains account name');
select is((select count(*)::integer from public.profiles),1,'other profiles remain private');
reset role;
select * from finish();
rollback;
