



import { createClient } from '@/lib/server';

import type { Review } from '@/types/database';

async function getReviewsByBookId(bookId: string) {
  const supabase = await createClient();
  const { data: reviewsUntyped } = await supabase
    .from('reviews')
    .select('*')
    .eq('book_id', bookId)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(10);

  return reviewsUntyped as Review[];
}

export { getReviewsByBookId };