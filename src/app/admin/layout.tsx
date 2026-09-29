import React from "react";
import { redirect } from "next/navigation";

interface AdminLayoutProps {
  children: React.ReactNode;
}

import styles from "./AdminLayout.module.css";

import SideBar from "@/components/layout/admin-sidebar";
import NavBar from "@/components/layout/admin-navbar";

import { AdminProvider } from "@/context/adminContext";
import { createClient } from "@/lib/server";

export default async function AdminLayout({ children }: AdminLayoutProps) {
  // Defense-in-depth: middleware already gates /admin, but verify the role
  // here too so the gate holds even if middleware is bypassed or misconfigured.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { data: member } = await supabase
    .from("members")
    .select("role")
    .eq("email", user.email!)
    .limit(1)
    .maybeSingle();

  if (member?.role !== "admin") {
    redirect("/user/dashboard");
  }

  // Drive the "pending sign-ups" badge in the sidebar. RLS lets an
  // admin see every row, so this is the real queue length.
  const { data: pendingRows } = await supabase
    .from("members")
    .select("member_id")
    .eq("approval_status", "waiting");

  return (
    <AdminProvider pendingCount={pendingRows?.length ?? 0}>
      <div className={styles.root}>
        {/* Sidebar */}
        <SideBar />
        {/* Main */}
        <div className={styles.main}>
          <NavBar />
          <main className={styles.content}>{children}</main>
        </div>
      </div>
    </AdminProvider>
  );
}
