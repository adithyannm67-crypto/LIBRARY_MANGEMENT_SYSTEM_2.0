-- ============================================================
-- 019: Recreate books_with_authors with security_invoker = true.
--
-- Views bypass RLS by default (they run with the owner's rights).
-- The admin books page queries this view, so it must be created with
-- security_invoker or it would leak every book row regardless of the
-- policies installed in 018.
--
-- The view definition below is the exact definition found on the live
-- project (verified via pg_get_viewdef), unchanged. Only the
-- security_invoker option is added.
--
-- Requires Postgres 15+. Idempotent: safe to re-run.
-- ============================================================

DROP VIEW IF EXISTS public.books_with_authors;

CREATE VIEW public.books_with_authors
WITH (security_invoker = true)
AS
 SELECT b.book_id,
    b.title,
    b.isbn,
    b.category,
    b.subcategory,
    b.published_year,
    b.pages,
    b.language,
    b.rating,
    b.review_count,
    b.total_copies,
    b.available_copies,
    b.tags,
    b.is_new,
    b.is_bestseller,
    b.description,
    b.publisher_id,
    COALESCE(string_agg(a.name::text, ', '::text ORDER BY (a.name::text)), ''::text) AS author,
    COALESCE(jsonb_agg(jsonb_build_object('author_id', a.author_id, 'name', a.name) ORDER BY a.name) FILTER (WHERE a.author_id IS NOT NULL), '[]'::jsonb) AS authors,
    ( SELECT p.name
           FROM publishers p
          WHERE p.publisher_id = b.publisher_id) AS publisher
   FROM books b
     LEFT JOIN book_auther_mapping bam ON bam.book_id = b.book_id
     LEFT JOIN authors a ON a.author_id::text = bam.author_id
  GROUP BY b.book_id;

-- Restore standard API access to the view (DROP VIEW removes its grants).
GRANT SELECT ON public.books_with_authors TO anon, authenticated;

-- Sanity check: the view must expose the security_invoker option.
DO $$
DECLARE
  opts text[];
BEGIN
  SELECT reloptions INTO opts
  FROM pg_class
  WHERE oid = 'public.books_with_authors'::regclass;

  IF opts IS NULL OR NOT ('security_invoker=true' = ANY (opts)) THEN
    RAISE EXCEPTION 'books_with_authors is missing security_invoker=true (options: %)', coalesce(array_to_string(opts, ', '), 'none');
  END IF;
END $$;
