import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Fetch a member's details along with their borrow history.
 *
 *   GET /api/members/:id
 *
 * Returns member record and their loans with book titles/authors.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { id } = await params;

  const supabase = await createClient();

  // Fetch member
  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("*")
    .eq("member_id", id)
    .maybeSingle();

  if (memberError) {
    console.error("[api/members/:id] member query failed", memberError);
    return NextResponse.json(
      { error: "Failed to load member" },
      { status: 500 },
    );
  }

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Fetch borrow records with book details
  const { data: loanData, error: loanError } = await supabase
    .from("borrow_records")
    .select(
      `
      *,
      booksOld!borrow_records_book_id_fkey(title, author)
    `,
    )
    .eq("member_id", id)
    .order("borrowed_at", { ascending: false });

  if (loanError) {
    console.error("[api/members/:id] loans query failed", loanError);
    return NextResponse.json(
      { error: "Failed to load loans" },
      { status: 500 },
    );
  }

  const loans = (loanData ?? []).map((l) => ({
    id: l.borrowrecord_id,
    bookTitle: l.booksOld?.title ?? "",
    bookAuthor: l.booksOld?.author ?? "",
    borrowedAt: l.borrowed_at,
    dueAt: l.due_at,
    returnedAt: l.returned_at ?? null,
    status: l.borrowrecord_status,
  }));

  return NextResponse.json({ member, loans });
}
