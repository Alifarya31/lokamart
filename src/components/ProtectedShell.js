"use client";

import CustomerHeader from "@/components/CustomerHeader";
import RequireRole from "@/components/RequireRole";
import { useAuth } from "@/contexts/AuthContext";

// Client part of the (customer) and (seller) layouts: role check + navigation.
// Customers get the Header with a live cart badge; the seller dashboard brings its own sidebar (Stitch design).
// Kept separate so the layouts themselves stay Server Components (needed for `export const instant`).
export default function ProtectedShell({ role, children }) {
  const { logout } = useAuth();

  return (
    <RequireRole role={role}>
      {role === "customer" && <CustomerHeader onLogout={logout} />}
      {children}
    </RequireRole>
  );
}
