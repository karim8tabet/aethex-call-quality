-- Row-level security tests (pgTAP). Run: npx supabase@2 test db --linked (needs Docker).
-- Without Docker: change finish() to finish(true) in a copy and run it with
-- npx supabase@2 db query --linked -f <copy>; it errors if any test fails.
-- Everything runs inside one transaction that is rolled back, so the fake users
-- and orgs below never stay in the database.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- Two orgs. Alice owns org A, Victor is a viewer in org A, Bob owns org B.
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'alice@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'victor@test.local'),
  ('33333333-3333-4333-8333-333333333333', 'bob@test.local');
insert into public.organizations (id, name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Org A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Org B');
insert into public.memberships (org_id, user_id, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'owner'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'viewer'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '33333333-3333-4333-8333-333333333333', 'owner');
insert into public.agents (id, org_id, name) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Agent A'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Agent B');
insert into public.agent_versions (id, org_id, agent_id, version_number, kind) values
  ('aaaaaaaa-0000-4000-8000-0000000000aa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-0000-4000-8000-00000000000a', 1, 'observed'),
  ('bbbbbbbb-0000-4000-8000-0000000000bb', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bbbbbbbb-0000-4000-8000-00000000000b', 1, 'observed');
insert into public.calls (id, org_id, agent_version_id) values
  ('aaaaaaaa-0000-4000-8000-000000000c11', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-0000-4000-8000-0000000000aa');

-- Act as a signed-in user: Supabase puts the JWT's claims in request.jwt.claims on every
-- request, and auth.uid() reads "sub" from there.
set local role authenticated;

-- Bob (org B) sees nothing from org A.
select set_config('request.jwt.claims', '{"sub": "33333333-3333-4333-8333-333333333333", "role": "authenticated"}', true);
select is((select count(*) from public.calls)::int, 0, 'other org''s user sees no calls');
select is((select count(*) from public.agents)::int, 1, 'other org''s user sees only their own agent');
select throws_ok(
  $$ insert into public.calls (org_id, agent_version_id)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-0000-4000-8000-0000000000aa') $$,
  '42501', null, 'other org''s user cannot insert a call into org A');

-- Victor (viewer in org A) can read but not write.
select set_config('request.jwt.claims', '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}', true);
select is((select count(*) from public.calls)::int, 1, 'viewer sees their org''s call');
select throws_ok(
  $$ insert into public.calls (org_id, agent_version_id)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-0000-4000-8000-0000000000aa') $$,
  '42501', null, 'viewer cannot insert a call');

-- Alice (owner in org A) can write in her org, but not attach org B's agent version.
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);
select lives_ok(
  $$ insert into public.calls (org_id, agent_version_id)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-0000-4000-8000-0000000000aa') $$,
  'owner can insert a call');
select throws_ok(
  $$ insert into public.calls (org_id, agent_version_id)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-0000-4000-8000-0000000000bb') $$,
  '23503', null, 'owner cannot attach another org''s agent version');
select throws_ok(
  $$ insert into public.call_metrics (call_id, org_id, interruptions_total, interruptions_handled,
       language_switches_total, language_switches_followed)
     values ('aaaaaaaa-0000-4000-8000-000000000c11', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 0, 0, 0, 0) $$,
  '42501', null, 'users cannot write analysis results (only the analyzer can)');

-- Signed-out visitors see nothing.
set local role anon;
-- Stricter than "sees 0 rows": anon has no table grants at all (see 20261130010000_table_grants.sql).
select throws_ok(
  $$ select count(*) from public.calls $$,
  '42501', null, 'anonymous visitor cannot read calls at all'
);

select * from finish();
rollback;
