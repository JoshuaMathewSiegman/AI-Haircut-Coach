-- Security hardening (audit, Dec 22):
-- 1) Users may only create a session with descriptive fields and change a few of them.
--    Score, saved/public status and photos are set by the server only, so nobody can
--    give themselves a 100 or publish without consent by calling the database directly.
revoke insert, update on public.sessions from authenticated, anon;
grant insert (user_id, audience, method, focus, cut_type, height, compression, finish, neckline,
  lineup_style, beard, target_style, client_id, client_name, client_consent, notes, status, step,
  question, photos_clean) on public.sessions to authenticated;
grant update (notes, photos_clean) on public.sessions to authenticated;

-- 2) Scans are created by the app, never edited.
revoke update on public.scans from authenticated, anon;

-- 3) The sign-up trigger function should only run as a trigger, not be callable over the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
