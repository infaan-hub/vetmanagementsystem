"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Logout() {
  const router = useRouter();

  useEffect(() => {
    const roleFromQuery = new URLSearchParams(window.location.search).get("role");
    const role = roleFromQuery || localStorage.getItem("role");

    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("username");
    localStorage.removeItem("email");
    localStorage.removeItem("role");

    const target = role === "doctor" ? "/doctor/login" : "/login";
    router.replace(target);
  }, [router]);

  return null;
}
