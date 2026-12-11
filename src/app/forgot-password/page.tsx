"use client";

import dynamic from "next/dynamic";
const ForgotPassword = dynamic(() => import("@/legacy-pages/ForgotPassword"), { ssr: false });

export default function Page() {
  return <ForgotPassword />;
}
