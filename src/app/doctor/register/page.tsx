"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const DoctorRegister = dynamic(() => import("@/legacy-pages/DoctorRegister"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["admin"]}><DoctorRegister /></PrivateRoute>;
}
