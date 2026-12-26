"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserX, UserCheck } from "lucide-react";

import Button from "@/components/ui/Button";
import styles from "@/styles/admin-shared.module.css";
import { createClient } from "@/lib/client";
import type { MemberStatus } from "@/types/database";

interface MemberStatusButtonProps {
  memberId: string;
  status: MemberStatus;
  activeLoans: number;
}

/**
 * Suspend / Reactivate, toggling `members.status`.
 *
 * This is a client component because the member-details page is an async
 * Server Component, which cannot hold an onClick.
 *
 * The write is an ordinary UPDATE. No RPC and no extra grant: migration 021's
 * `members_update_own` policy already permits admins to update any row, and
 * `status` is one of the columns a non-admin is allowed to change on their own
 * row, so this adds no new write surface.
 *
 * Suspending is deliberately reversible and does not touch `borrow_records`:
 * any loans the member already has stay put, so a suspended member can still
 * have items checked out. Blocking that is a lending-policy decision, not a
 * status flip, so it is left alone here.
 */
export default function MemberStatusButton({
  memberId,
  status,
  activeLoans,
}: MemberStatusButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isActive = status === "active";
  const next: MemberStatus = isActive ? "suspended" : "active";

  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("members")
        .update({ status: next })
        .eq("member_id", memberId);

      if (updateError) throw updateError;

      // Re-runs the server component's query, so the status badge and the
      // button label both pick up the new value.
      router.refresh();
    } catch (err) {
      // The PostgrestError stays in the console; only copy an admin can act
      // on is rendered.
      console.error(`[admin/member-details] failed to set status to ${next}:`, err);
      setError(
        isActive
          ? "Could not suspend this member. Check that you are signed in as an admin, then try again."
          : "Could not reactivate this member. Check that you are signed in as an admin, then try again.",
      );
      setBusy(false);
    }
  };

  return (
    <div className={styles.actionGroup}>
      <Button
        variant={isActive ? "destructive" : "success"}
        size="sm"
        loading={busy}
        leadingIcon={isActive ? <UserX size={13} /> : <UserCheck size={13} />}
        onClick={apply}
      >
        {isActive ? "Suspend" : "Reactivate"}
      </Button>
      {error && (
        <span role="alert" className={styles.actionError}>
          {error}
        </span>
      )}
      {!error && !isActive && activeLoans > 0 && (
        <span className={styles.actionHint}>
          {activeLoans} active {activeLoans === 1 ? "loan" : "loans"} kept
        </span>
      )}
    </div>
  );
}
