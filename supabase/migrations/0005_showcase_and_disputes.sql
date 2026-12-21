alter table public.sessions add column if not exists public_cover text;      -- copy of the cover photo in the public showcase bucket
alter table public.sessions add column if not exists adjusted boolean not null default false; -- latest score came from a dispute re-grade
insert into storage.buckets (id, name, public) values ('showcase', 'showcase', true) on conflict (id) do nothing;
