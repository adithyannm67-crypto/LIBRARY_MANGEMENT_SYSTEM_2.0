import { cache } from "react";
import { createClient } from "@/lib/server";
import type { Member } from "@/types/database";
import type { Loan } from "@/components/features/member-details-view";

export const getMember = cache(async (memberId: string): Promise<Member | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("member_id", memberId)
    .maybeSingle<Member>();

  if (error) {
    console.error("[memberQueries] members query failed:", error);
    throw new Error("Failed to load member");
  }

  return data ?? null;
});

export const getMemberLoans = cache(
  async (memberId: string): Promise<Loan[]> => {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("borrow_records")
      .select(
        `
        *,
        booksOld!borrow_records_book_id_fkey(title, author)
      `,
      )
      .eq("member_id", memberId)
      .order("borrowed_at", { ascending: false });

    if (error) {
      console.error("[memberQueries] loans query failed:", error);
      throw new Error("Failed to load member loans");
    }

    return (data ?? []).map((l) => ({
      id: l.borrowrecord_id,
      bookTitle: l.booksOld?.title ?? "",
      bookAuthor: l.booksOld?.author ?? "",
      borrowedAt: l.borrowed_at,
      dueAt: l.due_at,
      returnedAt: l.returned_at ?? null,
      status: l.borrowrecord_status,
    }));
  },
);
