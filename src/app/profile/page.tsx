"use client";

import dynamic from "next/dynamic";
import PrivateRoute from "@/components/PrivateRoute";
const Profile = dynamic(() => import("@/legacy-pages/Profile"), { ssr: false });

export default function Page() {
  return <PrivateRoute allowedRoles={["doctor", "customer", "admin"]}><Profile /></PrivateRoute>;
}
