import { cache } from "react";
import { createClient } from "@/lib/server";
import type { Loan, MemberRow } from "@/types/database";

export type { Loan } from "@/types/database";

/** Columns the details page actually renders. */
const MEMBER_COLUMNS =
  "member_id, name, email, phone, avatarInitials, role, status, approval_status, tier, memberSince, institution, bio, borrowCount, activeLoans, overdueCount, fines, lastActivity";

/**
 * Columns the details page renders, plus the book join.
 *
 * Previously `select('*')`, which also shipped renew_count, max_renews,
 * fine and notes for every loan. None of those are displayed here.
 */
const LOAN_COLUMNS =
  "borrowrecord_id, borrowed_at, due_at, returned_at, borrowrecord_status, " +
  "booksOld!borrow_records_book_id_fkey(title, author)";

type LoanRow = {
  borrowrecord_id: string;
  borrowed_at: string;
  due_at: string;
  returned_at: string | null;
  borrowrecord_status: Loan["status"];
  booksOld: { title: string; author: string } | null;
};

/**
 * Narrow columns break the PostgREST type inference, which cannot resolve a
 * column list held in a `const`. This keeps the row shape explicit.
 */
const toLoanRows = (rows: unknown): LoanRow[] => (rows ?? []) as LoanRow[];

const toLoan = (l: LoanRow): Loan => ({
  id: l.borrowrecord_id,
  bookTitle: l.booksOld?.title ?? "",
  bookAuthor: l.booksOld?.author ?? "",
  borrowedAt: l.borrowed_at,
  dueAt: l.due_at,
  returnedAt: l.returned_at ?? null,
  status: l.borrowrecord_status,
});

/**
 * How many returned loans the details page renders.
 *
 * Without a cap a long-standing member ships their entire return history
 * every visit. The count shown in the section heading stays exact via
 * `count: 'exact'` on the same query, so the limit only trims the rows.
 */
export const HISTORY_LIMIT = 25;

/**
 * Member + loans for the admin details page.
 *
 * Three independent queries, all in flight before any is awaited, so the
 * latency is one round trip rather than three.
 *
 * Active and returned loans are fetched separately rather than split in JS
 * after the fact. A single query ordered by borrowed_at DESC cannot be
 * capped safely: a member with a long return history can have a current loan
 * that sorts below older returned ones, so a limit would drop live loans
 * while keeping stale history. Two filtered queries make the cap apply to
 * exactly the rows it is meant to trim.
 *
 * `cache()` is kept so a second caller in the same request reuses the result.
 */
export const getMemberDetails = cache(
  async (
    memberId: string,
  ): Promise<{
    member: MemberRow | null;
    activeLoans: Loan[];
    history: Loan[];
    historyTotal: number;
  }> => {
    const supabase = await createClient();

    const memberQuery = supabase
      .from("members")
      .select(MEMBER_COLUMNS)
      .eq("member_id", memberId)
      .maybeSingle<MemberRow>();

    const activeQuery = supabase
      .from("borrow_records")
      .select(LOAN_COLUMNS)
      .eq("member_id", memberId)
      .neq("borrowrecord_status", "returned")
      .order("borrowed_at", { ascending: false });

    const historyQuery = supabase
      .from("borrow_records")
      .select(LOAN_COLUMNS, { count: "exact" })
      .eq("member_id", memberId)
      .eq("borrowrecord_status", "returned")
      .order("borrowed_at", { ascending: false })
      .limit(HISTORY_LIMIT);

    const [memberResult, activeResult, historyResult] = await Promise.all([
      memberQuery,
      activeQuery,
      historyQuery,
    ]);

    if (memberResult.error) {
      console.error("[memberQueries] members query failed:", memberResult.error);
      throw new Error("Failed to load member");
    }

    if (activeResult.error) {
      console.error(
        "[memberQueries] active loans query failed:",
        activeResult.error,
      );
      throw new Error("Failed to load member loans");
    }

    if (historyResult.error) {
      console.error(
        "[memberQueries] history query failed:",
        historyResult.error,
      );
      throw new Error("Failed to load member loans");
    }

    return {
      member: memberResult.data ?? null,
      activeLoans: toLoanRows(activeResult.data).map(toLoan),
      history: toLoanRows(historyResult.data).map(toLoan),
      // `count` is the total matching the filter, not the number of rows the
      // limit returned, so the heading count stays correct when trimmed.
      historyTotal: historyResult.count ?? historyResult.data?.length ?? 0,
    };
  },
);



export async function getCurrentMember(): Promise<MemberRow | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email?.trim();
  if (!email) return null;

  const { data } = await supabase
    .from("members")
    .select("member_id, name, borrowCount")
    .ilike("email", email)
    .limit(1)
    .maybeSingle();
  return (data as MemberRow | null) ?? null;
}