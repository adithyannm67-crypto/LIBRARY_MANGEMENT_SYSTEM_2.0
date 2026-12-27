import { ChevronLeft, UserX } from "lucide-react";

import Button from "@/components/ui/Button";
import styles from "@/styles/admin-shared.module.css";

/**
 * Segment-level 404 for `/admin/member-details/[memberId]`.
 *
 * The root `app/not-found.tsx` is still a stub returning null, which would
 * leave a blank page. This mirrors `error.tsx` in the same segment so a bad
 * or deleted member id renders the same admin chrome -- back button, heading,
 * muted copy -- as a recoverable failure, but with a real 404 status.
 */
export default function AdminMemberNotFound() {
  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <Button
          isBackButton
          className={styles.backBtn}
          leadingIcon={<ChevronLeft size={13} />}
        >
          Members
        </Button>
      </div>

      <div className={styles.errorState}>
        <UserX size={28} />
        <div>
          <h2 className={styles.pageTitle}>Member not found</h2>
          <p className={styles.pageSub}>
            No member matches this ID. They may have been deleted, or the link
            may be wrong.
          </p>
        </div>
      </div>
    </div>
  );
}
