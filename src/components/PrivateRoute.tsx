"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getRole } from "@/utils/auth";

// Same role-based guard as the React Router version in App.jsx:
// unauthenticated users go to the login page for the required role area,
// authenticated users with the wrong role go to their own dashboard.
export default function PrivateRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles: string[];
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    setRole(getRole());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const requiresDoctorOnly = allowedRoles.length === 1 && allowedRoles[0] === "doctor";
    const loginPath = requiresDoctorOnly ? "/doctor/login" : "/login";

    if (!role) {
      router.replace(loginPath);
      return;
    }
    if (!allowedRoles.includes(role)) {
      router.replace(role === "doctor" ? "/doctor-dashboard" : "/customer-dashboard");
    }
  }, [mounted, role, allowedRoles, router]);

  if (!mounted || !role || !allowedRoles.includes(role)) {
    return null;
  }

  return <>{children}</>;
}
