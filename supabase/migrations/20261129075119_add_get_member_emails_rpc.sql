/*
# Add get_member_emails RPC for admin member list

1. Purpose
- The admin panel member list needs to display each member's current email address.
- Emails live in the `auth.users` system table, which the frontend cannot read directly.
- This function lets signed-in admins fetch the id → email mapping for display only.

2. New Functions
- `get_member_emails()` — SECURITY DEFINER, returns a table of (`user_id` uuid, `email` text).
  - Caller must have `is_admin = true` in `profiles`; otherwise it returns no rows.

3. Security
- No schema or column changes to any table; emails are read from `auth.users` only.
- RLS and existing policies on all tables are unchanged.
- EXECUTE is revoked from PUBLIC and anon, granted only to authenticated.
*/

CREATE OR REPLACE FUNCTION public.get_member_emails()
RETURNS TABLE (user_id uuid, email text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id AS user_id, u.email AS email
  FROM auth.users u
  WHERE EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.is_admin = true
  );
$$;

REVOKE ALL ON FUNCTION public.get_member_emails() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_member_emails() TO authenticated;
