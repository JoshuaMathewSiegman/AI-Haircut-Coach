alter table public.profiles alter column credits set default 5;
update public.profiles set credits = credits + 3;   -- existing users get the 3 extra free checks too
alter table public.profiles add column if not exists unlimited_until timestamptz;     -- Unlimited plan paid through
alter table public.profiles add column if not exists stripe_subscription_id text;
alter table public.profiles add column if not exists unlimited_cancelling boolean not null default false;
