"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const CustomerDashboard = dynamic(() => import("@/legacy-pages/CustomerDashboard"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["customer", "admin"]}><CustomerDashboard /></PrivateRoute>;
}
