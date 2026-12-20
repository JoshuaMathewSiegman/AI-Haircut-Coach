-- AI Haircut Coach: database schema
-- Paste this whole file into Supabase → SQL Editor → New query → Run.

-- 1. PROFILES: one row per user, created automatically at first sign-in.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  dominant_hand text default 'right' check (dominant_hand in ('right', 'left')),
  tool_mount text default 'back' check (tool_mount in ('back', 'palm', 'none')),
  credits integer not null default 1,           -- AI sessions left (1 free to start)
  created_at timestamptz not null default now()
);

-- 2. SESSIONS: one haircut from start to finish.
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  target_style text not null,                   -- key from src/lib/cutmaps.ts
  notes text,
  status text not null default 'scanning'
    check (status in ('scanning', 'mapped', 'checking', 'done')),
  created_at timestamptz not null default now()
);

-- 3. SCANS: each 360 video recorded on the phone (frames saved in Storage).
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('before', 'check')),
  frame_paths text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 4. AI RESULTS: the cut reading + cut map, each check report, preview images.
create table if not exists public.ai_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  scan_id uuid references public.scans (id) on delete set null,
  kind text not null check (kind in ('analysis', 'check', 'preview')),
  result jsonb,
  image_path text,
  created_at timestamptz not null default now()
);

-- 5. PURCHASES: Stripe test-mode payments for AI session credits.
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_session_id text not null unique,       -- unique = a payment can't be counted twice
  amount_cents integer not null,
  credits integer not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_idx on public.sessions (user_id, created_at desc);
create index if not exists scans_session_idx on public.scans (session_id);
create index if not exists ai_results_session_idx on public.ai_results (session_id, created_at);

-- Create a profile automatically when someone signs in with Google the first time.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ROW LEVEL SECURITY: every user can only see and change their own rows.
alter table public.profiles   enable row level security;
alter table public.sessions   enable row level security;
alter table public.scans      enable row level security;
alter table public.ai_results enable row level security;
alter table public.purchases  enable row level security;

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles
  for update using (auth.uid() = id);

-- Users may edit their name and tool setup, but never their credits.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, dominant_hand, tool_mount) on public.profiles to authenticated;

drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own scans" on public.scans;
create policy "own scans" on public.scans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- AI results are written only by the server (after OpenAI answers), users can read and delete.
drop policy if exists "own results read" on public.ai_results;
create policy "own results read" on public.ai_results
  for select using (auth.uid() = user_id);
drop policy if exists "own results delete" on public.ai_results;
create policy "own results delete" on public.ai_results
  for delete using (auth.uid() = user_id);

drop policy if exists "own purchases read" on public.purchases;
create policy "own purchases read" on public.purchases
  for select using (auth.uid() = user_id);

-- STORAGE: private bucket for scan frames. Files live under <user id>/...
insert into storage.buckets (id, name, public)
values ('scans', 'scans', false)
on conflict (id) do nothing;

drop policy if exists "own scan files read" on storage.objects;
create policy "own scan files read" on storage.objects
  for select using (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own scan files upload" on storage.objects;
create policy "own scan files upload" on storage.objects
  for insert with check (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own scan files delete" on storage.objects;
create policy "own scan files delete" on storage.objects
  for delete using (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
