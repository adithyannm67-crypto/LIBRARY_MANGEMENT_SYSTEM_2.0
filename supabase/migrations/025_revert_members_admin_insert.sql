-- 025_revert_members_admin_insert.sql
--
-- Reverts 024_members_admin_insert.sql. That migration granted admins a
-- client-side INSERT path into `members` for the "Add Member" modal, which
-- has since been pulled. Leaving it applied would keep a write grant and
-- policy on `members` that no UI reaches -- dormant, but reachable by any
-- admin session via the REST API.
--
-- 023 (booksOld_read_authenticated) is deliberately NOT touched: it is what
-- makes book title/author render in member loan data and is unrelated.
--
-- Nothing about self-signup changes. 022's `members_insert_own_waiting`
-- stays exactly as it is, so a new user can still create their own 'waiting'
-- row through `ensure_member_row()`.
--
-- Resulting policy set on `members`:
--   SELECT  members_read_own        (018) -- own row only
--   UPDATE  members_update_own      (021) -- own row, or any row if admin
--   INSERT  (none for authenticated) -- only SECURITY DEFINER
--                                        ensure_member_row() can insert,
--                                        and only a 'waiting' own row.

-- ------------------------------------------------------------
-- 1. Drop the admin INSERT policy.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "members_admin_insert" ON public.members;

-- ------------------------------------------------------------
-- 2. Revoke the table privilege 024 added. RLS and GRANT are
--    independent: the policy above is gone, and so is the
--    privilege that would let an INSERT reach RLS at all.
--
--    Guarded: only revoke if no other INSERT policy remains, so
--    this can never silently break a future legitimate writer.
-- ------------------------------------------------------------
DO $$
DECLARE
  v_other_insert BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'members'
      AND cmd = 'INSERT'
      AND policyname <> 'members_admin_insert'
  ) INTO v_other_insert;

  IF NOT v_other_insert THEN
    EXECUTE 'REVOKE INSERT ON public.members FROM authenticated';
  ELSE
    RAISE WARNING
      '025: another INSERT policy remains on members -- keeping the INSERT grant';
  END IF;
END $$;

-- ------------------------------------------------------------
-- 3. Sanity check: expect 0 client INSERT policies on `members`.
-- ------------------------------------------------------------
DO $$
DECLARE
  v_insert_count INT;
BEGIN
  SELECT count(*) INTO v_insert_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'members'
    AND cmd = 'INSERT';

  IF v_insert_count > 0 THEN
    RAISE WARNING
      '025: % INSERT policy/policies still on members', v_insert_count;
  END IF;
END $$;
