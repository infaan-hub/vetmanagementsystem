"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Treatments = dynamic(() => import("@/legacy-pages/Treatments"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><Treatments /></PrivateRoute>;
}
