"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";

const NAV_ITEMS = [
  { label: "Dashboard", icon: "dashboard", href: "/doctor-dashboard" },
  { label: "Overview", icon: "overview", href: "/doctor/overview" },
  { label: "Patients", icon: "patients", href: "/patients" },
  { label: "Appointments", icon: "appointments", href: "/appointments" },
  { label: "Customers", icon: "clients", href: "/doctor/customer" },
  { label: "Visits", icon: "visits", href: "/doctor/visits" },
  { label: "Treatments", icon: "treatments", href: "/doctor/treatments" },
  { label: "Allergies", icon: "allergies", href: "/doctor/allergies" },
  { label: "Vitals", icon: "vitals", href: "/doctor/vitals" },
  { label: "Medical Notes", icon: "medical-notes", href: "/doctor/medical-notes" },
  { label: "Medications", icon: "medications", href: "/doctor/medications" },
  { label: "Documents", icon: "documents", href: "/doctor/documents" },
  { label: "Receipts", icon: "receipts", href: "/doctor/receipts" },
];

export default function Clients() {
  const [clients, setClients] = useState<any[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await API.get("/clients/");
        setClients(res.data);
      } catch (err) {
        console.error(err);
      }
    }
    fetchData();
  }, []);

  return (
    <div className="layout">
      <style>{`
        .layout{display:flex;gap:20px;padding:24px;min-height:100vh;background:url("https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg") center/cover}
        .sidebar{display:flex;flex-direction:column;width:260px;background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:20px}
        .nav a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;text-decoration:none;color:#111;font-weight:700;margin-bottom:8px}
        .nav a.active,.nav a:hover{background:#000;color:#fff}
        .main{flex:1;min-width:0}
        .card{background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:18px;box-shadow:0 18px 40px rgba(0,0,0,.18)}
      `}</style>

      <aside className="sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="nav" aria-label="Doctor panel">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={item.href === "/doctor/customer" ? "active" : undefined}
              aria-current={item.href === "/doctor/customer" ? "page" : undefined}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-profile">
          <a className="logout-btn" href="/logout?role=doctor">Logout</a>
        </div>
      </aside>

      <main className="main">
        <div className="card">
          <h1>Clients</h1>
          <p className="page-desc">Keep client contacts and history organized and accessible.</p>
          <ul>
            {clients.map((c) => (
              <li key={c.id}>
                {c.full_name} ({c.username})
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
