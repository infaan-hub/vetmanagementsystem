"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";

const NAV_ITEMS = [
  { label: "Admin Dashboard", icon: "dashboard", href: "/admin/dashboard" },
  { label: "Patients", icon: "patients", href: "/admin/patients" },
  { label: "Appointments", icon: "appointments", href: "/admin/appointments" },
  { label: "Users", icon: "customers", href: "/admin/users" },
  { label: "Visits", icon: "visits", href: "/admin/visits" },
  { label: "Treatments", icon: "treatments", href: "/admin/treatments" },
  { label: "Vitals", icon: "vitals", href: "/admin/vitals" },
  { label: "Medical Notes", icon: "medical-notes", href: "/admin/medical-notes" },
  { label: "Medications", icon: "medications", href: "/admin/medications" },
  { label: "Documents", icon: "documents", href: "/admin/documents" },
  { label: "Receipts", icon: "receipts", href: "/admin/receipts" },
];

// Admin-only sidebar used by the /admin/* pages, which reuse the doctor /
// customer legacy page components. `variant` matches the host page's own
// layout classes ("sidebar" for .layout pages, "crud-sidebar" for CRUD pages).
export default function AdminSidebar({
  variant = "sidebar",
  activeHref,
}: {
  variant?: string;
  activeHref: string;
}) {
  const navClass = variant === "crud-sidebar" ? "crud-nav" : "nav";

  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");

  useEffect(() => {
    setProfileName(localStorage.getItem("username") || "");
    setProfileEmail(localStorage.getItem("email") || "");
  }, []);

  async function handleLogout(e: React.MouseEvent) {
    e.preventDefault();
    try {
      await fetch("/api/logout/", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: localStorage.getItem("refresh_token") || undefined }),
      });
    } catch (_err) {}
    localStorage.clear();
    window.location.href = "/admin/login";
  }

  return (
    <aside className={variant}>
      <SidebarBrand />
      <h2>VMS Admin Panel</h2>
      <nav className={navClass} aria-label="Admin panel">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={item.href === activeHref ? "active" : undefined}
            aria-current={item.href === activeHref ? "page" : undefined}
          >
            <NavIcon name={item.icon} />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="sidebar-profile">
        <p className="sidebar-profile-name">{profileName || "Admin"}</p>
        <p className="sidebar-profile-email">{profileEmail || "-"}</p>
        <a className="logout-btn" href="/admin/login" onClick={handleLogout}>
          Logout
        </a>
      </div>
    </aside>
  );
}
