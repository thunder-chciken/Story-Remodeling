-- Story Remodeling database. Runs automatically on every deploy (scripts/migrate.mjs); safe to run again.
-- Row Level Security is on with no policies, so only the server (secret / service_role key)
-- can read or write. The public anon key sees nothing.

create table if not exists schedule_customers (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists schedule_items (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists schedule_push_subs (
  endpoint text primary key,
  data jsonb not null
);

create table if not exists schedule_settings (
  id int primary key default 1,
  data jsonb not null
);

-- Short-lived markers: "this alert was already sent".
create table if not exists schedule_keys (
  key text primary key,
  value int not null default 1,
  expires_at timestamptz not null
);

-- Settings the app makes for itself (push keys, timer token). Nobody has to paste these.
create table if not exists schedule_config (
  key text primary key,
  value jsonb not null
);

alter table schedule_customers enable row level security;
alter table schedule_items enable row level security;
alter table schedule_push_subs enable row level security;
alter table schedule_settings enable row level security;
alter table schedule_keys enable row level security;
alter table schedule_config enable row level security;

-- Random password the every-minute timer uses to call the app. Generated here, never typed.
insert into schedule_config (key, value)
values ('cron_token', to_jsonb(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')))
on conflict (key) do nothing;

-- Newer Supabase projects don't auto-grant new tables to the API roles.
grant select, insert, update, delete on
  public.schedule_customers, public.schedule_items, public.schedule_push_subs,
  public.schedule_settings, public.schedule_keys, public.schedule_config
to service_role;

-- Team logins and the change log (admin dashboard at /admin).
-- PINs and the admin passcode are stored only as salted scrypt hashes; login tokens only as SHA-256 hashes.
create table if not exists team_users (
  id text primary key,
  name text not null,
  pin_hash text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists team_sessions (
  id text primary key,
  user_id text not null,
  token_hash text not null unique,
  device text not null default '',
  place text not null default '',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text
);

create table if not exists team_activity (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id text,
  user_name text not null default '',
  session_id text,
  device text not null default '',
  place text not null default '',
  action text not null,
  target text not null default '',
  detail text not null default ''
);
create index if not exists team_activity_at_idx on team_activity (at desc);

alter table team_users enable row level security;
alter table team_sessions enable row level security;
alter table team_activity enable row level security;

grant select, insert, update, delete on public.team_users, public.team_sessions, public.team_activity to service_role;
grant usage, select on sequence public.team_activity_id_seq to service_role;

-- Invite-only accounts (email + password). The old PIN column is no longer used.
alter table team_users alter column pin_hash drop not null;
alter table team_users add column if not exists email text;
alter table team_users add column if not exists password_hash text;
alter table team_users add column if not exists invite_hash text;
alter table team_users add column if not exists invite_expires_at timestamptz;
alter table team_users add column if not exists invited_at timestamptz;
alter table team_users add column if not exists joined_at timestamptz;
notify pgrst, 'reload schema';

-- The admin approves each account after its link is used.
alter table team_users add column if not exists approved_at timestamptz;
-- Matt's own account was made before approvals existed (he joined 2026-12-14 20:06 UTC).
-- (invited_at check: a later new-password link must still need approval, so this never re-approves.)
update team_users set approved_at = joined_at where approved_at is null and joined_at < '2026-12-14T20:07:00Z' and invited_at < '2026-12-14T20:07:00Z';
notify pgrst, 'reload schema';

-- Latest copy of each device's app data, so the admin can open a person's app (view only).
create table if not exists team_snapshots (
  device_id text primary key,
  user_id text not null,
  user_name text not null default '',
  device text not null default '',
  updated_at timestamptz not null default now(),
  size integer not null default 0,
  data jsonb not null
);
alter table team_snapshots enable row level security;
grant select, insert, update, delete on public.team_snapshots to service_role;
notify pgrst, 'reload schema';

-- Job photos: a private storage bucket. Only the server (service role) reads and writes it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('estimate-photos', 'estimate-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
