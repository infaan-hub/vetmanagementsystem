"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const ChangePassword = dynamic(() => import("@/legacy-pages/ChangePassword"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "customer", "admin"]}><ChangePassword /></PrivateRoute>;
}
