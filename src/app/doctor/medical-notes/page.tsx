"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const MedicalNotes = dynamic(() => import("@/legacy-pages/MedicalNotes"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><MedicalNotes /></PrivateRoute>;
}
