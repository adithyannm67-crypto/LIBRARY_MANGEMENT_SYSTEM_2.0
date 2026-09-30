import { AlertTriangle } from "lucide-react";

import { createClient } from "@/lib/server";
import AdminMemberDetailsClient from "@/components/features/admin-member-details-client";
import type { Member } from "@/types/database";
import styles from "@/styles/admin-shared.module.css";

interface Props {
  params: Promise<{ memberId: string }>;
}

export default async function AdminMemberDetailsPage({ params }: Props) {
  const { memberId } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("member_id", memberId)
    .maybeSingle<Member>();

  // Thrown, not logged: error.tsx sits alongside this page and turns the
  // throw into the "Couldn't load this member" fallback with a retry.
  // Distinct from `!member` below, which is a genuine "no such row".
  // The PostgrestError is logged here and NOT rethrown: its `details` and
  // `hint` fields name tables, columns and constraints, and anything thrown
  // from a Server Component is serialized into the client payload.
  if (error) {
    console.error("[admin/member-details] members query failed", error);
    throw new Error("Failed to load member");
  }

  const member = data;
  if (!member)
    return (
      <div className={styles.page}>
        <div className={styles.errorState}>
          <AlertTriangle size={28} />
          Member not found
        </div>
      </div>
    );

  // Embed name must match the FK's target table. borrow_records_book_id_fkey
  // references "booksOld", so `books!` is a PGRST200 schema-cache error.
  const { data: loanData, error: loanError } = await supabase
    .from("borrow_records")
    .select(
      `
      *,
      booksOld!borrow_records_book_id_fkey(title, author)
    `,
    )
    .eq("member_id", memberId)
    .order("borrowed_at", { ascending: false })
    .returns<{
      borrowrecord_id: string;
      borrowed_at: string;
      due_at: string;
      returned_at: string | null;
      borrowrecord_status: string;
      book_id: string;
      booksOld: { title: string; author: string } | null;
    }[]>();

  if (loanError) {
    console.error("[admin/member-details] loans query failed", loanError);
    throw new Error("Failed to load member loans");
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

  return <AdminMemberDetailsClient member={member} loans={loans} />;
}
