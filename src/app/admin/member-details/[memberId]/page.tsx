import { ChevronLeft, BookOpen, AlertCircle } from "lucide-react";

import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { getMemberDetails } from "@/utils/memberQueries";

import PageActions from "@/components/features/admin-memberdetails-pageactions";
import { fmtDate, timeAgo } from "@/lib/format";
import { hashHue } from "@/lib/utils";
import Button from "@/components/ui/Button";
import MemberEditModal from "@/components/features/admin-member-edit-modal";
import styles from "@/styles/admin-shared.module.css";

const STATUS_CLS: Record<string, string> = {
  active: "badgeActive",
  suspended: "badgeDanger",
  expired: "badgeNeutral",
};
const TIER_CLS: Record<string, string> = {
  Standard: "badgeNeutral",
  Premium: "badgeAccent",
  Staff: "badgeWarning",
};
const LOAN_STATUS_CLS: Record<string, string> = {
  active: "badgeNeutral",
  overdue: "badgeDanger",
  returned: "badgeNeutral",
};


interface Props {
  params: Promise<{ memberId: string }>;
  searchParams: Promise<{ editing?: string }>;
}

/**
 * Title from the member's name rather than the raw id.
 *
 * `getMemberDetails` is wrapped in React `cache`, so this reuses the same
 * result the page render awaits -- the metadata pass does not add a query.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { memberId } = await params;
  const { member } = await getMemberDetails(memberId);

  if (!member) return { title: "Member not found" };

  return {
    title: `${member.name} · ${member.email}`,
    description: `Member profile and borrow history for ${member.name}.`,
    // Admin-only surface: keep member PII out of search results.
    robots: { index: false, follow: false },
  };
}

export default async function AdminMemberDetailsPage({ params, searchParams }: Props) {
  const { memberId } = await params;

  const search = await searchParams;
  const { editing } = search;

  // One helper: member, active loans and capped history, all resolved
  // concurrently against a single Supabase client.
  const { member, activeLoans, history, historyTotal } =
    await getMemberDetails(memberId);

  // A deleted member or a bad id should produce a real 404, which also emits
  // the noindex tag. This used to render a 200 with an inline "Member not
  // found" block, which crawlers and caches treat as a valid page.
  if (!member) notFound();

  const stats = [
    { l: "Borrows", v: member.borrowCount, danger: false },
    { l: "Active", v: member.activeLoans, danger: false },
    { l: "Overdue", v: member.overdueCount, danger: true },
  ];

  const accountDetails = [
    ["Role", member.role],
    ["Tier", member.tier],
    ["Institution", member.institution ?? "—"],
    ["Member Since", fmtDate(member.memberSince)],
    ["Last Active", timeAgo(member.lastActivity)],
    [
      "Outstanding Fines",
      member.fines > 0 ? `$${member.fines.toFixed(2)}` : "None",
    ],
  ];

  return <>
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <Button
          isBackButton
          className={styles.backBtn}
          leadingIcon={<ChevronLeft size={13} />}
        >
          Members
        </Button>
        <PageActions
          memberId={member.member_id}
          status={member.status}
          activeLoans={member.activeLoans}
          params={search}
        />
      </div>

      <div className={styles.section}>
        <div className={styles.sectionBody}>
          <div className={styles.profileRow}>
            <div
              className={`${styles.avatar} ${styles.avatarLg}`}
              // Same hashHue(member_id) the members list row uses, so a member
              // keeps one avatar colour across both pages. The previous
              // `charCodeAt(1) * 37` also ran past 360 and collided: m1, m10
              // and m100 all resolved to the same hue.
              style={{
                background: `hsl(${hashHue(member.member_id)}deg 55% 60%)`,
              }}
            >
              {member.avatarInitials || member.name[0] || "?"}
            </div>

            <div className={styles.profileMain}>
              <div className={styles.nameRow}>
                <h2 className={styles.nameText}>{member.name}</h2>
                <span
                  className={`${styles.badge} ${styles[STATUS_CLS[member.status] ?? "badgeNeutral"]}`}
                >
                  {member.status}
                </span>
                <span
                  className={`${styles.badge} ${styles[TIER_CLS[member.tier] ?? "badgeNeutral"]}`}
                >
                  {member.tier}
                </span>
              </div>
              <div className={styles.mutedMd}>
                {member.email}
                {member.phone && ` · ${member.phone}`}
              </div>
              <div className={styles.mutedSm}>
                Member since {fmtDate(member.memberSince)} · Last active{" "}
                {timeAgo(member.lastActivity)}
              </div>
            </div>

            <div className={styles.miniStatGrid}>
              {stats.map((s) => (
                <div key={s.l} className={styles.miniStatTile}>
                  <div
                    className={`${styles.miniStatNumber} ${s.danger && s.v > 0 ? styles.miniStatNumberDanger : ""
                      }`}
                  >
                    {s.v}
                  </div>
                  <div className={styles.mutedXs}>{s.l}</div>
                </div>
              ))}
            </div>
          </div>

          {member.fines > 0 && (
            <div className={styles.finesBanner}>
              <AlertCircle size={14} />
              <span>
                <strong>${member.fines.toFixed(2)}</strong> in outstanding
                fines
              </span>
            </div>
          )}
        </div>
      </div>

      <div className={styles.twoCol}>
        <div className={styles.section}>
          <div className={styles.sectionHead}>
            <span className={styles.sectionTitle}>Account Details</span>
          </div>
          <div className={styles.sectionBody}>
            {accountDetails.map(([l, v]) => (
              <div key={l} className={styles.miniStat}>
                <span className={styles.miniStatLabel}>{l}</span>
                <span className={styles.miniStatValue}>{v}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionHead}>
            <span className={styles.sectionTitle}>
              Active Loans ({activeLoans.length})
            </span>
          </div>
          <div className={styles.sectionBody}>
            {activeLoans.length === 0 ? (
              <p className={styles.emptyStateSm}>No active loans</p>
            ) : (
              activeLoans.map((l) => (
                <div key={l.id} className={styles.histRow}>
                  <BookOpen
                    size={15}
                    color={
                      l.status === "overdue"
                        ? "var(--destructive)"
                        : "var(--accent)"
                    }
                  />
                  <div className={styles.profileMain}>
                    <div className={styles.truncateMd}>{l.bookTitle}</div>
                    <div className={styles.mutedXs}>Due {fmtDate(l.dueAt)}</div>
                  </div>
                  {l.status === "overdue" && (
                    <span
                      className={`${styles.badge} ${styles[LOAN_STATUS_CLS[l.status] ?? "badgeNeutral"]}`}
                    >
                      Overdue
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={styles.sectionTitle}>
            Borrow History ({historyTotal})
          </span>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {["Book", "Author", "Borrowed", "Returned"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map((l) => (
                <tr key={l.id}>
                  <td className={styles.cellStrong}>{l.bookTitle}</td>
                  <td className={styles.cellMuted}>{l.bookAuthor}</td>
                  <td className={styles.cellMuted}>{fmtDate(l.borrowedAt)}</td>
                  <td className={styles.cellMuted}>
                    {l.returnedAt ? fmtDate(l.returnedAt) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {historyTotal === 0 && (
            <p className={styles.emptyState}>No history yet.</p>
          )}
          {historyTotal > history.length && (
            <p className={styles.emptyState}>
              Showing the {history.length} most recent of {historyTotal}{" "}
              returned loans.
            </p>
          )}
        </div>
      </div>
    </div>

    {editing && <MemberEditModal member={member} params={search} />}
  </>;
}
