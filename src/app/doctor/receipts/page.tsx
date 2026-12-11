"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Receipts = dynamic(() => import("@/legacy-pages/Receipts"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><Receipts /></PrivateRoute>;
}
