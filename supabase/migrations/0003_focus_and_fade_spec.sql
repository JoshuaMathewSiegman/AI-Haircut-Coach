-- Choose what to judge (back only, sides only, ...) and describe the target cut precisely.
alter table public.sessions add column if not exists focus text not null default 'whole' check (focus in ('back', 'sides', 'fade_all', 'lineup', 'top', 'whole'));
alter table public.sessions add column if not exists cut_type text not null default 'taper' check (cut_type in ('taper', 'fade', 'scissor', 'other'));
alter table public.sessions add column if not exists height text check (height in ('low', 'mid', 'high'));
alter table public.sessions add column if not exists compression text check (compression in ('compressed', 'standard', 'stretched'));
alter table public.sessions add column if not exists finish text check (finish in ('skin', 'shadow', 'guard'));
alter table public.sessions alter column target_style drop not null;
alter table public.sessions drop constraint if exists sessions_neckline_check;
alter table public.sessions add constraint sessions_neckline_check check (neckline in ('box_up', 'taper', 'rounded', 'natural'));
