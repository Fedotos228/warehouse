-- Who can see and change what. Runs in a transaction that is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@access.test', '{"full_name": "Ann Admin"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@access.test', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@access.test', '{}');
insert into public.user_roles values
  ('00000000-0000-0000-0000-00000000000a', 'admin'),
  ('00000000-0000-0000-0000-00000000000b', 'viewer');
insert into public.units (unit_number, fleetrock_id) values ('ACCESS-1', 'access-test-1');

select is((select full_name from public.users where email = 'a@access.test'), 'Ann Admin', 'a login gets a profile');

create function pg_temp.act_as(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role anon;
select throws_ok('select * from public.units', '42501', null, 'signed-out visitors cannot read units');
select throws_ok('select * from public.users', '42501', null, 'signed-out visitors cannot read users');

set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select is_empty('select * from public.units', 'an account with no role sees no units');

select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select isnt_empty($$select * from public.units where unit_number = 'ACCESS-1'$$, 'a viewer sees units');
select results_eq('select email from public.users', array['b@access.test'], 'a viewer sees only their own profile');
select is_empty('select * from public.audit_log', 'a viewer sees no audit log');
select throws_ok($$update public.units set unit_number = 'X'$$, '42501', null, 'units are read-only');
select throws_ok(
  $$insert into public.user_roles values ('00000000-0000-0000-0000-00000000000b', 'admin')$$,
  '42501', null, 'a viewer cannot make themselves admin');
select throws_ok(
  $$select public.set_user_roles('00000000-0000-0000-0000-00000000000c', '{admin}')$$,
  '42501', null, 'a viewer cannot set roles');

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select lives_ok(
  $$select public.set_user_roles('00000000-0000-0000-0000-00000000000b', '{parts,warehouse}')$$,
  'an admin sets roles');
select results_eq(
  $$select role::text from public.user_roles where user_id = '00000000-0000-0000-0000-00000000000b' order by role$$,
  array['parts', 'warehouse'], 'the new roles replace the old ones');
select is(
  (select count(*) from public.audit_log
   where record_id = '00000000-0000-0000-0000-00000000000b' and actor_id = '00000000-0000-0000-0000-00000000000a'),
  3::bigint, 'the audit log records each role change and who made it');
select throws_ok(
  $$select public.set_user_roles('00000000-0000-0000-0000-00000000000a', '{}')$$,
  '42501', null, 'an admin cannot drop their own roles');
update public.users set is_active = false where id = '00000000-0000-0000-0000-00000000000a';
select ok((select is_active from public.users where id = '00000000-0000-0000-0000-00000000000a'), 'an admin cannot switch themselves off');
select throws_ok('delete from public.audit_log', '42501', null, 'the audit log cannot be edited');
update public.users set is_active = false where id = '00000000-0000-0000-0000-00000000000b';

select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select is_empty('select * from public.units', 'a switched-off account sees nothing at once');
select is_empty('select * from public.latest_meter_readings', 'the readings view follows the same rules');

select * from finish();
rollback;
