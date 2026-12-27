"use client";

import { useRouter } from "next/navigation";
import styles from "@/styles/admin-shared.module.css";
import Button from "@/components/ui/Button";
import { Pencil } from "lucide-react";
import MemberStatusButton from "./admin-member-status-button";
import { searchParamsFrom } from "@/lib/utils";
import type { MemberStatus } from "@/types/database";

/**
 * Only the fields this toolbar reads are passed down, rather than the whole
 * member row. It is a client component, so every prop is serialized into the
 * RSC payload; bio, email, institution and the rest have no business crossing
 * that boundary to render two buttons.
 *
 * The "Waive Fines" button that used to live here was removed rather than
 * implemented: it was permanently `disabled` and its `fines > 0` guard meant
 * it appeared for exactly the members it could never help. `members.fines` is
 * also a denormalized counter, so zeroing it client-side would be wrong --
 * it needs an RPC that clears `borrow_records.fine` too. That is a feature,
 * not a bug fix.
 */
export default function PageActions({
  memberId,
  status,
  activeLoans,
  params,
}: {
  memberId: string;
  status: MemberStatus;
  activeLoans: number;
  params: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const setEditing = (value: boolean) => {
    const p = searchParamsFrom(params ?? {});
    if (value) p.set("editing", value.toString());
    router.replace(`?${p.toString()}`);
  };
  return (
    <div className={styles.pageActions}>
      <MemberStatusButton
        memberId={memberId}
        status={status}
        activeLoans={activeLoans}
      />
      <Button
        variant="outline"
        size="sm"
        leadingIcon={<Pencil size={13} />}
        onClick={() => setEditing(true)}
      >
        Edit Details
      </Button>
    </div>
  );
}
