"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const DoctorDashboard = dynamic(() => import("@/legacy-pages/DoctorDashboard"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><DoctorDashboard /></PrivateRoute>;
}
