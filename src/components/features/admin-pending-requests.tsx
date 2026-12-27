"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";

import Button from "@/components/ui/Button";
import styles from "@/styles/admin-shared.module.css";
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
    <section className={styles.section} style={{ marginBottom: 20 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <h2 style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
          Pending requests
        </h2>
        <span
          className={`${styles.badge} ${styles.badgeWarning}`}
          style={{ fontSize: 11 }}
        >
          {members.length}
        </span>
        <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
          New sign-ups waiting for an admin decision
        </span>
      </div>

      {error && (
        <p
          style={{
            color: "var(--destructive)",
            fontSize: 12,
            marginBottom: 10,
          }}
        >
          {error}
        </p>
      )}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {["Member", "Signed up", "Requested", ""].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.member_id}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        background: `hsl(${(m.name.charCodeAt(0) || 65) * 37}deg 55% 60%)`,
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: 12,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {m.name[0]?.toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600 }}>{m.name}</div>
                      <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
                        {m.email}
                      </div>
                    </div>
                  </div>
                </td>
                <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                  {m.memberSince ?? "—"}
                </td>
                <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                  Standard membership
                </td>
                <td>
                  <div style={{ display: "flex", gap: 4 }}>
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
