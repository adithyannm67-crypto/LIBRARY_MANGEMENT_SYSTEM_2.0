import { AlertTriangle } from "lucide-react";

import { getMember, getMemberLoans } from "@/utils/memberQueries";
import AdminMemberDetailsUrlHandler from "@/components/features/member-details-url-handler";
import type { Member } from "@/types/database";
import styles from "@/styles/admin-shared.module.css";

interface Props {
  params: Promise<{ memberId: string }>;
}

export default async function AdminMemberDetailsPage({ params }: Props) {
  const { memberId } = await params;

  const member = await getMember(memberId);

  if (!member)
    return (
      <div className={styles.page}>
        <div className={styles.errorState}>
          <AlertTriangle size={28} />
          Member not found
        </div>
      </div>
    );

  const loans = await getMemberLoans(memberId);

  return <AdminMemberDetailsUrlHandler member={member} loans={loans} />;
}
