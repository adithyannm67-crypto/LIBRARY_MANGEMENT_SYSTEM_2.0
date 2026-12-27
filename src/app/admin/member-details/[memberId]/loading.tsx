import Skeleton, {
  SkeletonRow,
  SkeletonStack,
} from "@/components/ui/Skeleton";
import styles from "@/styles/admin-shared.module.css";

/**
 * Mirrors the member details layout: header toolbar, profile card with the
 * avatar and three stat tiles, the two account/active-loans columns, then the
 * history table. The previous stub returned null, so a member change showed a
 * blank screen until the queries resolved.
 */
export default function AdminMemberDetailsLoading() {
  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <Skeleton variant="button" width={90} height={30} />
        <div className={styles.pageActions}>
          <Skeleton variant="input" width={96} height={32} />
          <Skeleton variant="input" width={104} height={32} />
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionBody}>
          <div className="flex gap-5">
            <Skeleton
              variant="circle"
              width={80}
              height={80}
              style={{ flexShrink: 0 }}
            />
            <div className="flex-1">
              <Skeleton variant="heading" width={220} height={20} />
              <div className="mt-2">
                <Skeleton variant="text" width={260} height={12} />
              </div>
              <div className="mt-1">
                <Skeleton variant="text" width={200} height={12} />
              </div>
            </div>
            <div className={styles.miniStatGrid}>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className={styles.miniStatTile}>
                  <Skeleton variant="heading" width={28} height={20} />
                  <div className="mt-1">
                    <Skeleton variant="text" width={44} height={10} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.twoCol}>
        <div className={styles.section}>
          <div className={styles.sectionHead}>
            <Skeleton variant="heading" width={120} height={16} />
          </div>
          <div className={styles.sectionBody}>
            <SkeletonStack>
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonRow key={i}>
                  <Skeleton variant="text" width={90} height={12} />
                  <Skeleton variant="text" width={140} height={12} />
                </SkeletonRow>
              ))}
            </SkeletonStack>
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionHead}>
            <Skeleton variant="heading" width={130} height={16} />
          </div>
          <div className={styles.sectionBody}>
            <SkeletonStack>
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonRow key={i}>
                  <Skeleton variant="text" width={160} height={12} />
                  <Skeleton variant="text" width={80} height={12} />
                </SkeletonRow>
              ))}
            </SkeletonStack>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHead}>
          <Skeleton variant="heading" width={150} height={16} />
        </div>
        <div className={styles.sectionBody}>
          <SkeletonStack>
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonRow key={i}>
                <Skeleton variant="text" width={180} height={12} />
                <Skeleton variant="text" width={120} height={12} />
                <Skeleton variant="text" width={90} height={12} />
                <Skeleton variant="text" width={90} height={12} />
              </SkeletonRow>
            ))}
          </SkeletonStack>
        </div>
      </div>
    </div>
  );
}
