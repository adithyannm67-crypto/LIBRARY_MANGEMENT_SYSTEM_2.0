'use client';

import { useEffect } from 'react';
import { AlertTriangle, ChevronLeft, RefreshCw } from 'lucide-react';

import Button from '@/components/ui/Button';
import styles from '@/styles/admin-shared.module.css';

export default function AdminMemberDetailsError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error('[admin/member-details]', error);
  }, [error]);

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
        <AlertTriangle size={28} color="var(--destructive)" />
        <div>
          <h2 className={styles.pageTitle}>Couldn&apos;t load this member</h2>
          <p className={styles.pageSub}>
            The member record failed to load. This is usually temporary.
          </p>
        </div>
        {error.digest && (
          <p className={styles.mutedXs}>Reference: {error.digest}</p>
        )}
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<RefreshCw size={13} />}
          onClick={() => unstable_retry()}
        >
          Try again
        </Button>
      </div>
    </div>
  );
}
