"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Clock3, UserPlus, X } from "lucide-react";

import Button from "@/components/ui/Button";
import shared from "@/styles/admin-shared.module.css";
import styles from "./admin-pending-requests.module.css";
import { fmtDate } from "@/lib/format";
import { hashHue } from "@/lib/utils";
import type { Member } from "@/types/database";

/**
 * The "someone just signed up" queue, rendered above the members table
 * on /admin/members. Decisions go through the approval API, which is
 * admin-gated in code and again by RLS on the members table.
 */
export default function PendingRequests({ members }: { members: Member[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (members.length === 0) return null;

  async function decide(memberId: string, action: "approve" | "reject") {
    const key = `${memberId}:${action}`;
    setBusy(key);
    setError(null);

    try {
      const res = await fetch(`/api/members/${memberId}/approval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error ?? "Could not save that decision. Try again.");
        return;
      }

      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="pending-requests-title">
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.headerIcon} aria-hidden="true">
            <UserPlus size={16} />
          </span>
          <div>
            <div className={styles.titleRow}>
              <h2 id="pending-requests-title" className={styles.title}>
                Pending requests
              </h2>
              <span
                className={styles.countBadge}
                aria-label={`${members.length} pending requests`}
              >
                {members.length}
              </span>
            </div>
            <p className={styles.subtitle}>
              New sign-ups waiting for an admin decision
            </p>
          </div>
        </div>
        <span className={styles.hint}>
          <Clock3 size={12} />
          Awaiting review
        </span>
      </header>

      {error && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={14} />
          <span>{error}</span>
        </div>
      )}

      <div className={shared.tableWrap}>
        <table className={`${shared.table} ${styles.table}`}>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Signed up</th>
              <th scope="col">Requested</th>
              <th scope="col" className={styles.actionsHead}>
                Decision
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.member_id} className={styles.row}>
                <td>
                  <div className={styles.memberCell}>
                    <div
                      className={styles.avatar}
                      aria-hidden="true"
                      style={{
                        background: `hsl(${hashHue(m.member_id)}deg 55% 60%)`,
                      }}
                    >
                      {(m.name[0] ?? "?").toUpperCase()}
                    </div>
                    <div className={styles.memberInfo}>
                      <span className={styles.memberName}>{m.name}</span>
                      <span className={styles.memberEmail}>{m.email}</span>
                    </div>
                  </div>
                </td>
                <td className={styles.dateCell}>
                  {m.memberSince ? fmtDate(m.memberSince) : "—"}
                </td>
                <td>
                  <span className={`${shared.badge} ${shared.badgeNeutral}`}>
                    {m.tier} membership
                  </span>
                </td>
                <td className={styles.actionsCell}>
                  <div className={styles.actions}>
                    <Button
                      variant="success"
                      size="xs"
                      leadingIcon={<Check size={13} />}
                      loading={busy === `${m.member_id}:approve`}
                      disabled={busy !== null}
                      onClick={() => decide(m.member_id, "approve")}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="destructive"
                      size="xs"
                      leadingIcon={<X size={13} />}
                      loading={busy === `${m.member_id}:reject`}
                      disabled={busy !== null}
                      onClick={() => decide(m.member_id, "reject")}
                    >
                      Reject
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
