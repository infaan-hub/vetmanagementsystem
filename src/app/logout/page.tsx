"use client";

import dynamic from "next/dynamic";
const Logout = dynamic(() => import("@/legacy-pages/Logout"), { ssr: false });

export default function Page() {
  return <Logout />;
}
