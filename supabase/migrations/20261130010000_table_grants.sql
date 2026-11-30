-- Table privileges. New Supabase projects no longer grant select/insert/update/delete on
-- new tables automatically, so without this nobody (not even the website) can read them.
-- Grants decide WHICH TABLES a role may touch; the RLS policies in the first migration
-- still decide WHICH ROWS. The grants mirror the policies exactly.

-- Signed-in users: read everything (RLS limits it to their own org).
grant select on all tables in schema public to authenticated;

-- Signed-in users: write only the tables that have admin write policies.
-- Result tables (segments, events, metrics) and memberships stay read-only for users.
grant insert, update, delete on
  public.agents, public.agent_versions, public.test_scripts, public.calls, public.fix_proposals
  to authenticated;

-- The local analyzer worker and admin script (service-role key) write results and memberships.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;

-- Anonymous visitors get nothing: they can't even query the tables.
