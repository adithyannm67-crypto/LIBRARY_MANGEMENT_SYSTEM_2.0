-- Add get_all_books function for retrieving all books with category and publisher details
-- This function provides a convenient way to fetch all books including joined category and publisher names
-- Idempotent: safe to run multiple times (uses CREATE OR REPLACE FUNCTION)

CREATE OR REPLACE FUNCTION get_all_books()
RETURNS TABLE(
    book_id TEXT,
    title TEXT,
    isbn TEXT,
    category_id TEXT,
    category_name TEXT,
    subcategory TEXT,
    publisher_id TEXT,
    publisher_name TEXT,
    published_year INTEGER,
    pages INTEGER,
    language TEXT,
    rating NUMERIC(3,1),
    review_count INTEGER,
    total_copies INTEGER,
    available_copies INTEGER,
    tags TEXT,
    is_new BOOLEAN,
    is_bestseller BOOLEAN,
    description TEXT,
    created_at TIMESTAMPTZ
) LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        b.book_id,
        b.title,
        b.isbn,
        b.category_id,
        c.name AS category_name,
        b.subcategory,
        b.publisher_id,
        p.name AS publisher_name,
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
        b.created_at
    FROM books b
    LEFT JOIN categories c ON b.category_id = c.category_id
    LEFT JOIN publishers p ON b.publisher_id = p.publisher_id;
END;
$$;