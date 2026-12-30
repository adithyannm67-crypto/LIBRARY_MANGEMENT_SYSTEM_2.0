import styles from "@/styles/user-shared.module.css";

import Link from "next/link";
import { BookMarked, Clock, CheckCircle, AlertTriangle, ArrowRight } from "lucide-react";


import { getMemberDetails } from "@/utils/memberQueries";
import { daysUntil, fmtDateShort, monthKey, monthLabel, lastNMonthKeys } from "@/lib/format";


import Card from "@/components/ui/Card";
import { BarChartCard } from "@/components/ui/Charts";
import BorrowCard from "@/components/features/BorrowCard";

import OverDueAlert from "@/components/features/user-dashboard-overduealert";

import type { StatCardProps } from "@/components/ui/StatCard";

type MemberRow = { member_id: string; name: string; borrowCount: number };


export default async function DashboardPage(member: MemberRow) {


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
      icon: <Clock size={18} color="#F59E0B" />,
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
    <>


      {overdueLoans.length > 0 && <OverDueAlert noOfOverDue={overdueLoans.length} />}

      <div className={`${styles.fourCol} ${styles.statsRow}`}>
        {STATS.map((s) => (
          <StatsCard key={s.label} s={s} />
        ))}
      </div>

      <div className={styles.twoCol}>
        <div style={{display: "flex", flexDirection: "column", gap: 10}}>
          <Card className="mb-6">
            <Card.Header>
              <Card.Title>Currently reading</Card.Title>
              <Link
                href="/user/my-borrows"
                className="underline underline-offset-4 text-accent hover-nounderline"
              >
                View all <ArrowRight size={12} />
              </Link>
            </Card.Header>
            <Card.Body style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {currentLoans.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No active borrows.{" "}
                  <Link
                    href="/user/browse"
                    className="underline underline-offset-4 text-accent hover-nounderline"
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

        <div   style={{display: "flex", flexDirection: "column", gap: 10 }}>
          <div className={styles.miniCard}>
            <div className="text-sm font-medium mb-2">Borrow limit</div>
            <div className="h-2 rounded-full border border-[var(--border)] overflow-hidden mb-2">
              <div
                className={`h-full rounded-full bg-${activeLoans.length >= 5 ? "destructive" : "accent"} transition-colors duration-200`}
                style={{ width: `${Math.min((activeLoans.length / 5) * 100, 100)}%` }}
              />
            </div>
            <div className="text-xs text-[var(--muted-foreground)]">
              {activeLoans.length} of 5 slots used
            </div>
          </div>

          <Card>
            <Card.Header>
              <Card.Title>Due soon</Card.Title>
            </Card.Header>
            <Card.Body className="flex flex-col gap-4">
              {sortedActive.filter((l) => l.status !== "overdue" && daysUntil(l.dueAt) >= 0).slice(0, 3).length === 0 ? (
                <p className="text-[var(--muted-foreground)]">No upcoming due dates.</p>
              ) : (
                sortedActive
                  .filter((l) => l.status !== "overdue" && daysUntil(l.dueAt) >= 0)
                  .slice(0, 3)
                  .map((l) => (
                    <div key={l.id} className="flex items-center justify-between">
                      <span className="font-medium truncate">
                        {l.bookTitle || "Untitled"}
                      </span>
                      <span className={`text-[${daysUntil(l.dueAt) <= 3 ? "#F59E0B" : "#A1A1AA"}]}`}>
                        {fmtDateShort(l.dueAt)}
                      </span>
                    </div>
                  ))
              )}
            </Card.Body>
          </Card>
        </div>
      </div>
    </>
  );
}

const StatsCard = ({ s }: { s: StatCardProps }) => {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon}>{s.icon}</div>
      <div className={styles.statValue}>
        {s.value}
        {s?.max ? (
          <span>/ {s.max}</span>
        ) : null}
      </div>
      <div className={styles.statLabel}>{s.label}</div>
    </div>
  );
};