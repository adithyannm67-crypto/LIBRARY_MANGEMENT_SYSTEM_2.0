"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";

import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import styles from "../AuthForm.module.css";

/**
 * Where a 'waiting' user lands. Middleware sends everyone who is not
 * yet approved here, and the sign-up form sends them here right after
 * creating an account — the auth session exists, but every protected
 * route is closed until an admin approves the request.
 */
export default function PendingReviewPage() {
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <div className="flex overflow-y-auto flex-col gap-3">
      <button
        className="inline-flex cursor-pointer transition items-center gap-1.25 text-xs font-medium text-muted-foreground border border-none p-0 mb-5 hover:text-foreground"
        onClick={() => router.push("/")}
      >
        <ArrowLeft size={13} /> Back to home
      </button>

      <div className={styles.successState}>
        <div className={styles.successIcon}>
          <Clock size={24} />
        </div>
        <h1 className={styles.successTitle}>Request under review</h1>
        <p className={styles.successSub}>
          {user ? `Thanks, ${user.name}. ` : ""}
          Your account has been created, but an admin still needs to approve
          it before you can sign in. You&apos;ll get access as soon as your
          request has been reviewed.
        </p>

        <Button variant="outline" fullWidth onClick={() => logout()}>
          Sign out
        </Button>
      </div>

      <div className={styles.footer}>
        Changed your mind?{" "}
        <button
          type="button"
          className={styles.footerLink}
          onClick={() => router.push("/sign-in")}
        >
          Try signing in
        </button>
      </div>
    </div>
  );
}
