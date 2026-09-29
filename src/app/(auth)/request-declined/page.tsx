"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, XCircle } from "lucide-react";

import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import styles from "../AuthForm.module.css";

/**
 * Where a 'rejected' user lands. Their auth account and profile row are
 * kept — we do not delete them — but no protected route will open.
 */
export default function RequestDeclinedPage() {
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
        <div
          className={styles.successIcon}
          style={{
            background: "color-mix(in srgb, var(--destructive) 12%, transparent)",
            color: "var(--destructive)",
            borderColor: "color-mix(in srgb, var(--destructive) 22%, transparent)",
          }}
        >
          <XCircle size={24} />
        </div>
        <h1 className={styles.successTitle}>Request declined</h1>
        <p className={styles.successSub}>
          {user ? `Sorry, ${user.name}. ` : ""}
          Your request to join was declined, so this account can&apos;t be
          used to sign in. If you believe this is a mistake, please contact
          the library directly.
        </p>

        <Button variant="outline" fullWidth onClick={() => logout()}>
          Sign out
        </Button>
      </div>

      <div className={styles.footer}>
        Not you?{" "}
        <button
          type="button"
          className={styles.footerLink}
          onClick={() => router.push("/sign-in")}
        >
          Go to sign in
        </button>
      </div>
    </div>
  );
}
