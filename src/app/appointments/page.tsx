"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Appointments = dynamic(() => import("@/legacy-pages/Appointments"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "customer", "admin"]}><Appointments /></PrivateRoute>;
}
