-- ============================================================
-- 022: Sign-up creates the waiting member row
--
-- The auth account (auth.users) and the profile row (members) are
-- two different things. This migration guarantees the profile row
-- exists the moment an account is created, already marked
-- 'waiting', so the admin's pending queue is always complete.
--
--   1. A trigger on auth.users inserts the members row. This runs
--      server-side, so it works whether or not email confirmation
--      is enabled and whether or not the client has a session.
--   2. ensure_member_row() is a self-healing fallback the app can
--      call for an authenticated user whose row is missing.
--   3. An INSERT RLS policy that only ever permits a user to create
--      their OWN row, as 'user', still 'waiting'.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Trigger: every new auth account gets a profile row.
--    SECURITY DEFINER so it can write to public.members while the
--    inserting role (supabase_auth_admin) is subject to RLS.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := nullif(NEW.email, '');
  v_name  text;
BEGIN
  -- Phone-only / email-less sign-ups have nothing to key on.
  IF v_email IS NULL THEN
    RETURN NEW;
  END IF;

  v_name := coalesce(
    nullif(NEW.raw_user_meta_data ->> 'full_name', ''),
    split_part(v_email, '@', 1)
  );

  INSERT INTO members (
    member_id, name, email, "avatarInitials", role,
    approval_status, status, tier, "memberSince", "lastActivity"
  )
  VALUES (
    NEW.id::text,
    v_name,
    v_email,
    upper(left(v_name, 2)),
    'user',
    'waiting',
    'active',
    'Standard',
    current_date,
    current_date
  )
  ON CONFLICT DO NOTHING;  -- a members row may already exist for this email

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_member();

-- ------------------------------------------------------------
-- 2. Fallback: create my own waiting row if it somehow went missing.
--    SECURITY INVOKER — runs under the caller's JWT and the RLS
--    INSERT policy below, so it can only ever create the caller's
--    own row as a non-admin still awaiting approval.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_member_row()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
  v_name  text;
BEGIN
  IF v_uid IS NULL OR v_email IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM members WHERE email = v_email) THEN
    RETURN;
  END IF;

  v_name := coalesce(
    nullif(auth.jwt() -> 'user_metadata' ->> 'full_name', ''),
    split_part(v_email, '@', 1)
  );

  INSERT INTO members (
    member_id, name, email, "avatarInitials", role,
    approval_status, status, tier, "memberSince", "lastActivity"
  )
  VALUES (
    v_uid::text,
    v_name,
    v_email,
    upper(left(v_name, 2)),
    'user',
    'waiting',
    'active',
    'Standard',
    current_date,
    current_date
  );
END;
$$;

-- ------------------------------------------------------------
-- 3. The only INSERT path a client has: your own row, still waiting.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "members_insert_own_waiting" ON members;

CREATE POLICY "members_insert_own_waiting" ON members
  FOR INSERT TO authenticated
  WITH CHECK (
    email = (SELECT auth.jwt() ->> 'email')
    AND member_id = (SELECT auth.uid())::text
    AND approval_status = 'waiting'
    AND role = 'user'
  );

-- ------------------------------------------------------------
-- 4. Grants. Functions default to EXECUTE for PUBLIC, so revoke
--    first and grant narrowly (same lesson as 018 §6).
-- ------------------------------------------------------------
REVOKE ALL ON FUNCTION public.ensure_member_row() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.ensure_member_row() TO authenticated;
