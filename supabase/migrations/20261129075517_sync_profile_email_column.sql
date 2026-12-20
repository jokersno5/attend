/*
# Sync member emails into profiles table

1. Purpose
- The admin member list showed "未設定" for every member because emails live in
  `auth.users`, which the frontend cannot read directly.
- Instead of a runtime RPC, `profiles` now keeps a synced `email` column that the
  frontend can read like any other profile field.

2. Modified Tables
- `profiles`: add nullable `email` column (text). Nullable because a profile row
  may briefly exist before the sync trigger runs.

3. Data backfill
- Existing profiles get their current email from `auth.users` in the same migration.

4. Automation (triggers on auth.users)
- AFTER INSERT on `auth.users`: upsert the new user's email into `profiles`.
- AFTER UPDATE OF email on `auth.users`: keep `profiles.email` in sync, so email
  changes made through admin flows are reflected automatically.

5. Security
- No RLS changes: `profiles` already grants SELECT to authenticated/anon with
  existing policies. Email in profiles is readable under the same rules as the
  rest of the profile row.
- The legacy `get_member_emails()` RPC is dropped (no longer used).
*/

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text;

UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id AND p.email IS DISTINCT FROM u.email;

CREATE OR REPLACE FUNCTION public.sync_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)), NEW.email)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_profile_email_on_insert ON auth.users;
CREATE TRIGGER sync_profile_email_on_insert
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_email();

DROP TRIGGER IF EXISTS sync_profile_email_on_update ON auth.users;
CREATE TRIGGER sync_profile_email_on_update
AFTER UPDATE OF email ON auth.users
FOR EACH ROW
WHEN (OLD.email IS DISTINCT FROM NEW.email)
EXECUTE FUNCTION public.sync_profile_email();

DROP FUNCTION IF EXISTS public.get_member_emails();
