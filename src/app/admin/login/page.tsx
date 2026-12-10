"use client";

import dynamic from "next/dynamic";
const AdminLogin = dynamic(() => import("@/legacy-pages/AdminLogin"), { ssr: false });

export default function Page() {
  return <AdminLogin />;
}
