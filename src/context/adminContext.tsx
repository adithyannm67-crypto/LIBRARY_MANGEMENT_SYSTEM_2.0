"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { AdminRoute } from "@/constants/admin-sidebar-constants";


interface AdminContextType {
  collapsed: boolean;
  setCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  activePath: AdminRoute;
  setActivePath: React.Dispatch<React.SetStateAction<AdminRoute>>;
  /** Number of sign-ups waiting for an admin decision. */
  pendingCount: number;
}

const AppContext = createContext<AdminContextType | null>(null);

export function AdminProvider({
  children,
  pendingCount = 0,
}: {
  children: React.ReactNode;
  pendingCount?: number;
}) {
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const pathname = usePathname();
  const [activePath, setActivePath] = useState<AdminRoute>(
    "dashboard",
  );
  useEffect(() => {
    if (pathname) {
      setActivePath(pathname.split("/")[2] as AdminRoute);
    }
  }, [pathname]);
  const value = useMemo(
    () => ({
      collapsed,
      setCollapsed,
      activePath,
      setActivePath,
      pendingCount,
    }),
    [collapsed, activePath, pendingCount],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAdminContext() {
  const context = useContext(AppContext);
  if (!context)
    throw new Error("useAdminContext must be used within AdminProvider!!!!");
  return context;
}
