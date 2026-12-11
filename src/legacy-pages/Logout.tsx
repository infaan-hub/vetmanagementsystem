"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Logout() {
  const router = useRouter();

  useEffect(() => {
    const roleFromQuery = new URLSearchParams(window.location.search).get("role");
    const role = roleFromQuery || localStorage.getItem("role");

    void (async () => {
      try {
        await fetch("/api/logout/", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh: localStorage.getItem("refresh_token") || undefined }),
        });
      } catch (_err) {}
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("username");
      localStorage.removeItem("email");
      localStorage.removeItem("role");

      const target =
        role === "doctor" ? "/doctor/login" : role === "admin" ? "/admin/login" : "/login";
      router.replace(target);
    })();
  }, [router]);

  return null;
}
