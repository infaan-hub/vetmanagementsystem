"use client";

import React from 'react';
import Link from "next/link";

export default function Navbar({ role }) {
  return (
    <nav style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "10px 20px",
      background: "rgba(255,255,255,0.72)",
      backdropFilter: "blur(12px) saturate(120%)",
      borderRadius: "12px",
      boxShadow: "0 18px 40px rgba(0,0,0,0.18)"
    }}>
      <div>
        <h2>VMS🐾</h2>
      </div>
      <div style={{ display: "flex", gap: "16px" }}>
        {role === "doctor" && (
          <>
            <Link href="/doctor/receipts">Receipts</Link>
            <Link href="/doctor/visits">Visits</Link>
          </>
        )}
        {role === "customer" && (
          <>
            <Link href="/appointments">Appointments</Link>
            <Link href="/patients">Patients</Link>
          </>
        )}
        <Link href="/overview">Overview</Link>
        <Link href="/logout">Logout</Link>
      </div>
    </nav>
  );
}
