"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";

const NAV_ITEMS = [
  { label: "Admin Dashboard", icon: "dashboard", href: "/admin/dashboard" },
  { label: "Patients", icon: "patients", href: "/admin/patients" },
  { label: "Appointments", icon: "appointments", href: "/admin/appointments" },
  { label: "Clients", icon: "clients", href: "/admin/clients" },
  { label: "Visits", icon: "visits", href: "/admin/visits" },
  { label: "Treatments", icon: "treatments", href: "/admin/treatments" },
  { label: "Allergies", icon: "allergies", href: "/admin/allergies" },
  { label: "Vitals", icon: "vitals", href: "/admin/vitals" },
  { label: "Medical Notes", icon: "medical-notes", href: "/admin/medical-notes" },
  { label: "Medications", icon: "medications", href: "/admin/medications" },
  { label: "Documents", icon: "documents", href: "/admin/documents" },
  { label: "Receipts", icon: "receipts", href: "/admin/receipts" },
];

type Counts = {
  patients: number | null;
  appointments: number | null;
  clients: number | null;
  visits: number | null;
  treatments: number | null;
  allergies: number | null;
  vitals: number | null;
  medicalNotes: number | null;
  medications: number | null;
  documents: number | null;
  receipts: number | null;
  revenue: number | null;
};

const EMPTY_COUNTS: Counts = {
  patients: null,
  appointments: null,
  clients: null,
  visits: null,
  treatments: null,
  allergies: null,
  vitals: null,
  medicalNotes: null,
  medications: null,
  documents: null,
  receipts: null,
  revenue: null,
};

function toCountOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function toSeries(value: unknown): number[] {
  return Array.isArray(value)
    ? value.map((v) => {
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
      })
    : [];
}

function fmt(value: number): string {
  return Math.round(value).toLocaleString();
}

// Graph card: total up top, then a plain daily bar graph for the current
// month (today highlighted) — same treatment as the doctor dashboard.
function GraphCard({
  label,
  icon,
  href,
  sub,
  value,
  seriesValues,
  seriesLabels,
  loading,
}: {
  label: string;
  icon: string;
  href: string;
  sub: string;
  value: number | null;
  seriesValues: number[];
  seriesLabels: string[];
  loading: boolean;
}) {
  const todayIndex = new Date().getDate() - 1;
  const values = seriesValues.slice(0, todayIndex + 1);
  const max = values.reduce((m, v) => Math.max(m, v), 0);
  const lastIndex = values.length - 1;
  const monthName = new Date().toLocaleString(undefined, { month: "long" });
  const failed = !loading && value === null;

  const ariaLabel = loading
    ? `${label}. Loading.`
    : failed
      ? `${label}. Data unavailable.`
      : `${label}, ${sub}: total ${fmt(value ?? 0)}. ${monthName} ${seriesLabels[lastIndex] ?? ""} ${fmt(values[lastIndex] ?? 0)}.`;

  return (
    <Link href={href} className="stat-box" aria-label={ariaLabel}>
      <div className="stat-head">
        <span className="stat-icon" aria-hidden="true">
          <NavIcon name={icon} />
        </span>
        <span className="stat-titlewrap">
          <span className="stat-label">{label}</span>
          <span className="stat-sub">{sub}</span>
        </span>
        <span className="stat-value">
          {loading ? <span className="value-skel" aria-hidden="true" /> : value !== null ? fmt(value) : "—"}
        </span>
      </div>

      {loading ? (
        <div className="stat-graph is-skeleton" aria-hidden="true">
          <div className="bars">
            {Array.from(
              { length: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() },
              (_, i) => (
                <span key={i} className="bar-skel" style={{ height: `${[38, 62, 48, 74, 56, 84, 44][i % 7]}%` }} />
              )
            )}
          </div>
        </div>
      ) : failed ? (
        <div className="stat-graph stat-graph-empty" aria-hidden="true">
          <span>Data unavailable</span>
        </div>
      ) : (
        <div className="stat-graph" aria-hidden="true">
          <div className="bars">
            {values.map((v, i) => (
              <span
                key={i}
                className="bar-col"
                title={`${monthName} ${seriesLabels[i] ?? ""}: ${fmt(v)}`}
              >
                <span
                  className={`bar${i === lastIndex ? " is-last" : ""}`}
                  style={{ height: max > 0 ? `${Math.max(5, (v / max) * 100)}%` : "0%" }}
                />
              </span>
            ))}
          </div>
          <div className="bar-labels">
            {values.map((_, i) => (
              <span key={i} className={i === lastIndex ? "is-last" : undefined}>
                {i % 7 === 0 || i === lastIndex ? (seriesLabels[i] ?? "") : ""}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="stat-foot">
        <span>{!loading && !failed && max === 0 ? "No activity this month" : `${monthName} · by day`}</span>
        {!loading && !failed && max > 0 && <span>Peak {fmt(max)}</span>}
      </div>
    </Link>
  );
}

export default function AdminDashboard() {
  const [counts, setCounts] = useState<Counts>(EMPTY_COUNTS);
  const [series, setSeries] = useState<Record<string, number[]>>({});
  const [seriesLabels, setSeriesLabels] = useState<string[]>([]);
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
          clients: toCountOrNull(d.clients_count),
          visits: toCountOrNull(d.visits_count),
          treatments: toCountOrNull(d.treatments_count),
          allergies: toCountOrNull(d.allergies_count),
          vitals: toCountOrNull(d.vitals_count),
          medicalNotes: toCountOrNull(d.medical_notes_count),
          medications: toCountOrNull(d.medications_count),
          documents: toCountOrNull(d.documents_count),
          receipts: toCountOrNull(d.receipts_count),
          revenue: toCountOrNull(d.receipts_total),
        });
        setSeriesLabels(Array.isArray(d.series_labels) ? d.series_labels.map(String) : []);
        setSeries({
          patients: toSeries(d.patients_series),
          appointments: toSeries(d.appointments_series),
          clients: toSeries(d.clients_series),
          visits: toSeries(d.visits_series),
          treatments: toSeries(d.treatments_series),
          allergies: toSeries(d.allergies_series),
          vitals: toSeries(d.vitals_series),
          medicalNotes: toSeries(d.medical_notes_series),
          medications: toSeries(d.medications_series),
          documents: toSeries(d.documents_series),
          receipts: toSeries(d.receipts_series),
          revenue: toSeries(d.revenue_series),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setCounts(EMPTY_COUNTS);
          setSeries({});
        }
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

  const cards = [
    { label: "Patients", icon: "patients", href: "/admin/patients", sub: "Registered pets", value: counts.patients, seriesKey: "patients" },
    { label: "Appointments", icon: "appointments", href: "/admin/appointments", sub: "Booked visits", value: counts.appointments, seriesKey: "appointments" },
    { label: "Clients", icon: "clients", href: "/admin/clients", sub: "Registered clients", value: counts.clients, seriesKey: "clients" },
    { label: "Visits", icon: "visits", href: "/admin/visits", sub: "Recorded visits", value: counts.visits, seriesKey: "visits" },
    { label: "Treatments", icon: "treatments", href: "/admin/treatments", sub: "Treatment plans", value: counts.treatments, seriesKey: "treatments" },
    { label: "Allergies", icon: "allergies", href: "/admin/allergies", sub: "Allergy alerts", value: counts.allergies, seriesKey: "allergies" },
    { label: "Vitals", icon: "vitals", href: "/admin/vitals", sub: "Recorded vitals", value: counts.vitals, seriesKey: "vitals" },
    { label: "Medical Notes", icon: "medical-notes", href: "/admin/medical-notes", sub: "Clinical notes", value: counts.medicalNotes, seriesKey: "medicalNotes" },
    { label: "Medications", icon: "medications", href: "/admin/medications", sub: "Prescribed medications", value: counts.medications, seriesKey: "medications" },
    { label: "Documents", icon: "documents", href: "/admin/documents", sub: "Issued documents", value: counts.documents, seriesKey: "documents" },
    { label: "Receipts", icon: "receipts", href: "/admin/receipts", sub: "Issued to clients", value: counts.receipts, seriesKey: "receipts" },
    { label: "Revenue", icon: "receipts", href: "/admin/receipts", sub: "Total billed", value: counts.revenue, seriesKey: "revenue" },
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
        .admin-dashboard .logout-btn{width:100%;padding:10px;border-radius:10px;background:#e53935!important;border:1px solid #e53935!important;color:#fff!important;font-weight:700;cursor:pointer}
        .admin-dashboard .logout-btn:hover{background:#c62828!important;border-color:#c62828!important}

        .admin-dashboard .stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
        .admin-dashboard .stat-box{display:flex;flex-direction:column;gap:14px;background:rgba(255,255,255,.72);border:1px solid rgba(255,255,255,.65);border-radius:18px;padding:18px;box-shadow:0 10px 24px rgba(0,0,0,.1);text-decoration:none;color:#111;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
        .admin-dashboard .stat-box:hover{transform:translateY(-2px);border-color:rgba(0,0,0,.18);box-shadow:0 14px 28px rgba(0,0,0,.14)}
        .admin-dashboard .stat-head{display:flex;align-items:flex-start;gap:10px}
        .admin-dashboard .stat-icon{width:34px;height:34px;border-radius:10px;flex-shrink:0;display:grid;place-items:center;color:#222;background:rgba(0,0,0,.06);border:1px solid rgba(0,0,0,.08)}
        .admin-dashboard .stat-icon svg{width:18px;height:18px;display:block}
        .admin-dashboard .stat-titlewrap{display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}
        .admin-dashboard .stat-label{font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#111;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .admin-dashboard .stat-sub{font-size:12px;color:#666;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .admin-dashboard .stat-value{font-size:24px;font-weight:800;line-height:1.1;color:#111;font-variant-numeric:tabular-nums;flex-shrink:0}
        .admin-dashboard .value-skel{display:inline-block;width:52px;height:22px;border-radius:6px;background:rgba(0,0,0,.08);vertical-align:middle}
        .admin-dashboard .stat-graph{min-height:92px;display:flex;flex-direction:column;justify-content:flex-end}
        .admin-dashboard .stat-graph-empty{align-items:center;justify-content:center}
        .admin-dashboard .stat-graph-empty span{font-size:12px;color:#888}
        .admin-dashboard .bars{display:flex;align-items:flex-end;gap:2px;height:64px;border-bottom:1px solid rgba(0,0,0,.14)}
        .admin-dashboard .stat-graph.is-skeleton .bars{border-bottom-color:transparent}
        .admin-dashboard .bar-col{flex:1;height:100%;display:flex;align-items:flex-end;min-width:0}
        .admin-dashboard .bar{display:block;width:100%;border-radius:3px 3px 0 0;background:#2b2b2e}
        .admin-dashboard .bar.is-last{background:#c81e1e}
        .admin-dashboard .bar-skel{flex:1;border-radius:3px 3px 0 0;background:rgba(0,0,0,.08)}
        .admin-dashboard .bar-labels{display:flex;gap:2px;margin-top:7px}
        .admin-dashboard .bar-labels span{flex:1;text-align:center;font-size:10px;color:#888;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .admin-dashboard .bar-labels span.is-last{color:#c81e1e;font-weight:700}
        .admin-dashboard .stat-foot{display:flex;justify-content:space-between;gap:10px;border-top:1px solid rgba(0,0,0,.07);padding-top:12px;margin-top:auto;font-size:11px;color:#777}
        .admin-dashboard .stat-foot span:last-child{color:#444;font-weight:600}

        @media (max-width:1199px){
          .admin-dashboard .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media (max-width:900px){
          .admin-dashboard .dash-toolbar{display:none}
        }
        @media (max-width:719px){
          /* Phones: 2 cards per row, compact. !important overrides the global
             <=540px single-column stats rule. */
          .admin-dashboard .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px}
          .admin-dashboard .stat-box{gap:10px;padding:12px;border-radius:14px}
          .admin-dashboard .stat-icon{width:28px;height:28px;border-radius:8px}
          .admin-dashboard .stat-icon svg{width:15px;height:15px}
          .admin-dashboard .stat-label{font-size:10px;letter-spacing:.8px}
          .admin-dashboard .stat-sub{display:none}
          .admin-dashboard .stat-value{font-size:20px}
          .admin-dashboard .stat-graph{min-height:0}
          .admin-dashboard .bars{height:44px;gap:1px}
          .admin-dashboard .bar-labels{gap:1px;margin-top:5px}
          .admin-dashboard .bar-labels span{font-size:9px}
          .admin-dashboard .stat-foot{padding-top:8px;font-size:9.5px}
        }
        @media (max-width:400px){
          .admin-dashboard .stat-box{padding:10px;gap:8px}
          .admin-dashboard .stat-icon{display:none}
          .admin-dashboard .bars{gap:1px}
          .admin-dashboard .bar-labels{gap:1px}
          .admin-dashboard .stat-foot{font-size:9px}
        }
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

          <div className="stats-grid">
            {cards.map((c) => (
              <GraphCard
                key={c.label}
                label={c.label}
                icon={c.icon}
                href={c.href}
                sub={c.sub}
                value={c.value}
                seriesValues={series[c.seriesKey] ?? []}
                seriesLabels={seriesLabels}
                loading={loading}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
