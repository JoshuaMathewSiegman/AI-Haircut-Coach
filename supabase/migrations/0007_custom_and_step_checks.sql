alter table public.sessions drop constraint if exists sessions_focus_check;
alter table public.sessions add constraint sessions_focus_check check (focus in ('back', 'sides', 'fade_all', 'lineup', 'top', 'whole', 'custom'));
alter table public.sessions add column if not exists step text;      -- work-in-progress step being checked
alter table public.sessions add column if not exists question text;  -- the user's own question for the AI
