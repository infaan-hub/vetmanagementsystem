"use client";

import dynamic from "next/dynamic";
const DoctorLogin = dynamic(() => import("@/legacy-pages/DoctorLogin"), { ssr: false });

export default function Page() {
  return <DoctorLogin />;
}
