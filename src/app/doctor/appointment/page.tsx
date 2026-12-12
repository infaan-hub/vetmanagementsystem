"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const DoctorAppointmentQueue = dynamic(() => import("@/legacy-pages/DoctorAppointmentQueue"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><DoctorAppointmentQueue /></PrivateRoute>;
}
