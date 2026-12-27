"use client";

import React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";

import Button from "@/components/ui/Button";
import styles from "../AuthForm.module.css";

export default function ApprovalStatusError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  const handleBackHome = () => {
    router.push("/");
  };

  return (
    <div className="flex overflow-y-auto flex-col gap-3">
      <button type="button" className={styles.back} onClick={handleBackHome}>
        <ArrowLeft size={13} /> Back to home
      </button>

      <div className={styles.successState}>
        <div
          className={`${styles.successIcon} ${styles.successIconDeclined}`}
        >
          <AlertTriangle size={24} />
        </div>

        <h1 className={styles.successTitle}>Something went wrong</h1>
        <p className={styles.successSub}>
          We couldn&apos;t check your request status. Nothing has changed about your
          access — try again in a moment.
        </p>

        <p role="alert" className={styles.errorText}>
          {error.message || "Unexpected error."}
        </p>

        <div className={styles.actionStack}>
          <Button variant="outline" fullWidth onClick={reset}>
            Try again
          </Button>
        </div>
      </div>

      <div className={styles.footer}>
        Changed your mind?{" "}
        <Link href="/sign-in" className={styles.footerLink}>
          Try signing in
        </Link>
      </div>
    </div>
  );
}
