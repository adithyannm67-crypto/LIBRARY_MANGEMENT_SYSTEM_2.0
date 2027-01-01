import { AlertTriangle } from "lucide-react";

import styles from "@/styles/admin-shared.module.css";

import MemberRow from "@/components/features/admin-member-row";
import PendingRequests from "@/components/features/admin-pending-requests";
import Filterbar from "@/components/features/admin-filterBar";
import { createClient } from '@/lib/server';
import type { Member } from '@/types/database';

interface Props {
  searchParams: Promise<{
    q?: string;
    tier?: string;
    filter?: string;
    approval?: string;
  }>;
}

export default async function Page({ searchParams }: Props) {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .returns<Member[]>();

  // Thrown, not logged: error.tsx sits alongside this page and turns the
  // throw into the "Couldn't load members" fallback with a retry.
  // The PostgrestError is logged here and NOT rethrown: its `details` and
  // `hint` fields name tables, columns and constraints, and anything thrown
  // from a Server Component is serialized into the client payload.
  if (error) {
    console.error("[admin/members] members query failed", error);
    throw new Error("Failed to load members");
  }

  const MEMBERS: Member[] = data ?? [];

  // Sign-ups that no admin has ruled on yet are not members yet — they
  // get their own panel instead of sitting in the members table.
  const PENDING = MEMBERS.filter((m) => m.approval_status === "waiting");
  const MEMBERS_SETTLED = MEMBERS.filter(
    (m) => m.approval_status !== "waiting",
  );
  
  const params = await searchParams;
  const { q, tier, filter, approval } = params;
  const query = q ?? "";
  const status = filter ?? "All";
  const approvalFilter = approval ?? "All";
  const tierFilter = tier ?? "All";

  const filtered = MEMBERS_SETTLED.filter((m) => {
    const q = query.toLowerCase();
    if (
      q &&
      !m.name.toLowerCase().includes(q) &&
      !m.email.toLowerCase().includes(q)
    )
      return false;
    if (status !== "All" && m.status !== status) return false;
    if (approvalFilter !== "All" && m.approval_status !== approvalFilter)
      return false;
    if (tierFilter !== "All" && m.tier !== tierFilter) return false;
    return true;
  });

  const totalFines = MEMBERS_SETTLED.reduce((s, m) => s + m.fines, 0);

  const QUICK_STATS = [
    {
      l: "Active",
      v: MEMBERS_SETTLED.filter((m) => m.status === "active").length,
      tone: "statValueSuccess",
    },
    {
      l: "Suspended",
      v: MEMBERS_SETTLED.filter((m) => m.status === "suspended").length,
      tone: "statValueDanger",
    },
    {
      l: "Rejected",
      v: MEMBERS_SETTLED.filter((m) => m.approval_status === "rejected").length,
      tone: "statValueDanger",
    },
    {
      l: "Premium",
      v: MEMBERS_SETTLED.filter((m) => m.tier === "Premium").length,
      tone: "statValueAccent",
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Members</h1>
          <p className={styles.pageSub}>
            {MEMBERS_SETTLED.length} registered · ${totalFines.toFixed(2)}
            outstanding fines
            {PENDING.length > 0 && ` · ${PENDING.length} awaiting approval`}
          </p>
        </div>
      </div>

      {/* Quick stats */}
      <div className={styles.statGrid}>
        {QUICK_STATS.map((s) => (
          <div key={s.l} className={styles.statCard}>
            <div className={styles.statTop}>
              <span className={styles.statLabel}>{s.l}</span>
            </div>
            <span className={`${styles.statValue} ${styles[s.tone]}`}>
              {s.v}
            </span>
          </div>
        ))}
      </div>

      <PendingRequests members={PENDING} />

      <Filterbar />

      <div className={styles.section}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {[
                  "Member",
                  "Tier",
                  "Borrows",
                  "Active",
                  "Overdue",
                  "Fines",
                  "Approval",
                  "Status",
                  "",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <MemberRow key={m.member_id} m={m} />
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className={styles.emptyState}>
              No members match.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminMembersLoading() {
  return (
    <div className={styles.page}>
      <div className={styles.skeleton} />
    </div>
  );
}
export function AdminMembersError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.page}>
      <div className={styles.errorState}>
        <AlertTriangle size={28} color="var(--destructive)" />
        <button className={styles.retryBtn} onClick={onRetry}>
          Retry
        </button>
      </div>
    </div>
  );
}
