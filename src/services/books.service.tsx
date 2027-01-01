
import { createClient } from '@/lib/server';

import type { Book} from '@/types/database';


async function getBookById(id: string) {
      const supabase = await createClient();
    const { data, error } = await supabase
        .rpc("get_book_by_id", {
          p_book_id: id,
        });
      const book = data[0] as Book
      if (!book || error) {
        throw new Error("Book not found");
      }

      return book;
}


async function getRelatedBooks(category: string, excludeId: string) {
const supabase = await createClient();  const { data: relatedUntyped } = await supabase
    .from('books')
    .select('*')
    .eq('category', category)
    .neq('id', excludeId)
    .limit(3)

    return relatedUntyped as Book[];
}

export { getBookById, getRelatedBooks };