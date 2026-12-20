-- Pivot: the app is now an AI haircut checker for self-cutters and barbers.
alter table public.profiles alter column credits set default 2;   -- 2 free checks
update public.profiles set credits = greatest(credits, 2);

alter table public.sessions add column if not exists audience text not null default 'self' check (audience in ('self', 'barber'));
alter table public.sessions add column if not exists client_name text;
alter table public.sessions add column if not exists client_consent boolean not null default false;
alter table public.sessions add column if not exists neckline text not null default 'box_up' check (neckline in ('box_up', 'taper', 'rounded'));
alter table public.sessions add column if not exists method text not null default 'live' check (method in ('live', 'upload'));
alter table public.sessions add column if not exists score integer;

alter table public.sessions drop constraint if exists sessions_status_check;
alter table public.sessions add constraint sessions_status_check check (status in ('scanning', 'mapped', 'checking', 'done'));

alter table public.scans drop constraint if exists scans_kind_check;
alter table public.scans add constraint scans_kind_check check (kind in ('before', 'check', 'live', 'upload', 'followup'));

alter table public.ai_results drop constraint if exists ai_results_kind_check;
alter table public.ai_results add constraint ai_results_kind_check check (kind in ('analysis', 'check', 'preview', 'guide'));
