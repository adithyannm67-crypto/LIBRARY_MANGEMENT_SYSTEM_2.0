-- ============================================================
-- 023: Restore SELECT access on the legacy "booksOld" table.
--
-- Why: admin/borrows and admin/member-details/[memberId] both embed
-- borrow_records -> booksOld through borrow_records_book_id_fkey to
-- render a book's title and author next to each loan.
--
-- 018 installed catalog_read on books/authors/categories/publishers
-- but NOT on booksOld, and 020 then dropped booksOld's last read
-- policy ("Allow authenticated read access"). That left the table
-- with RLS enabled and no SELECT policy at all.
--
-- The failure was silent rather than loud: the FK still exists, so
-- PostgREST resolved the embed fine and returned HTTP 200 -- but RLS
-- filtered out every joined row, so booksOld came back null and the
-- UI rendered loans with blank title/author.
--
-- Scoped to `authenticated`, not `anon`: booksOld is legacy and only
-- admin surfaces join to it, so there is no reason to widen public
-- read. If the catalog is ever meant to be public again, `books` is
-- the live table for that.
--
-- Idempotent: safe to re-run.
-- ============================================================

-- 1. Make sure RLS is actually on, so the policy below is enforced.
ALTER TABLE public."booksOld" ENABLE ROW LEVEL SECURITY;

-- 2. Grant the table privilege. RLS filters rows, it does not grant
--    table access, so a legacy table can be missing this outright.
GRANT SELECT ON public."booksOld" TO authenticated;

-- 3. The read policy.
DROP POLICY IF EXISTS "booksOld_read_authenticated" ON public."booksOld";

CREATE POLICY "booksOld_read_authenticated" ON public."booksOld"
  FOR SELECT TO authenticated
  USING (true);

-- 4. Sanity check: RLS on, and exactly one SELECT policy in place.
DO $$
DECLARE
  rls_on BOOLEAN;
  pol_count INT;
BEGIN
  SELECT relrowsecurity INTO rls_on
  FROM pg_class
  WHERE oid = 'public."booksOld"'::regclass;

  IF NOT COALESCE(rls_on, false) THEN
    RAISE EXCEPTION 'RLS is not enabled on public."booksOld"';
  END IF;

  SELECT count(*) INTO pol_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'booksOld'
    AND policyname = 'booksOld_read_authenticated'
    AND cmd = 'SELECT';

  IF pol_count <> 1 THEN
    RAISE EXCEPTION
      'expected 1 SELECT policy on public."booksOld", found %', pol_count;
  END IF;
END $$;
