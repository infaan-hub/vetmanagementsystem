"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";

const NAV_ITEMS = [
  { label: "Admin Dashboard", icon: "dashboard", href: "/admin/dashboard" },
  { label: "Overview", icon: "overview", href: "/overview" },
  { label: "Doctor Dashboard", icon: "dashboard", href: "/doctor-dashboard" },
  { label: "Customer Dashboard", icon: "dashboard", href: "/customer-dashboard" },
  { label: "Patients", icon: "patients", href: "/patients" },
  { label: "Appointments", icon: "appointments", href: "/appointments" },
  { label: "Clients", icon: "clients", href: "/clients" },
  { label: "Visits", icon: "visits", href: "/visits" },
  { label: "Treatments", icon: "treatments", href: "/treatments" },
  { label: "Allergies", icon: "allergies", href: "/allergies" },
  { label: "Vitals", icon: "vitals", href: "/vitals" },
  { label: "Medical Notes", icon: "medical-notes", href: "/medical-notes" },
  { label: "Medications", icon: "medications", href: "/medications" },
  { label: "Documents", icon: "documents", href: "/documents" },
  { label: "Receipts", icon: "receipts", href: "/receipts" },
];

type Counts = {
  patients: number | null;
  appointments: number | null;
  receipts: number | null;
  revenue: number | null;
};

function toCountOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export default function AdminDashboard() {
  const [counts, setCounts] = useState<Counts>({ patients: null, appointments: null, receipts: null, revenue: null });
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profile, setProfile] = useState({ username: "admin", email: "" });

  useEffect(() => {
    setProfile({
      username: localStorage.getItem("username") || "admin",
      email: localStorage.getItem("email") || "Not available",
    });

    let cancelled = false;
    API.get("/dashboard/")
      .then((res) => {
        if (cancelled) return;
        const d = res.data || {};
        setCounts({
          patients: toCountOrNull(d.patients_count),
          appointments: toCountOrNull(d.appointments_count),
          receipts: toCountOrNull(d.receipts_count),
          revenue: toCountOrNull(d.receipts_total),
        });
      })
      .catch(() => {
        if (!cancelled) setCounts({ patients: null, appointments: null, receipts: null, revenue: null });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleLogout() {
    localStorage.clear();
    window.location.replace("/admin/login");
  }

  const stats = [
    { label: "Patients", icon: "patients", href: "/patients", value: counts.patients, sub: "Registered pets" },
    { label: "Appointments", icon: "appointments", href: "/appointments", value: counts.appointments, sub: "Booked visits" },
    { label: "Receipts", icon: "receipts", href: "/receipts", value: counts.receipts, sub: "Issued to clients" },
    { label: "Revenue", icon: "receipts", href: "/receipts", value: counts.revenue, sub: "Total billed" },
  ];

  return (
    <div className={`layout admin-dashboard${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <style>{`
        .admin-dashboard{display:flex;align-items:flex-start;gap:20px;min-height:100vh;padding:24px;font-family:"Segoe UI",Tahoma,Verdana,sans-serif;color:#111}
        .admin-dashboard *{box-sizing:border-box}
        .admin-dashboard a:focus-visible,.admin-dashboard button:focus-visible{outline:3px solid #c81e1e;outline-offset:2px}
        .admin-dashboard .sidebar{width:260px;flex-shrink:0;display:flex;flex-direction:column;position:sticky;top:24px;height:calc(100vh - 48px);overflow-y:auto;background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:20px;padding:24px 18px;box-shadow:0 18px 40px rgba(0,0,0,.18)}
        .admin-dashboard.sidebar-collapsed .sidebar{display:none}
        .admin-dashboard .sidebar h2{text-align:center;margin:0 0 18px;font-size:18px}
        .admin-dashboard .nav{display:flex;flex-direction:column;gap:6px;margin-top:8px}
        .admin-dashboard .nav a{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;font-weight:600;font-size:14px;text-decoration:none;color:#111;transition:background .16s ease,color .16s ease}
        .admin-dashboard .nav a:hover,.admin-dashboard .nav a[aria-current="page"]{background:rgba(0,0,0,.85);color:#fff}
        .admin-dashboard .main{flex:1;min-width:0;display:flex;flex-direction:column;gap:20px}
        .admin-dashboard .dash-toolbar{display:flex;align-items:center}
        .admin-dashboard .sidebar-toggle{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;cursor:pointer;background:rgba(255,255,255,.72)!important;border:1px solid rgba(0,0,0,.15)!important;color:#111!important;box-shadow:0 18px 40px rgba(0,0,0,.18);backdrop-filter:blur(14px)}
        .admin-dashboard .sidebar-toggle:hover{background:rgba(0,0,0,.85)!important;border-color:rgba(0,0,0,.85)!important;color:#fff!important}
        .admin-dashboard .sidebar-toggle .hamburger{display:grid;gap:5px}
        .admin-dashboard .sidebar-toggle .hamburger-bar{display:block;width:22px;height:2px;border-radius:2px;background:currentColor}
        .admin-dashboard .content{background:rgba(255,255,255,.72);backdrop-filter:blur(14px);box-shadow:0 18px 40px rgba(0,0,0,.18);border-radius:22px;padding:24px;display:flex;flex-direction:column;gap:20px}
        .admin-dashboard .content h1{margin:0;font-size:22px}
        .admin-dashboard .content .sub{margin:4px 0 0;color:#555;font-size:13px}
        .admin-dashboard .stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
        .admin-dashboard .stat{display:flex;flex-direction:column;gap:4px;background:rgba(255,255,255,.72);border:1px solid rgba(255,255,255,.65);border-radius:18px;padding:18px;box-shadow:0 10px 24px rgba(0,0,0,.1);text-decoration:none;color:#111}
        .admin-dashboard .stat-head{display:flex;align-items:center;gap:10px;color:#333}
        .admin-dashboard .stat-label{font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase}
        .admin-dashboard .stat-value{font-size:28px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}
        .admin-dashboard .stat-sub{font-size:12px;color:#666}
        .admin-dashboard .skeleton{display:inline-block;width:56px;height:24px;border-radius:6px;background:linear-gradient(90deg,rgba(0,0,0,.08),rgba(0,0,0,.16),rgba(0,0,0,.08));background-size:200% 100%;animation:adminShimmer 1.2s linear infinite}
        @keyframes adminShimmer{from{background-position:200% 0}to{background-position:-200% 0}}
        .admin-dashboard .modules{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px}
        .admin-dashboard .module{display:flex;align-items:center;gap:10px;padding:14px 16px;border-radius:14px;background:rgba(255,255,255,.72);border:1px solid rgba(255,255,255,.65);box-shadow:0 10px 24px rgba(0,0,0,.08);text-decoration:none;color:#111;font-weight:700;font-size:14px}
        .admin-dashboard .module:hover{background:rgba(0,0,0,.88);color:#fff}
        .admin-dashboard .logout-btn{width:100%;padding:10px;border-radius:10px;background:#e53935!important;border:1px solid #e53935!important;color:#fff!important;font-weight:700;cursor:pointer}
        .admin-dashboard .logout-btn:hover{background:#c62828!important;border-color:#c62828!important}
        @media (max-width:1199px){.admin-dashboard .stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media (max-width:900px){
          .admin-dashboard .dash-toolbar{display:none}
          .admin-dashboard .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media (max-width:540px){.admin-dashboard .stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media (prefers-reduced-motion: reduce){
          .admin-dashboard *,.admin-dashboard *::before,.admin-dashboard *::after{animation:none!important;transition:none!important}
        }
      `}</style>

      <aside className="sidebar" id="admin-sidebar">
        <SidebarBrand />
        <h2>VMS Admin Panel</h2>
        <nav className="nav" aria-label="Admin panel">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.href === "/admin/dashboard" ? "page" : undefined}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-profile">
          <p className="sidebar-profile-name">{profile.username}</p>
          <p className="sidebar-profile-email">{profile.email}</p>
          <button type="button" className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="dash-toolbar">
          <button
            type="button"
            className="sidebar-toggle"
            aria-label={sidebarCollapsed ? "Open sidebar" : "Close sidebar"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="admin-sidebar"
            onClick={() => setSidebarCollapsed((v) => !v)}
          >
            <span className="hamburger" aria-hidden="true">
              <span className="hamburger-bar" />
              <span className="hamburger-bar" />
              <span className="hamburger-bar" />
            </span>
          </button>
        </div>

        <section className="content" aria-busy={loading}>
          <div>
            <h1>Admin Dashboard</h1>
            <p className="sub">Signed in as {profile.username} — full access across clinics, doctors and customers.</p>
          </div>

          <div className="stats">
            {stats.map((s) => (
              <Link key={s.label} href={s.href} className="stat">
                <span className="stat-head">
                  <NavIcon name={s.icon} />
                  <span className="stat-label">{s.label}</span>
                </span>
                <span className="stat-value">
                  {loading ? <span className="skeleton" aria-hidden="true" /> : s.value !== null ? s.value.toLocaleString() : "—"}
                </span>
                <span className="stat-sub">{s.sub}</span>
              </Link>
            ))}
          </div>

          <div className="modules">
            {NAV_ITEMS.filter((i) => i.href !== "/admin/dashboard").map((item) => (
              <Link key={item.href} href={item.href} className="module">
                <NavIcon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
