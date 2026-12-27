"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Clock, XCircle } from "lucide-react";
import clsx from "clsx";

import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/client";
import type { ApprovalStatus } from "@/types/database";
import styles from "../AuthForm.module.css";

const POLL_INTERVAL_MS = 10_000;

const TITLES: Record<ApprovalStatus, string> = {
  waiting: "Request under review",
  rejected: "Request declined",
  approved: "You're approved",
};

const NO_REQUEST_MESSAGE =
  "We couldn't find a sign-up request for this session. If you just created an account, confirm your email and sign in - the request shows up here once you do.";

function getTitle(status: ApprovalStatus | null, checking: boolean): string {
  if (status) return TITLES[status];
  return checking ? "Checking request status" : "No request found";
}

function getSubtitle({
  status,
  name,
  checking,
}: {
  status: ApprovalStatus | null;
  name?: string;
  checking: boolean;
}): string {
  const greeting = name ? `Thanks, ${name}. ` : "";

  if (status === "approved") return "Opening your dashboard...";

  if (status === "rejected") {
    const prefix = name ? `Sorry, ${name}. ` : "";
    return `${prefix}Your request to join was declined, so this account can't be used to sign in. If you believe this is a mistake, please contact the library directly.`;
  }

  if (status === "waiting") {
    return `${greeting}Your account has been created, but an admin still needs to approve it before you can sign in. You'll get access as soon as your request has been reviewed.`;
  }

  if (checking) return "Checking your request status...";

  return NO_REQUEST_MESSAGE;
}

export default function ApprovalStatusPage() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const [status, setStatus] = useState<ApprovalStatus | null>(null);
  const [hasSession, setHasSession] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw new Error(sessionError.message);

      setHasSession(!!session);

      const email = session?.user?.email;
      if (!email) {
        setStatus(null);
        return;
      }

      const { data, error: rowError } = await supabase
        .from("members")
        .select("approval_status")
        .eq("email", email)
        .limit(1)
        .maybeSingle();

      if (rowError) throw new Error(rowError.message);

      setError(null);
      setStatus(data?.approval_status ?? null);
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : "Could not reach the server.",
      );
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    const first = Promise.resolve().then(check);
    const id = setInterval(check, POLL_INTERVAL_MS);
    return () => {
      clearInterval(id);
      void first;
    };
  }, [check]);

  useEffect(() => {
    if (status !== "approved") return;
    router.replace(hasSession ? "/user/dashboard" : "/sign-in");
  }, [status, hasSession, router]);

  const declined = status === "rejected";
  const approved = status === "approved";

  const title = getTitle(status, checking);
  const subtitle = getSubtitle({
    status,
    name: user?.name,
    checking,
  });

  const handleCheckAgain = () => {
    setChecking(true);
    void check();
  };

  const handleSignOut = () => {
    void logout().catch((e: unknown) =>
      setError(
        e instanceof Error && e.message
          ? e.message
          : "Could not sign you out. Please try again.",
      ),
    );
  };

  return (
    <div className="flex overflow-y-auto flex-col gap-3">
      <Link className={styles.back} href="/">
        <ArrowLeft size={13} /> Back to home
      </Link>

      <div className={styles.successState}>
        <div
          className={clsx(
            styles.successIcon,
            declined && styles.successIconDeclined,
          )}
        >
          {declined ? <XCircle size={24} /> : <Clock size={24} />}
        </div>

        <h1 className={styles.successTitle}>{title}</h1>
        <p className={styles.successSub}>{subtitle}</p>

        {!approved && (
          <div className={styles.actionStack}>
            <Button
              variant="outline"
              fullWidth
              loading={checking}
              onClick={handleCheckAgain}
            >
              Check status again
            </Button>

            {hasSession && (
              <Button variant="outline" fullWidth onClick={handleSignOut}>
                Sign out
              </Button>
            )}
            {error && <p className={styles.errorText} role="alert">{error}</p>}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        {declined ? "Not you?" : "Changed your mind?"}{" "}
        <Link href="/sign-in" className={styles.footerLink}>
          {declined ? "Go to sign in" : "Try signing in"}
        </Link>
      </div>
    </div>
  );
}
