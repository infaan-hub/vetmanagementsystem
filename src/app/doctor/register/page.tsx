"use client";

import dynamic from "next/dynamic";
const DoctorRegister = dynamic(() => import("@/legacy-pages/DoctorRegister"), { ssr: false });

export default function Page() {
  return <DoctorRegister />;
}
