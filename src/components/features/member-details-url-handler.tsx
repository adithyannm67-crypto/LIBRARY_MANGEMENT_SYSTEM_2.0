"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import AdminMemberDetailsView from "@/components/features/member-details-view";
import type { Member } from "@/types/database";
import type { Loan } from "@/utils/memberQueries";

interface Props {
  member: Member;
  loans: Loan[];
}

export default function AdminMemberDetailsUrlHandler({ member, loans }: Props) {
  const searchParams = useSearchParams();
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    const edit = params.get("edit");
    if (edit) {
      setEditing(true);
      // Clean up URL without edit param
      params.delete("edit");
      const newUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState(null, "", newUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const closeModal = () => {
    setEditing(false);
    const params = new URLSearchParams(window.location.search);
    params.delete("edit");
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", newUrl);
  };

  return (
    <>
      <AdminMemberDetailsView member={member} loans={loans} />

      {editing && (
        <MemberEditModal
          member={member}
          onClose={closeModal}
          onSaved={() => {
            // After saving, close the modal
            setEditing(false);
            const params = new URLSearchParams(window.location.search);
            params.delete("edit");
            const newUrl = `${window.location.pathname}?${params.toString()}`;
            window.history.replaceState(null, "", newUrl);
          }}
        />
      )}
    </>
  );
}
