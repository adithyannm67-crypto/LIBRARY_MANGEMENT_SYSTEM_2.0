-- ============================================================
-- 018: RLS lockdown — closes the wide-open policies.
--
-- Before this migration:
--   * members / borrow_records had SELECT USING (true) -> any anon
--     visitor could read all member PII and loan history.
--   * books, book_auther_mapping, publishers, categories, inventory,
--     authors had FOR ALL USING (true) WITH CHECK (true) to anon +
--     authenticated -> anyone could wipe the catalog via the REST API.
--   * categories, publishers, inventory, reservations never had RLS
--     ENABLEd at all, so their policies were inert.
--
-- After this migration:
--   * Public catalog (books, authors, categories, publishers, reviews,
--     achievements) stays readable by everyone but writable by admins only.
--   * members, borrow_records, user_achievements: users read/update their
--     own rows; admins read/update everything.
--   * reservations, inventory: admin-only.
--   * Admin RPCs (save_book, delete_book, save_author, delete_author)
--     are revoked from anon and refuse to run for non-admins.
--
-- Admin is identified by matching auth.users email -> members.email
-- where members.role = 'admin' (matches how AuthContext resolves role).
-- Idempotent: safe to run on the live DB or a fresh rebuild.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Helper: is the caller an admin?
-- SECURITY DEFINER so RLS on members can't block the lookup.
-- Locked to a safe search_path.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM members
    WHERE email = (SELECT auth.jwt() ->> 'email')
      AND role = 'admin'
  );
$$;

-- ------------------------------------------------------------
-- 2. Drop the wide-open policies created by 001/003/013/015/017.
-- Only the exact permissive policies we know about are dropped;
-- anything else is left untouched.
-- ------------------------------------------------------------
DO $$
DECLARE
  p RECORD;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        -- known wide-open policy names from earlier migrations,
        -- plus this migration's own policy names (keeps 018 re-runnable
        -- since CREATE POLICY has no IF NOT EXISTS)
        policyname IN (
          'Allow admin read access',       -- members (001)
          'Allow public read access',      -- generic SELECT USING(true)
          'BOOKS_WRITE',                   -- books (013)
          'MAPPING_WRITE',                 -- book_auther_mapping (013)
          'PUBLISHERS_WRITE',              -- publishers (013)
          'CATEGORIES_WRITE',              -- categories (013)
          'INVENTORY_WRITE',               -- inventory (015)
          'AUTHERS_WRITE',                 -- authors (017)
          -- this migration's policies (re-run support)
          'catalog_read', 'catalog_admin_write',
          'reviews_read', 'reviews_own_write', 'reviews_admin_write',
          'achievements_read',
          'user_achievements_read_own', 'user_achievements_write_own',
          'members_read_own', 'members_update_own',
          'borrow_records_read_own', 'borrow_records_admin_write',
          'inventory_admin_all', 'reservations_admin_all'
        )
        -- catch-all: any remaining fully-permissive policy on these tables
        OR (
          qual = 'true'
          AND with_check IS NULL
          AND roles::text LIKE '%anon%'
        )
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;

-- ------------------------------------------------------------
-- 3. Enable RLS everywhere it was missing.
-- ------------------------------------------------------------
ALTER TABLE categories    ENABLE ROW LEVEL SECURITY;
ALTER TABLE publishers    ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory     ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations  ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------
-- 4. Rebuild policies.
-- ------------------------------------------------------------
-- 4a. Public catalog: everyone reads, admins write.
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['books', 'authors', 'categories', 'publishers']
  LOOP
    EXECUTE format($f$
      CREATE POLICY "catalog_read" ON %I
        FOR SELECT TO anon, authenticated
        USING (true)
    $f$, t);
    EXECUTE format($f$
      CREATE POLICY "catalog_admin_write" ON %I
        FOR ALL TO authenticated
        USING (is_admin())
        WITH CHECK (is_admin())
    $f$, t);
  END LOOP;
END $$;

-- Reviews: anyone can read; signed-in members manage their own;
-- admins manage all.
CREATE POLICY "reviews_read" ON reviews
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "reviews_own_write" ON reviews
  FOR ALL TO authenticated
  USING (member_id::text IN (
    SELECT member_id FROM members WHERE email = (SELECT auth.jwt() ->> 'email')
  ))
  WITH CHECK (member_id::text IN (
    SELECT member_id FROM members WHERE email = (SELECT auth.jwt() ->> 'email')
  ));

CREATE POLICY "reviews_admin_write" ON reviews
  FOR ALL TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

-- Achievements definitions are public; per-member progress is private.
CREATE POLICY "achievements_read" ON achievements
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "user_achievements_read_own" ON user_achievements
  FOR SELECT TO authenticated
  USING (
    member_id::text IN (
      SELECT member_id FROM members WHERE email = (SELECT auth.jwt() ->> 'email')
    )
    OR is_admin()
  );

CREATE POLICY "user_achievements_write_own" ON user_achievements
  FOR ALL TO authenticated
  USING (
    member_id::text IN (
      SELECT member_id FROM members WHERE email = (SELECT auth.jwt() ->> 'email')
    )
    OR is_admin()
  )
  WITH CHECK (
    member_id::text IN (
      SELECT member_id FROM members WHERE email = (SELECT auth.jwt() ->> 'email')
    )
    OR is_admin()
  );

-- 4b. Members: private PII. You see your own row; admins see all.
CREATE POLICY "members_read_own" ON members
  FOR SELECT TO authenticated
  USING (
    email = (SELECT auth.jwt() ->> 'email')
    OR is_admin()
  );

CREATE POLICY "members_update_own" ON members
  FOR UPDATE TO authenticated
  USING (
    email = (SELECT auth.jwt() ->> 'email')
    OR is_admin()
  )
  WITH CHECK (
    -- a non-admin may not escalate their own role to admin
    email <> (SELECT auth.jwt() ->> 'email') OR role <> 'admin' OR is_admin()
  );

-- 4c. Borrow records: your own history; admins manage everything.
CREATE POLICY "borrow_records_read_own" ON borrow_records
  FOR SELECT TO authenticated
  USING (
    member_id::text IN (
      SELECT member_id FROM members WHERE email = (SELECT auth.jwt() ->> 'email')
    )
    OR is_admin()
  );

CREATE POLICY "borrow_records_admin_write" ON borrow_records
  FOR ALL TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

-- 4d. Inventory + reservations: admin-only entirely.
CREATE POLICY "inventory_admin_all" ON inventory
  FOR ALL TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY "reservations_admin_all" ON reservations
  FOR ALL TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

-- ------------------------------------------------------------
-- 5. Harden the admin RPCs.
--    Order matters: revoke only existing functions -> create guarded
--    versions -> grant to authenticated. The live DB may lack some
--    overloads (e.g. 016's multi-author save_book was never applied
--    there), so revokes are conditional on the function existing.
-- ------------------------------------------------------------
DO $$
DECLARE
  fn RECORD;
BEGIN
  -- Revoke anon/public from every save_book / delete_book /
  -- save_author / delete_author overload that exists.
  FOR fn IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('save_book', 'delete_book', 'save_author', 'delete_author')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM anon, public',
                   'public', fn.proname, pg_get_function_identity_arguments(fn.oid));
  END LOOP;
END $$;

-- Guard every admin RPC: refuse to run for non-admins.
CREATE OR REPLACE FUNCTION delete_book(p_book_id TEXT)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_title TEXT;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Not authorized: admin role required' USING ERRCODE = '42501';
  END IF;

  SELECT title INTO v_title FROM books WHERE book_id = p_book_id;
  IF v_title IS NULL THEN
    RETURN false;
  END IF;

  DELETE FROM inventory WHERE book_title = v_title;
  DELETE FROM book_auther_mapping WHERE book_id = p_book_id;
  DELETE FROM books WHERE book_id = p_book_id;

  UPDATE authors a
  SET book_count = (SELECT COUNT(*) FROM book_auther_mapping ba WHERE ba.author_id = a.author_id)
  WHERE true;

  UPDATE categories c
  SET book_count = (SELECT COUNT(*) FROM books b WHERE b.category_id = c.category_id)
  WHERE true;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION delete_book(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION delete_author(p_author_id TEXT)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Not authorized: admin role required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM authors WHERE author_id = p_author_id) THEN
    RETURN false;
  END IF;

  DELETE FROM book_auther_mapping WHERE author_id = p_author_id;
  DELETE FROM authors WHERE author_id = p_author_id;

  UPDATE authors a
  SET book_count = (SELECT COUNT(*) FROM book_auther_mapping ba WHERE ba.author_id = a.author_id)
  WHERE true;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION delete_author(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION save_author(
  p_author_id TEXT,
  p_name TEXT,
  p_nationality TEXT,
  p_bio TEXT,
  p_rating NUMERIC
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_name TEXT := btrim(p_name);
  v_id TEXT := btrim(p_author_id);
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Not authorized: admin role required' USING ERRCODE = '42501';
  END IF;

  IF v_name = '' THEN
    RAISE EXCEPTION 'Author name is required';
  END IF;

  IF v_id <> '' AND EXISTS (SELECT 1 FROM authors WHERE author_id = v_id) THEN
    UPDATE authors SET
      name = v_name,
      nationality = coalesce(btrim(p_nationality), ''),
      bio = coalesce(btrim(p_bio), ''),
      rating = coalesce(p_rating, 0)
    WHERE author_id = v_id;
    RETURN v_id;
  END IF;

  SELECT author_id INTO v_id
  FROM authors
  WHERE lower(name) = lower(v_name)
  LIMIT 1;

  IF v_id IS NOT NULL THEN
    UPDATE authors SET
      nationality = coalesce(btrim(p_nationality), ''),
      bio = coalesce(btrim(p_bio), ''),
      rating = coalesce(p_rating, 0)
    WHERE author_id = v_id;
    RETURN v_id;
  END IF;

  v_id := 'au' || (
    SELECT COALESCE(MAX(NULLIF(regexp_replace(author_id, '\D', '', 'g'), '')::bigint), 0) + 1
    FROM authors
    WHERE author_id ~ '^au[0-9]+$'
  );

  INSERT INTO authors (author_id, name, nationality, book_count, borrow_count, rating, bio)
  VALUES (v_id, v_name, coalesce(btrim(p_nationality), ''), 0, 0, coalesce(p_rating, 0), coalesce(btrim(p_bio), ''));

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION save_author(TEXT, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;

-- save_book (multi-author overload, migration 016). The live DB is
-- missing it, so CREATE it here instead of replacing.
-- Guarded save_book body (shared by both overloads below).

CREATE OR REPLACE FUNCTION save_book(
  p_book_id TEXT,
  p_title TEXT,
  p_author_names TEXT[],
  p_isbn TEXT,
  p_category TEXT,
  p_subcategory TEXT,
  p_publisher TEXT,
  p_published_year INTEGER,
  p_pages INTEGER,
  p_language TEXT,
  p_rating NUMERIC,
  p_total_copies INTEGER,
  p_available_copies INTEGER,
  p_tags TEXT,
  p_is_new BOOLEAN,
  p_is_bestseller BOOLEAN,
  p_description TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_author_id TEXT;
  v_author_name TEXT;
  v_publisher_id TEXT;
  v_category_id TEXT;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Not authorized: admin role required' USING ERRCODE = '42501';
  END IF;

  -- 1. Resolve publisher by name; create if missing
  SELECT publisher_id INTO v_publisher_id
  FROM publishers
  WHERE lower(name) = lower(btrim(p_publisher))
  LIMIT 1;

  IF v_publisher_id IS NULL THEN
    v_publisher_id := 'pub' || (
      SELECT COALESCE(MAX(NULLIF(regexp_replace(publisher_id, '\D', '', 'g'), '')::bigint), 0) + 1
      FROM publishers
      WHERE publisher_id ~ '^pub[0-9]+$'
    );
    INSERT INTO publishers (publisher_id, name)
    VALUES (v_publisher_id, btrim(p_publisher));
  END IF;

  -- 2. Resolve category by name; create if missing
  SELECT category_id INTO v_category_id
  FROM categories
  WHERE lower(name) = lower(btrim(p_category))
  LIMIT 1;

  IF v_category_id IS NULL THEN
    v_category_id := 'c' || (
      SELECT COALESCE(MAX(NULLIF(regexp_replace(category_id, '\D', '', 'g'), '')::bigint), 0) + 1
      FROM categories
      WHERE category_id ~ '^c[0-9]+$'
    );
    INSERT INTO categories (category_id, name, book_count)
    VALUES (v_category_id, btrim(p_category), 0);
  END IF;

  -- 3. Upsert the book
  INSERT INTO books (
    book_id, title, isbn, category, subcategory, category_id, publisher_id,
    published_year, pages, language, rating, review_count,
    total_copies, available_copies, tags, is_new, is_bestseller, description
  ) VALUES (
    p_book_id, btrim(p_title), p_isbn, p_category, p_subcategory, v_category_id, v_publisher_id,
    p_published_year, p_pages, p_language, p_rating, 0,
    p_total_copies, p_available_copies, p_tags, p_is_new, p_is_bestseller, p_description
  )
  ON CONFLICT (book_id) DO UPDATE SET
    title = EXCLUDED.title,
    isbn = EXCLUDED.isbn,
    category = EXCLUDED.category,
    subcategory = EXCLUDED.subcategory,
    category_id = EXCLUDED.category_id,
    publisher_id = EXCLUDED.publisher_id,
    published_year = EXCLUDED.published_year,
    pages = EXCLUDED.pages,
    language = EXCLUDED.language,
    rating = EXCLUDED.rating,
    total_copies = EXCLUDED.total_copies,
    available_copies = EXCLUDED.available_copies,
    tags = EXCLUDED.tags,
    is_new = EXCLUDED.is_new,
    is_bestseller = EXCLUDED.is_bestseller,
    description = EXCLUDED.description;

  -- 4. Rebuild the mapping for every author name
  IF p_author_names IS NULL OR cardinality(p_author_names) = 0 THEN
    RAISE EXCEPTION 'At least one author is required';
  END IF;

  DELETE FROM book_auther_mapping WHERE book_id = p_book_id;

  FOREACH v_author_name IN ARRAY p_author_names LOOP
    v_author_name := btrim(v_author_name);
    CONTINUE WHEN v_author_name = '';

    SELECT author_id INTO v_author_id
    FROM authors
    WHERE lower(name) = lower(v_author_name)
    LIMIT 1;

    IF v_author_id IS NULL THEN
      v_author_id := 'au' || (
        SELECT COALESCE(MAX(NULLIF(regexp_replace(author_id, '\D', '', 'g'), '')::bigint), 0) + 1
        FROM authors
        WHERE author_id ~ '^au[0-9]+$'
      );
      INSERT INTO authors (author_id, name, book_count, borrow_count)
      VALUES (v_author_id, v_author_name, 0, 0);
    END IF;

    INSERT INTO book_auther_mapping (book_id, author_id)
    VALUES (p_book_id, v_author_id);
  END LOOP;

  -- 5. Sync authors.book_count
  UPDATE authors a
  SET book_count = (SELECT COUNT(*) FROM book_auther_mapping ba WHERE ba.author_id = a.author_id)
  WHERE true;

  -- 6. Sync categories.book_count
  UPDATE categories c
  SET book_count = (SELECT COUNT(*) FROM books b WHERE b.category_id = c.category_id)
  WHERE true;

  RETURN v_author_id;
END;
$$;

-- Guard save_book (legacy single-author overload, migrations 013/014),
-- if it still exists on the DB.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'save_book'
      AND pg_get_function_arguments(p.oid) LIKE '%p_author_name text%'
  ) THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION save_book(
        p_book_id TEXT,
        p_title TEXT,
        p_author_name TEXT,
        p_isbn TEXT,
        p_category TEXT,
        p_subcategory TEXT,
        p_publisher TEXT,
        p_published_year INTEGER,
        p_pages INTEGER,
        p_language TEXT,
        p_rating NUMERIC,
        p_total_copies INTEGER,
        p_available_copies INTEGER,
        p_tags TEXT,
        p_is_new BOOLEAN,
        p_is_bestseller BOOLEAN,
        p_description TEXT
      )
      RETURNS TEXT
      LANGUAGE plpgsql
      SECURITY INVOKER
      SET search_path = public
      AS $body$
      DECLARE
        v_author_id TEXT;
      BEGIN
        IF NOT is_admin() THEN
          RAISE EXCEPTION 'Not authorized: admin role required' USING ERRCODE = '42501';
        END IF;

        v_author_id := save_book(
          p_book_id, p_title, ARRAY[p_author_name], p_isbn, p_category,
          p_subcategory, p_publisher, p_published_year, p_pages, p_language,
          p_rating, p_total_copies, p_available_copies, p_tags, p_is_new,
          p_is_bestseller, p_description
        );
        RETURN v_author_id;
      END;
      $body$;
    $fn$;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 6. Lock down the is_admin helper itself: read-only to API roles.
-- ------------------------------------------------------------
REVOKE ALL ON FUNCTION is_admin() FROM anon, public;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;

-- ------------------------------------------------------------
-- 7. Final grants pass — must run AFTER every CREATE OR REPLACE
-- FUNCTION above, because CREATE FUNCTION resets the ACL to the
-- default (EXECUTE to PUBLIC). Revoking anon/public and granting
-- authenticated here is what actually sticks.
-- ------------------------------------------------------------
DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('save_book', 'delete_book', 'save_author', 'delete_author')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM anon, public',
                   'public', fn.proname, pg_get_function_identity_arguments(fn.oid));
    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated',
                   'public', fn.proname, pg_get_function_identity_arguments(fn.oid));
  END LOOP;
END $$;
