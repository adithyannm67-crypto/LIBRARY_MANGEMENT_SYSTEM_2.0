"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, BookOpen, AlertCircle, Pencil } from "lucide-react";

import { fmtDate, timeAgo } from "@/mock/adminData";
import Button from "@/components/ui/Button";
import MemberStatusButton from "@/components/features/admin-member-status-button";
import MemberEditModal from "@/components/features/admin-member-edit-modal";
import type { Member } from "@/types/database";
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
  member: Member;
  loans: {
    id: string;
    bookTitle: string;
    bookAuthor: string;
    borrowedAt: string;
    dueAt: string;
    returnedAt: string | null;
    status: string;
  }[];
}

export default function AdminMemberDetailsClient({ member, loans }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  const active = loans.filter((l) => l.status !== "returned");
  const history = loans.filter((l) => l.status === "returned");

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

  return (
    <>
      <div className={styles.page}>
        <div className={styles.pageHeader}>
          <Button
            isBackButton
            className={styles.backBtn}
            leadingIcon={<ChevronLeft size={13} />}
          >
            Members
          </Button>
          <div className={styles.pageActions}>
            <MemberStatusButton
              memberId={member.member_id}
              status={member.status}
              activeLoans={member.activeLoans}
            />
            <Button
              variant="outline"
              size="sm"
              leadingIcon={<Pencil size={13} />}
              onClick={() => setEditing(true)}
            >
              Edit Details
            </Button>
            {member.fines > 0 && (
              <Button
                variant="outline"
                size="sm"
                disabled
                title="Not implemented yet"
              >
                Waive Fines
              </Button>
            )}
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionBody}>
            <div className={styles.profileRow}>
              <div
                className={`${styles.avatar} ${styles.avatarLg}`}
                style={{
                  background: `hsl(${member.member_id.charCodeAt(1) * 37}deg 55% 60%)`,
                }}
              >
                {member.name[0]}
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
                      className={`${styles.miniStatNumber} ${
                        s.danger && s.v > 0 ? styles.miniStatNumberDanger : ""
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
                Active Loans ({active.length})
              </span>
            </div>
            <div className={styles.sectionBody}>
              {active.length === 0 ? (
                <p className={styles.emptyStateSm}>No active loans</p>
              ) : (
                active.map((l) => (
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
              Borrow History ({history.length})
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
            {history.length === 0 && (
              <p className={styles.emptyState}>No history yet.</p>
            )}
          </div>
        </div>
      </div>

      {editing && (
        <MemberEditModal
          member={member}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
