"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Customers = dynamic(() => import("@/legacy-pages/Clients"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><Customers /></PrivateRoute>;
}
