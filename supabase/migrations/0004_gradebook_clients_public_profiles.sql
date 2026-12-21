-- Public barber profile fields
alter table public.profiles add column if not exists handle text unique check (handle ~ '^[a-z0-9_]{3,30}$');
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists is_public boolean not null default false;
grant update (full_name, dominant_hand, tool_mount, handle, display_name, city, bio, is_public) on public.profiles to authenticated;

-- Clients (a barber's people)
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists clients_owner_idx on public.clients (owner_id, name);
alter table public.clients enable row level security;
drop policy if exists "own clients" on public.clients;
create policy "own clients" on public.clients for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Grade book fields on each haircut
alter table public.sessions add column if not exists client_id uuid references public.clients (id) on delete set null;
alter table public.sessions add column if not exists saved boolean not null default false;
alter table public.sessions add column if not exists is_public boolean not null default false;
alter table public.sessions add column if not exists public_consent boolean not null default false;
alter table public.sessions add column if not exists cover_path text;
alter table public.sessions add column if not exists saved_at timestamptz;
create index if not exists sessions_public_idx on public.sessions (user_id) where is_public;
