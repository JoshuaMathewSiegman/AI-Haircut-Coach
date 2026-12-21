-- Wider, optional cut description: values come from src/lib/spec.ts, so drop the narrow checks.
alter table public.sessions drop constraint if exists sessions_cut_type_check;
alter table public.sessions alter column cut_type drop not null;
alter table public.sessions alter column cut_type drop default;
alter table public.sessions drop constraint if exists sessions_finish_check;
alter table public.sessions drop constraint if exists sessions_neckline_check;
alter table public.sessions alter column neckline drop not null;
alter table public.sessions alter column neckline drop default;
alter table public.sessions drop constraint if exists sessions_height_check;
alter table public.sessions drop constraint if exists sessions_compression_check;
alter table public.sessions drop constraint if exists sessions_focus_check;
alter table public.sessions add constraint sessions_focus_check check (focus in ('back', 'sides', 'fade_all', 'lineup', 'top', 'beard', 'whole', 'custom'));
alter table public.sessions add column if not exists lineup_style text;
alter table public.sessions add column if not exists beard text;
