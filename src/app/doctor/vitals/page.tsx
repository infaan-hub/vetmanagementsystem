"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Vitals = dynamic(() => import("@/legacy-pages/Vitals"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><Vitals /></PrivateRoute>;
}
