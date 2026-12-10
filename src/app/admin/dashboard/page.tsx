"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const AdminDashboard = dynamic(() => import("@/legacy-pages/AdminDashboard"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["admin"]}><AdminDashboard /></PrivateRoute>;
}
