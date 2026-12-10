"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Patients = dynamic(() => import("@/legacy-pages/Patients"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "customer", "admin"]}><Patients /></PrivateRoute>;
}
