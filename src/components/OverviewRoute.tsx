"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { getRole } from "@/utils/auth";

const DoctorOverview = dynamic(() => import("@/legacy-pages/DoctorOverview"), { ssr: false });
const CustomerOverview = dynamic(() => import("@/legacy-pages/CustomerOverview"), { ssr: false });

// Dynamic Overview component (same dispatch as App.jsx's Overview):
// doctors get DoctorOverview, customers get CustomerOverview.
export default function OverviewRoute() {
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setRole(getRole());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && role !== "doctor" && role !== "customer" && role !== "admin") {
      router.replace("/home");
    }
  }, [mounted, role, router]);

  if (!mounted) return null;
  if (role === "doctor" || role === "admin") return <DoctorOverview />;
  if (role === "customer") return <CustomerOverview />;
  return null;
}
