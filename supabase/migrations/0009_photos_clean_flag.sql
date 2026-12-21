alter table public.sessions add column if not exists photos_clean boolean;  -- null = not said, true = dusted clean, false = loose hair still on
