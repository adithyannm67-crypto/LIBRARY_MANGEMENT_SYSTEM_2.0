-- ============================================================
-- 020: Remove leftover permissive policies that exist only on the
-- live DB (added via dashboard, not present in migration files).
--
-- Found via audit after applying 018:
--   * members."Allow authenticated read access"  SELECT USING(true)
--     -> any authenticated user could read ALL member PII.
--   * borrow_records."Members can view their own borrow records"
--     SELECT USING(true) -> misleading name, actually public to all
--     authenticated users.
--   * authors."AUTHERS ACCESS" FOR ALL USING(true) WITH CHECK(true)
--     TO anon, authenticated -> anonymous users had full catalog
--     write access.
--   * reviews / user_achievements / achievements / booksOld leftovers.
--
-- Catalog tables keep their intentional "catalog_read" (public read)
-- policies; everything else permissive is dropped. Safe to re-run.
-- ============================================================

-- 1. members: only own-row read + guarded update remain.
DROP POLICY IF EXISTS "Allow authenticated read access" ON public.members;

-- 2. borrow_records: drop the misnamed public-read policy.
DROP POLICY IF EXISTS "Members can view their own borrow records" ON public.borrow_records;

-- 3. authors: drop the anon-writable catch-all.
DROP POLICY IF EXISTS "AUTHERS ACCESS" ON public.authors;

-- 4. reviews: drop the leftover public-read policies (reviews_read
--    from 018 remains, reviews_own_write / reviews_admin_write cover
--    authenticated writes).
DROP POLICY IF EXISTS "Allow authenticated read access" ON public.reviews;
DROP POLICY IF EXISTS "Review_Accesss_policy" ON public.reviews;

-- 5. user_achievements: drop the legacy public-read policy
--    (user_achievements_read_own / write_own from 018 remain).
DROP POLICY IF EXISTS "user achievemnet policy" ON public.user_achievements;

-- 6. achievements: drop legacy public-read policy
--    (achievements_read from 018 remains).
DROP POLICY IF EXISTS "Acheivement authenticated policy" ON public.achievements;

-- 7. book_auther_mapping: migration 013 added MAPPING_WRITE
--    (USING(true) WITH CHECK(true) to anon). 018's drop loop only
--    removed it if qual='true' AND with_check IS NULL — a FOR ALL
--    policy has with_check='true', so it survived. Drop it now; the
--    mapping table is written via admin RPCs, so admin-only applies
--    through those. Also catch books / book_auther_mapping variants.
DROP POLICY IF EXISTS "MAPPING_WRITE" ON public.book_auther_mapping;
DROP POLICY IF EXISTS "BOOKS_WRITE" ON public.books;

-- 8. booksOld is a legacy table; RLS policies can stay as-is, but its
--    catch-all authenticated read is dropped for consistency.
DROP POLICY IF EXISTS "Allow authenticated read access" ON public."booksOld";
