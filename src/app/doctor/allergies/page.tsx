"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Allergies = dynamic(() => import("@/legacy-pages/Allergies"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><Allergies /></PrivateRoute>;
}
