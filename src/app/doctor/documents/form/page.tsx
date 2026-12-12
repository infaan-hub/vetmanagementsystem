"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Documents = dynamic(() => import("@/legacy-pages/Documents"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "admin"]}><Documents /></PrivateRoute>;
}
