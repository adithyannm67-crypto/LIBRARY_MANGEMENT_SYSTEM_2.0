"use client";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import styles from "@/styles/admin-shared.module.css";
import Button from "@/components/ui/Button";
import MemberEditModal from "@/components/features/admin-member-edit-modal";
import MemberDeleteModal from "@/components/features/admin-member-delete-modal";

import { useRouter } from "next/navigation";
import type { Member } from "@/types/database";
import { hashHue } from "@/lib/utils";

const STATUS_CLS: Record<string, string> = {
  active: "badgeActive",
  suspended: "badgeDanger",
  expired: "badgeNeutral",
};
const APPROVAL_CLS: Record<string, string> = {
  approved: "badgeActive",
  rejected: "badgeDanger",
  waiting: "badgeWarning",
};
const TIER_CLS: Record<string, string> = {
  Standard: "badgeNeutral",
  Premium: "badgeAccent",
  Staff: "badgeWarning",
};

export default function MemberRow({ m }: { m: Member }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // The row is clickable, so every action inside it has to stop the click
  // from also navigating to member-details.
  const openModal = (
    setter: (v: boolean) => void,
  ) => (e: React.MouseEvent) => {
    e.stopPropagation();
    setter(true);
  };

  return (
    <tr
      key={m.member_id}
      className={styles.clickable}
      
    >
      <td>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              // hashHue over member_id, so a member keeps the same avatar
              // colour here and on their details page. The previous
              // `charCodeAt(1) * 37` collided: m1, m10 and m100 all hashed to
              // the same hue because they share their second character.
              background: `hsl(${hashHue(m.member_id)}deg 55% 60%)`,
              color: "#fff",
              fontWeight: 700,
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {m.name[0]}
          </div>
          <div>
            <div style={{ fontWeight: 600 }}>{m.name}</div>
            <div
              style={{
                fontSize: 11,
                color: "var(--muted-foreground)",
              }}
            >
              {m.email}
            </div>
          </div>
        </div>
      </td>
      <td>
        <span
          className={`${styles.badge} ${styles[TIER_CLS[m.tier] ?? "badgeNeutral"]}`}
        >
          {m.tier}
        </span>
      </td>
      <td style={{ fontWeight: 600 }}>{m.borrowCount}</td>
      <td>{m.activeLoans}</td>
      <td>
        {m.overdueCount > 0 ? (
          <span style={{ color: "var(--destructive)", fontWeight: 600 }}>
            {m.overdueCount}
          </span>
        ) : (
          "0"
        )}
      </td>
      <td>
        {m.fines > 0 ? (
          <span style={{ color: "var(--destructive)", fontWeight: 700 }}>
            ${m.fines.toFixed(2)}
          </span>
        ) : (
          <span style={{ color: "var(--muted-foreground)" }}>—</span>
        )}
      </td>
      <td>
        <span
          className={`${styles.badge} ${styles[APPROVAL_CLS[m.approval_status] ?? "badgeNeutral"]}`}
        >
          {m.approval_status}
        </span>
      </td>
      <td>
        <span
          className={`${styles.badge} ${styles[STATUS_CLS[m.status] ?? "badgeNeutral"]}`}
        >
          {m.status}
        </span>
      </td>
      <td>
        <div className={styles.rowActions}>
          <Button
            variant="ghost"
            size="xs"
            leadingIcon={<Pencil size={12} />}
            onClick={openModal(setEditing)}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="xs"
            iconOnly
            leadingIcon={<Trash2 size={13} />}
            aria-label={`Remove ${m.name}`}
            onClick={openModal(setDeleting)}
          />
          <Button
            variant="ghost"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/admin/member-details/${m.member_id}`);
            }}
          >
            View
          </Button>
        </div>
        {editing && (
          <MemberEditModal
            member={m}
            onClose={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              router.refresh();
            }}
          />
        )}
        {deleting && (
          <MemberDeleteModal
            member={m}
            onClose={() => setDeleting(false)}
            onDeleted={() => {
              setDeleting(false);
              router.refresh();
            }}
          />
        )}
      </td>
    </tr>
  );
}
