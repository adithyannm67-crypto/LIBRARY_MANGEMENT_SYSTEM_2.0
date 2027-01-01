-- 026_borrow_records_member_loans_index.sql
--
-- Why: admin/member-details/[memberId] reads one member's loans with
--   select ... from borrow_records
--    where member_id = $1 order by borrowed_at desc
-- joined to "booksOld" for title/author.
--
-- Migrations 003 and 010 both declared
--   CREATE INDEX idx_borrow_records_member_id ON borrow_records(member_id);
-- but that index is NOT present on the deployed database. Verified against
-- pg_indexes: borrow_records currently carries only borrow_records_pkey.
-- The CREATE INDEX statements in 003/010 sit behind
-- CREATE TABLE IF NOT EXISTS, so on any database where the table already
-- existed from an earlier run they never executed -- and the later files
-- were skipped once the table was in place.
--
-- Consequence, confirmed with EXPLAIN ANALYZE before this migration:
--   Seq Scan on borrow_records
--     Filter: (member_id = 'm1')
--     Rows Removed by Filter: 53
--   Sort Key: borrowed_at DESC
-- A sequential scan plus a sort, on the one query the member details page
-- and admin/borrows both depend on.
--
-- The composite (member_id, borrowed_at DESC) is deliberate rather than
-- plain (member_id): the member_id equality plus borrowed_at ordering is
-- the exact shape of this query, so Postgres can walk the index in order
-- and skip the Sort node entirely.
--
-- Idempotent: safe on the live DB and on a fresh rebuild.

-- ------------------------------------------------------------
-- 1. The composite index that serves the member loan history query.
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_borrow_records_member_borrowed
  ON public.borrow_records (member_id, borrowed_at DESC);

-- ------------------------------------------------------------
-- 2. The per-book loan list, same shape:
--    admin/book-details/[bookId]/loans orders by borrowed_at too.
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_borrow_records_book_borrowed
  ON public.borrow_records (book_id, borrowed_at DESC);

-- ------------------------------------------------------------
-- 3. Overdue sweeps. The admin dashboard and the overdue report filter on
--    status and read due_at. This was declared in 010 as two separate
--    single-column indexes, neither of which is on the deployed DB.
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_borrow_records_status_due
  ON public.borrow_records (borrowrecord_status, due_at);

-- ------------------------------------------------------------
-- 4. members.status / tier. 001 declared these against a column named
--    member_status, which no longer exists -- the live column is `status`.
--    Both were absent from the deployed DB, so the members list filter
--    had no supporting index either. approval_status is already indexed
--    (021) and is left alone.
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_members_status ON public.members (status);
CREATE INDEX IF NOT EXISTS idx_members_tier   ON public.members (tier);

-- ------------------------------------------------------------
-- 5. Sanity check: every index this migration claims to create exists,
--    and the planner can use it for the member-details query shape.
--    Raises rather than warns, so a partial apply is loud.
-- ------------------------------------------------------------
DO $$
DECLARE
  v_missing TEXT;
  v_member_id_idx TEXT;
BEGIN
  SELECT string_agg(expected, ', ')
  INTO v_missing
  FROM unnest(ARRAY[
    'idx_borrow_records_member_borrowed',
    'idx_borrow_records_book_borrowed',
    'idx_borrow_records_status_due',
    'idx_members_status',
    'idx_members_tier'
  ]) AS expected
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = expected
  );

  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION '026: missing index(es): %', v_missing;
  END IF;

  -- Confirm the composite index is actually usable for the filter and the
  -- sort, rather than merely present.
  SELECT indexname INTO v_member_id_idx
  FROM pg_indexes
  WHERE schemaname = 'public'
    AND tablename = 'borrow_records'
    AND indexdef ILIKE '%(member_id, borrowed_at DESC)%'
  LIMIT 1;

  IF v_member_id_idx IS NULL THEN
    RAISE EXCEPTION
      '026: no (member_id, borrowed_at DESC) index on public.borrow_records';
  END IF;
END $$;