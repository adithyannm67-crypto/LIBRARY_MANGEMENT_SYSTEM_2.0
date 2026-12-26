"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import styles from "@/styles/admin-shared.module.css";
import { createClient } from "@/lib/client";
import type { Member } from "@/types/database";

interface MemberDeleteModalProps {
  member: Member;
  onClose: () => void;
  onDeleted: () => void;
}

/**
 * Soft delete: flips `status` to 'expired' instead of removing the row.
 *
 * A hard DELETE is not an option here. `borrow_records_member_id_fkey`
 * (migration 010) has no ON DELETE clause, so it defaults to NO ACTION and
 * Postgres rejects the delete with 23503 for any member who has ever
 * borrowed. Even once that is fixed, a hard delete would cascade away the
 * loan history and the denormalized counters on the member row.
 *
 * This runs as an ordinary UPDATE, which the RLS policy `members_update_own`
 * (migration 021) already restricts to admins.
 */
export default function MemberDeleteModal({
  member,
  onClose,
  onDeleted,
}: MemberDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const alreadyExpired = member.status === "expired";

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("members")
        .update({ status: "expired" })
        .eq("member_id", member.member_id);

      if (updateError) throw updateError;
      onDeleted();
    } catch (err) {
      // PostgrestError stays in the console; the modal only shows copy an
      // admin can act on.
      console.error("Failed to remove member:", err);
      setError(
        "Failed to remove this member. Check that you are signed in as an admin, then try again.",
      );
      setDeleting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={alreadyExpired ? "Member Already Removed" : "Remove Member"}
      subtitle={member.email}
      size="sm"
      footer={
        <div className={styles.formActions}>
          <Button variant="outline" size="sm" onClick={onClose}>
            {alreadyExpired ? "Close" : "Cancel"}
          </Button>
          {!alreadyExpired && (
            <Button
              variant="destructive"
              size="sm"
              loading={deleting}
              leadingIcon={<Trash2 size={13} />}
              onClick={handleDelete}
            >
              Remove
            </Button>
          )}
        </div>
      }
    >
      {error && (
        <div role="alert" className={styles.formErrorBanner}>
          {error}
        </div>
      )}

      {alreadyExpired ? (
        <p className={styles.confirmText}>
          <strong>{member.name}</strong> has already been removed and is
          showing as expired.
        </p>
      ) : (
        <>
          <p className={styles.confirmText}>
            Remove <strong>{member.name}</strong> from the library?
          </p>
          <p className={styles.confirmNote}>
            This sets their status to <strong>expired</strong>. Their loan
            history, fines and reading stats are kept, and you can restore
            them at any time by setting the status back to active.
          </p>
        </>
      )}
    </Modal>
  );
}
