"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const AdminUsers = dynamic(() => import("@/legacy-pages/AdminUsers"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["admin"]}><AdminUsers /></PrivateRoute>;
}
