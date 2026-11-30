-- Call Quality schema: organizations -> members -> agents -> calls -> analysis results.
-- Every table has org_id, so row-level security is the same rule everywhere:
-- members of an org can read its rows; owners/admins can write; viewers are read-only.

-- ---------------------------------------------------------------------------
-- Organizations and members
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create type public.member_role as enum ('owner', 'admin', 'viewer');

create table public.memberships (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

-- "security definer" lets these read memberships without triggering memberships' own RLS
-- (which would recurse). search_path = '' stops anyone shadowing tables with their own.
create function public.is_member(target_org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = target_org and m.user_id = auth.uid()
  );
$$;

create function public.can_write(target_org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = target_org and m.user_id = auth.uid()
      and m.role in ('owner', 'admin')
  );
$$;

-- ---------------------------------------------------------------------------
-- Agents, versions, test scripts
-- "unique (id, org_id)" + composite foreign keys mean a child row must be in the
-- same org as its parent, so nobody can attach their call to another org's agent.
-- ---------------------------------------------------------------------------
create table public.agents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  aethex_agent_id text, -- null for the website demo agents (no API key)
  description text,
  created_at timestamptz not null default now(),
  unique (id, org_id)
);

create table public.agent_versions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  agent_id uuid not null,
  version_number int not null,
  config jsonb not null default '{}'::jsonb, -- only settings listed in the AethexAI docs
  kind text not null check (kind in ('observed', 'proposal')),
  note text,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  unique (agent_id, version_number),
  foreign key (agent_id, org_id) references public.agents (id, org_id) on delete cascade
);

create table public.test_scripts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  steps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (id, org_id)
);

-- ---------------------------------------------------------------------------
-- Calls and analysis results
-- ---------------------------------------------------------------------------
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  agent_version_id uuid not null,
  test_script_id uuid,
  source text not null default 'obs_upload' check (source in ('obs_upload', 'aethex_webhook')),
  is_demo boolean not null default false,
  recorded_at timestamptz not null default now(),
  duration_s real,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'analyzing', 'analyzed', 'failed')),
  error text,
  caller_audio_path text,
  agent_audio_path text,
  aethex_call_id text unique,
  cost_credits_est int,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (agent_version_id, org_id) references public.agent_versions (id, org_id),
  foreign key (test_script_id, org_id) references public.test_scripts (id, org_id)
);

create table public.speech_segments (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  call_id uuid not null,
  speaker text not null check (speaker in ('caller', 'agent')),
  start_s real not null,
  end_s real not null,
  text text not null default '',
  language text, -- experimental: unreliable for strongly accented speech
  foreign key (call_id, org_id) references public.calls (id, org_id) on delete cascade
);

create table public.call_events (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  call_id uuid not null,
  type text not null check (type in ('reply', 'interruption', 'language_switch')),
  at_s real not null,
  value_s real,
  ok boolean not null, -- an "issue" is an event with ok = false
  details jsonb not null default '{}'::jsonb,
  foreign key (call_id, org_id) references public.calls (id, org_id) on delete cascade
);

create table public.call_metrics (
  call_id uuid primary key,
  org_id uuid not null,
  avg_reply_delay_s real,
  p90_reply_delay_s real,
  interruptions_total int not null,
  interruptions_handled int not null,
  language_switches_total int not null,
  language_switches_followed int not null,
  foreign key (call_id, org_id) references public.calls (id, org_id) on delete cascade
);

create table public.fix_proposals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  agent_version_id uuid not null,
  call_ids uuid[] not null default '{}',
  current_config jsonb not null,
  proposed_config jsonb not null,
  rationale text not null,
  model text not null,
  status text not null default 'proposed' check (status in ('proposed', 'rejected')),
  created_at timestamptz not null default now(),
  foreign key (agent_version_id, org_id) references public.agent_versions (id, org_id)
);

-- event_id as primary key = idempotency: a retried webhook can't be stored twice.
create table public.webhook_events (
  event_id text primary key,
  org_id uuid references public.organizations (id) on delete cascade,
  event_type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create index on public.calls (org_id, recorded_at desc);
create index on public.calls (status);
create index on public.speech_segments (call_id);
create index on public.call_events (call_id);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.agents enable row level security;
alter table public.agent_versions enable row level security;
alter table public.test_scripts enable row level security;
alter table public.calls enable row level security;
alter table public.speech_segments enable row level security;
alter table public.call_events enable row level security;
alter table public.call_metrics enable row level security;
alter table public.fix_proposals enable row level security;
alter table public.webhook_events enable row level security;

-- Read: any member of the org.
create policy "members read" on public.organizations for select to authenticated using (public.is_member(id));
create policy "members read" on public.memberships for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.agents for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.agent_versions for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.test_scripts for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.calls for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.speech_segments for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.call_events for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.call_metrics for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.fix_proposals for select to authenticated using (public.is_member(org_id));
create policy "members read" on public.webhook_events for select to authenticated using (public.is_member(org_id));

-- Write: owners and admins, only for tables people edit in the dashboard.
-- Analysis results and webhook events are written by the server with the service-role key,
-- which bypasses RLS, so users get no write policy on them at all.
create policy "admins insert" on public.agents for insert to authenticated with check (public.can_write(org_id));
create policy "admins update" on public.agents for update to authenticated using (public.can_write(org_id)) with check (public.can_write(org_id));
create policy "admins insert" on public.agent_versions for insert to authenticated with check (public.can_write(org_id));
create policy "admins insert" on public.test_scripts for insert to authenticated with check (public.can_write(org_id));
create policy "admins update" on public.test_scripts for update to authenticated using (public.can_write(org_id)) with check (public.can_write(org_id));
create policy "admins insert" on public.calls for insert to authenticated with check (public.can_write(org_id));
create policy "admins delete" on public.calls for delete to authenticated using (public.can_write(org_id));
create policy "admins insert" on public.fix_proposals for insert to authenticated with check (public.can_write(org_id));
create policy "admins update" on public.fix_proposals for update to authenticated using (public.can_write(org_id)) with check (public.can_write(org_id));

-- ---------------------------------------------------------------------------
-- Storage: private "recordings" bucket, files at <org_id>/<call_id>/<caller|agent>.wav
-- The first folder of the path is the org, so the same membership check applies.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recordings', 'recordings', false, 52428800, array['audio/wav', 'audio/x-wav', 'audio/wave']);

-- Returns null (no access) instead of erroring when the folder isn't a valid uuid.
create function public.path_org(object_name text)
returns uuid
language sql immutable set search_path = ''
as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-f-]{36}$'
      then (storage.foldername(object_name))[1]::uuid
  end;
$$;

create policy "members read recordings" on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and public.is_member(public.path_org(name)));
create policy "admins upload recordings" on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and public.can_write(public.path_org(name)));
