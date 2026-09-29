"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock, XCircle } from "lucide-react";

import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/client";
import type { ApprovalStatus } from "@/types/database";
import styles from "../AuthForm.module.css";

/**
 * One screen for the whole sign-up approval lifecycle, replacing the old
 * /pending-review and /request-declined pair.
 *
 * The database is the source of truth (members.approval_status), not this
 * page's state: we read it on mount, on demand, and on a slow poll, so an
 * admin's decision shows up here without the visitor reloading — and an
 * approved member is sent on into the app instead of waiting forever.
 *
 *   waiting   -> "Request under review"
 *   rejected  -> "Request declined"
 *   approved  -> redirect to the dashboard (or to sign-in if signed out)
 *
 * Middleware gates every protected route with the same column; this page
 * only chooses the message and moves approved members along.
 */
export default function ApprovalStatusPage() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const [status, setStatus] = useState<ApprovalStatus | null>(null);
  const [hasSession, setHasSession] = useState(false);
  const [checking, setChecking] = useState(true);

  const check = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    setHasSession(!!session);

    const email = session?.user?.email;
    if (!email) {
      // Signed out (or email not confirmed yet): there is nothing we can
      // read — RLS only lets you see your own row.
      setStatus(null);
      setChecking(false);
      return;
    }

    const { data } = await supabase
      .from("members")
      .select("approval_status")
      .eq("email", email)
      .limit(1)
      .maybeSingle();

    setStatus(data?.approval_status ?? null);
    setChecking(false);
  }, []);

  // Initial read, plus a 10s poll so a decision made in the admin panel
  // shows up here by itself.
  useEffect(() => {
    check();
    const id = setInterval(check, 10_000);
    return () => clearInterval(id);
  }, [check]);

  // Approved: leave this screen. With a session open the dashboard,
  // otherwise they still have to sign in.
  useEffect(() => {
    if (status !== "approved") return;
    router.replace(hasSession ? "/user/dashboard" : "/sign-in");
  }, [status, hasSession, router]);

  const declined = status === "rejected";
  const approved = status === "approved";

  const title = approved
    ? "You're approved"
    : declined
      ? "Request declined"
      : "Request under review";

  const subtitle = approved
    ? "Opening your dashboard…"
    : declined
      ? `${user ? `Sorry, ${user.name}. ` : ""}Your request to join was declined, so this account can't be used to sign in. If you believe this is a mistake, please contact the library directly.`
      : status === "waiting"
        ? `${user ? `Thanks, ${user.name}. ` : ""}Your account has been created, but an admin still needs to approve it before you can sign in. You'll get access as soon as your request has been reviewed.`
        : "We couldn't find a sign-up request for this session. If you just created an account, confirm your email and sign in — the request shows up here once you do.";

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
          style={
            declined
              ? {
                  background:
                    "color-mix(in srgb, var(--destructive) 12%, transparent)",
                  color: "var(--destructive)",
                  borderColor:
                    "color-mix(in srgb, var(--destructive) 22%, transparent)",
                }
              : undefined
          }
        >
          {declined ? <XCircle size={24} /> : <Clock size={24} />}
        </div>

        <h1 className={styles.successTitle}>{title}</h1>
        <p className={styles.successSub}>{subtitle}</p>

        {!approved && (
          <>
            <Button
              variant="outline"
              fullWidth
              loading={checking}
              onClick={() => {
                setChecking(true);
                void check();
              }}
            >
              Check status again
            </Button>

            {hasSession && (
              <div style={{ marginTop: 10 }}>
                <Button variant="outline" fullWidth onClick={() => logout()}>
                  Sign out
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <div className={styles.footer}>
        {declined ? "Not you?" : "Changed your mind?"}{" "}
        <button
          type="button"
          className={styles.footerLink}
          onClick={() => router.push("/sign-in")}
        >
          {declined ? "Go to sign in" : "Try signing in"}
        </button>
      </div>
    </div>
  );
}
