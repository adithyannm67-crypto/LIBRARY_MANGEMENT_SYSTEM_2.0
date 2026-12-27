import styles from "@/styles/user-shared.module.css";

import Link from "next/link";
import { BookMarked, Clock, CheckCircle, AlertTriangle, ArrowRight } from "lucide-react";

import { createClient } from "@/lib/server";
import { getMemberDetails } from "@/utils/memberQueries";
import { daysUntil, fmtDateShort } from "@/mock/portalData";

import Card from "@/components/ui/Card";
import { BarChartCard } from "@/components/ui/Charts";
import BorrowCard from "@/components/features/BorrowCard";
import UserDashboardHeader from "@/components/features/user-dashboardheader";
import OverDueAlert from "@/components/features/user-dashboard-overduealert";

import type { StatCardProps } from "@/components/ui/StatCard";

type MemberRow = { member_id: string; name: string; borrowCount: number };

async function getCurrentMember(): Promise<MemberRow | null> {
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

function monthKey(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleString("en-US", { month: "short" });
}

function lastNMonthKeys(n: number) {
  const now = new Date();
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

export default async function DashboardPage() {
  const member = await getCurrentMember();

  if (!member) {
    return (
      <div className={styles.page}>
        <UserDashboardHeader />
        <Card>
          <Card.Body>
            <p style={{ color: "var(--muted-foreground)", fontSize: 13 }}>
              Could not load your member profile.
            </p>
          </Card.Body>
        </Card>
      </div>
    );
  }

  const { activeLoans, history, historyTotal } = await getMemberDetails(member.member_id);

  const sortedActive = [...activeLoans].sort((a, b) => daysUntil(a.dueAt) - daysUntil(b.dueAt));
  const overdueLoans = sortedActive.filter((l) => l.status === "overdue" || daysUntil(l.dueAt) < 0);
  const currentLoans = sortedActive.slice(0, 5);
  const returnedAllTime = member.borrowCount ?? historyTotal;

  const keys = lastNMonthKeys(6);
  const counts = new Map<string, number>(keys.map((k) => [k, 0]));
  for (const l of [...activeLoans, ...history]) {
    if (!l.borrowedAt) continue;
    const k = monthKey(l.borrowedAt);
    if (counts.has(k)) counts.set(k, (counts.get(k) || 0) + 1);
  }
  const chartData = keys.map((k) => ({ month: monthLabel(k), count: counts.get(k) || 0 }));

  const STATS: StatCardProps[] = [
    {
      icon: <BookMarked size={18} color="var(--accent)" />,
      label: "Active borrows",
      value: activeLoans.length,
      max: 5,
    },
    {
      icon: <AlertTriangle size={18} color="var(--destructive)" />,
      label: "Overdue",
      value: overdueLoans.length,
    },
    {
      icon: <Clock size={18} color="var(--warning)" />,
      label: "Due soon",
      value: activeLoans.filter((l) => l.status !== "overdue" && daysUntil(l.dueAt) >= 0 && daysUntil(l.dueAt) <= 3).length,
    },
    {
      icon: <CheckCircle size={18} color="var(--success)" />,
      label: "Returned all time",
      value: returnedAllTime,
    },
  ];

  return (
    <div className={styles.page}>
      <UserDashboardHeader />

      {overdueLoans.length > 0 && <OverDueAlert noOfOverDue={overdueLoans.length} />}

      <div className={`${styles.fourCol} ${styles.statsRow}`}>
        {STATS.map((s) => (
          <StatsCard key={s.label} s={s} />
        ))}
      </div>

      <div className={styles.twoCol}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Card>
            <Card.Header>
              <Card.Title>Currently reading</Card.Title>
              <Link
                href="/user/my-borrows"
                style={{
                  textDecoration: "none",
                  fontSize: 12,
                  color: "var(--accent)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                View all <ArrowRight size={12} />
              </Link>
            </Card.Header>
            <Card.Body style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {currentLoans.length === 0 ? (
                <p style={{ color: "var(--muted-foreground)", fontSize: 13 }}>
                  No active borrows.{" "}
                  <Link
                    href="/user/browse"
                    style={{
                      textDecoration: "none",
                      background: "none",
                      border: "none",
                      color: "var(--accent)",
                      cursor: "pointer",
                      fontFamily: "inherit",
                      fontSize: 13,
                    }}
                  >
                    Browse the catalog
                  </Link>
                </p>
              ) : (
                currentLoans.map((l) => <BorrowCard key={l.id} loan={l} compact />)
              )}
            </Card.Body>
          </Card>

          <BarChartCard
            title="Reading activity"
            subtitle="Books borrowed per month"
            data={chartData}
            series={[{ key: "count", label: "Books", color: "var(--accent)" }]}
            xKey="month"
            height={180}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className={styles.miniCard}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>Borrow limit</div>
            <div
              style={{
                height: 6,
                borderRadius: 3,
                background: "var(--border)",
                overflow: "hidden",
                marginBottom: 6,
              }}
            >
              <div
                style={{
                  width: `${Math.min((activeLoans.length / 5) * 100, 100)}%`,
                  height: "100%",
                  background: activeLoans.length >= 5 ? "var(--destructive)" : "var(--accent)",
                  borderRadius: 3,
                }}
              />
            </div>
            <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
              {activeLoans.length} of 5 slots used
            </div>
          </div>

          <Card>
            <Card.Header>
              <Card.Title>Due soon</Card.Title>
            </Card.Header>
            <Card.Body style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sortedActive.filter((l) => l.status !== "overdue" && daysUntil(l.dueAt) >= 0).slice(0, 3).length === 0 ? (
                <p style={{ fontSize: 12, color: "var(--muted-foreground)" }}>No upcoming due dates.</p>
              ) : (
                sortedActive
                  .filter((l) => l.status !== "overdue" && daysUntil(l.dueAt) >= 0)
                  .slice(0, 3)
                  .map((l) => (
                    <div key={l.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12 }}>
                      <span style={{ color: "var(--foreground)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {l.bookTitle || "Untitled"}
                      </span>
                      <span style={{ color: daysUntil(l.dueAt) <= 3 ? "var(--warning)" : "var(--muted-foreground)", flexShrink: 0 }}>
                        {fmtDateShort(l.dueAt)}
                      </span>
                    </div>
                  ))
              )}
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  );
}

const StatsCard = ({ s }: { s: StatCardProps }) => {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon}>{s.icon}</div>
      <div className={styles.statValue}>
        {s.value}
        {s?.max ? (
          <span style={{ fontSize: 14, fontWeight: 500, color: "var(--muted-foreground)" }}> / {s.max}</span>
        ) : null}
      </div>
      <div className={styles.statLabel}>{s.label}</div>
    </div>
  );
};