"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import SidebarBrand from "@/components/SidebarBrand";
import NotificationBell from "@/components/NotificationBell";
import NavIcon from "@/components/NavIcons";

type UpcomingAppointment = {
  id: number;
  patient_name: string;
  date: string | null;
  reason: string | null;
};

type RecentVisit = {
  id: number;
  patient_name: string;
  visit_date: string | null;
  visit_type: string;
  priority: string;
};

type FollowUp = {
  id: number;
  patient_name: string;
  diagnosis: string;
  follow_up_date: string | null;
};

type TodayQueueItem = {
  id: number;
  patient_name: string;
  visit_type: string;
  priority: string;
  visit_date: string | null;
  started_at: string | null;
  ended_at: string | null;
  room: string | null;
  location: string | null;
  discharge_outcome: string | null;
  status: string;
};

type DashboardData = {
  // null means "unknown" and renders as an em dash, never as a fake zero.
  patients_count: number | null;
  appointments_count: number | null;
  receipts_count: number | null;
  receipts_total: number | null;
  series_labels: string[];
  patients_series: number[];
  appointments_series: number[];
  receipts_series: number[];
  revenue_series: number[];
  upcoming_appointments: UpcomingAppointment[];
  recent_visits: RecentVisit[];
  follow_ups: FollowUp[];
  today_queue: TodayQueueItem[];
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

function toLabels(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)) : [];
}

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

const QUICK_ACTIONS = [
  { label: "Add Patient", icon: <PawIcon />, href: "/patients" },
  { label: "New Appointment", icon: <CalendarIcon />, href: "/appointments" },
  { label: "New Visit", icon: <StethoscopeIcon />, href: "/doctor/visits" },
  { label: "New Receipt", icon: <ReceiptIcon />, href: "/doctor/receipts" },
];

function parseDay(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDay(value: string | null): string {
  const d = parseDay(value);
  if (!d) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function ListSkeleton() {
  return (
    <div className="list-skeleton" aria-hidden="true">
      <span className="skeleton skeleton-row" />
      <span className="skeleton skeleton-row" />
      <span className="skeleton skeleton-row" />
    </div>
  );
}

function formatStat(value: number): string {
  return Math.round(value).toLocaleString(undefined, { maximumFractionDigits: 0 });
}

// Line icons for the stat cards (stroke = currentColor, kept in the
// black/red palette instead of full-colour emoji).
function PawIcon() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <ellipse cx="5" cy="11" rx="1.7" ry="2.6" fill="currentColor" transform="rotate(-18 5 11)" />
      <ellipse cx="9.2" cy="7.8" rx="1.8" ry="2.8" fill="currentColor" transform="rotate(-6 9.2 7.8)" />
      <ellipse cx="14.8" cy="7.8" rx="1.8" ry="2.8" fill="currentColor" transform="rotate(6 14.8 7.8)" />
      <ellipse cx="19" cy="11" rx="1.7" ry="2.6" fill="currentColor" transform="rotate(18 19 11)" />
      <ellipse cx="12" cy="17" rx="5.2" ry="4.2" fill="currentColor" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.5" y="5" width="17" height="16" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <circle cx="8" cy="14.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="14.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="14.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ReceiptIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4L10 21l-2-1.4L6 21z" />
      <path d="M9 8h6M9 12h6" />
    </svg>
  );
}

function BanknoteIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="6" cy="9.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="18" cy="14.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function StethoscopeIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 4.5V3M14 4.5V3" />
      <path d="M6 4.5v3a4 4 0 0 0 8 0v-3" />
      <path d="M10 11.5v2a5 5 0 0 0 5 5h1.4" />
      <circle cx="17.6" cy="19" r="2.4" />
    </svg>
  );
}

// Stat card: small neutral icon, label and total up top, then a plain
// daily bar graph for the current month (today highlighted). No
// count-up or decorative animation — the graph carries the data.
function StatCard({
  label,
  icon,
  href,
  value,
  sub,
  series,
  seriesLabels,
  loading,
  error,
}: {
  label: string;
  icon: React.ReactNode;
  href: string;
  value: number | null | undefined;
  sub: string;
  series: number[] | undefined;
  seriesLabels: string[];
  loading: boolean;
  error: string;
}) {
  const numericValue = !loading && !error && value !== null && value !== undefined ? value : null;
  // Month-to-date only: drop future days so the graph ends at today.
  const todayIndex = new Date().getDate() - 1;
  const values = (series ?? []).slice(0, todayIndex + 1);
  const max = values.reduce((m, v) => Math.max(m, v), 0);
  const lastIndex = values.length - 1;
  const monthName = new Date().toLocaleString(undefined, { month: "long" });
  const state = loading ? "loading" : error ? "error" : numericValue === null ? "empty" : "ready";

  const ariaLabel = loading
    ? `${label}. Loading.`
    : error
      ? `${label}. Data unavailable.`
      : `${label}, ${sub}: total ${formatStat(numericValue ?? 0)}.${
          lastIndex >= 0 ? ` ${seriesLabels[lastIndex] ?? ""} ${formatStat(values[lastIndex])}.` : ""
        }`;

  return (
    <Link href={href} className="stat-box" data-state={state} aria-label={ariaLabel}>
      <div className="stat-head">
        <span className="stat-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="stat-titlewrap">
          <span className="stat-label">{label}</span>
          <span className="stat-sub">{sub}</span>
        </span>
        <span className="stat-value">
          {loading ? (
            <span className="skeleton skeleton-value-sm" aria-hidden="true" />
          ) : numericValue !== null ? (
            formatStat(numericValue)
          ) : (
            "—"
          )}
        </span>
      </div>

      {loading ? (
        <div className="stat-graph is-skeleton" aria-hidden="true">
          <div className="bars">
            {Array.from({ length: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() }, (_, i) => (
              <span
                key={i}
                className="bar-skel"
                style={{ height: `${[38, 62, 48, 74, 56, 84, 44][i % 7]}%` }}
              />
            ))}
          </div>
        </div>
      ) : error ? (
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
                title={`${seriesLabels[i] ?? ""}: ${formatStat(v)}`}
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
        <span>
          {!loading && !error && max === 0 ? "No activity this month" : `${monthName} · by day`}
        </span>
        {!loading && !error && max > 0 && <span>Peak {formatStat(max)}</span>}
      </div>
    </Link>
  );
}

export default function DoctorDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profile, setProfile] = useState({ username: "Doctor", email: "" });

  // Read profile after mount instead of during render.
  useEffect(() => {
    setProfile({
      username: localStorage.getItem("username") || "Doctor",
      email: localStorage.getItem("email") || "Not available",
    });
  }, []);

  // One aggregate request (/api/dashboard) instead of downloading full tables.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    API.get("/dashboard/")
      .then((res) => {
        if (cancelled) return;
        const d = res.data || {};
        setData({
          patients_count: toCountOrNull(d.patients_count),
          appointments_count: toCountOrNull(d.appointments_count),
          receipts_count: toCountOrNull(d.receipts_count),
          receipts_total: toCountOrNull(d.receipts_total),
          series_labels: toLabels(d.series_labels),
          patients_series: toSeries(d.patients_series),
          appointments_series: toSeries(d.appointments_series),
          receipts_series: toSeries(d.receipts_series),
          revenue_series: toSeries(d.revenue_series),
          upcoming_appointments: Array.isArray(d.upcoming_appointments) ? d.upcoming_appointments : [],
          recent_visits: Array.isArray(d.recent_visits) ? d.recent_visits : [],
          today_queue: Array.isArray(d.today_queue) ? d.today_queue : [],
          follow_ups: Array.isArray(d.follow_ups) ? d.follow_ups : [],
        });
      })
      .catch(() => {
        if (cancelled) return;
        setData(null);
        setError("Couldn't load dashboard data. Please check your connection and try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const startOfToday = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const displayName = profile.username.replace(/^dr\.?\s*/i, "") || "Doctor";

  function handleLogout() {
    window.location.replace("/logout?role=doctor");
  }

  const kpis = [
    {
      label: "Patients",
      icon: <PawIcon />,
      href: "/patients",
      value: data?.patients_count,
      sub: "Registered pets",
      series: data?.patients_series,
    },
    {
      label: "Appointments",
      icon: <CalendarIcon />,
      href: "/appointments",
      value: data?.appointments_count,
      sub: "Booked visits",
      series: data?.appointments_series,
    },
    {
      label: "Receipts",
      icon: <ReceiptIcon />,
      href: "/doctor/receipts",
      value: data?.receipts_count,
      sub: "Issued to clients",
      series: data?.receipts_series,
    },
    {
      label: "Revenue",
      icon: <BanknoteIcon />,
      href: "/doctor/receipts",
      value: data?.receipts_total,
      sub: "Total billed",
      series: data?.revenue_series,
    },
  ];

  return (
    <div className={`layout doctor-dashboard${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <style>{`
        .doctor-dashboard{
          display:flex;
          align-items:flex-start;
          min-height:100vh;
          padding:24px;
          gap:20px;
          font-family:"Segoe UI",Tahoma,Verdana,sans-serif;
          color:#111;
        }
        .doctor-dashboard *{box-sizing:border-box}
        .doctor-dashboard a:focus-visible,
        .doctor-dashboard button:focus-visible{
          outline:3px solid #0b5cff;
          outline-offset:2px;
        }

        .doctor-dashboard .sidebar{
          width:clamp(220px,24vw,260px);
          flex-shrink:0;
          display:flex;
          flex-direction:column;
          position:sticky;
          top:24px;
          height:calc(100vh - 48px);
          overflow-y:auto;
          background:var(--glass-bg);
          backdrop-filter:blur(14px);
          border-radius:20px;
          padding:24px 18px;
          box-shadow:var(--glass-shadow);
        }
        .doctor-dashboard .sidebar h2{text-align:center;margin:0 0 18px;font-size:18px}
        .doctor-dashboard .nav{display:flex;flex-direction:column;gap:6px;margin-top:8px}
        .doctor-dashboard .nav a{
          display:flex;
          align-items:center;
          gap:10px;
          padding:10px 14px;
          border-radius:12px;
          font-weight:600;
          font-size:14px;
          text-decoration:none;
          color:#111;
          transition:background .16s ease,color .16s ease;
        }
        .doctor-dashboard .nav a:hover,
        .doctor-dashboard .nav a[aria-current="page"]{
          background:rgba(0,0,0,.85);
          color:#fff;
        }

        .doctor-dashboard .main{
          flex:1;
          min-width:0;
          display:flex;
          flex-direction:column;
          gap:20px;
        }

        .doctor-dashboard.sidebar-collapsed .sidebar{display:none}

        .doctor-dashboard .dash-toolbar{display:flex;align-items:center}
        .doctor-dashboard .sidebar-toggle{
          width:44px;height:44px;border-radius:12px;
          display:grid;place-items:center;cursor:pointer;
          background:rgba(255,255,255,.72)!important;
          border:1px solid rgba(0,0,0,.15)!important;
          color:#111!important;
          box-shadow:var(--glass-shadow);
          backdrop-filter:blur(14px);
          transition:background .16s ease,color .16s ease;
        }
        .doctor-dashboard .sidebar-toggle:hover{
          background:rgba(0,0,0,.85)!important;
          border-color:rgba(0,0,0,.85)!important;
          color:#fff!important;
        }
        .doctor-dashboard .sidebar-toggle .hamburger{display:grid;gap:5px}
        .doctor-dashboard .sidebar-toggle .hamburger-bar{
          display:block;width:22px;height:2px;border-radius:2px;background:currentColor;
        }

        .doctor-dashboard .sidebar-profile{
          margin-top:auto;padding-top:16px;
          border-top:1px solid rgba(0,0,0,.1);
        }
        .doctor-dashboard .sidebar-profile-name{
          margin:0;font-size:14px;font-weight:800;color:#111;overflow-wrap:anywhere;
        }
        .doctor-dashboard .sidebar-profile-email{
          margin:2px 0 12px;font-size:12px;color:#555;overflow-wrap:anywhere;
        }
        .doctor-dashboard .logout-btn{
          width:100%;
          padding:10px;
          border-radius:10px;
          background:#e53935!important;
          border:1px solid #e53935!important;
          color:#fff!important;
          font-weight:700;
          cursor:pointer;
        }
        .doctor-dashboard .logout-btn:hover{
          background:#c62828!important;
          border-color:#c62828!important;
        }

        .doctor-dashboard .content{
          background:var(--glass-bg);
          backdrop-filter:blur(14px);
          box-shadow:var(--glass-shadow);
          border-radius:22px;
          padding:24px;
          display:flex;
          flex-direction:column;
          gap:20px;
        }

        .doctor-dashboard .alert{
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:14px;
          flex-wrap:wrap;
          background:#fff4f3;
          border:1px solid #f2c2bd;
          color:#7c1d16;
          border-radius:14px;
          padding:12px 16px;
          font-weight:600;
          font-size:14px;
        }
        .doctor-dashboard .retry-btn{
          border-radius:999px;
          padding:8px 16px;
          font-weight:700;
          cursor:pointer;
        }

        .doctor-dashboard .quick-actions{display:flex;flex-wrap:wrap;gap:10px}
        .doctor-dashboard .quick-action{
          display:inline-flex;
          align-items:center;
          gap:8px;
          padding:9px 16px;
          border-radius:999px;
          background:rgba(255,255,255,.92);
          border:1px solid rgba(0,0,0,.16);
          color:#111;
          text-decoration:none;
          font-weight:700;
          font-size:14px;
          box-shadow:0 6px 16px rgba(0,0,0,.08);
          transition:transform .16s ease,background .16s ease,color .16s ease;
        }
        .doctor-dashboard .quick-action svg{display:block;width:18px;height:18px}
        .doctor-dashboard .quick-action:hover{transform:translateY(-2px);background:#111;color:#fff}

        .doctor-dashboard .stats-grid{
          display:grid;
          grid-template-columns:repeat(4,minmax(0,1fr));
          gap:16px;
        }
        .doctor-dashboard .stat-box{
          display:flex;
          flex-direction:column;
          gap:14px;
          background:rgba(255,255,255,.72);
          border:1px solid rgba(255,255,255,.65);
          border-radius:18px;
          padding:18px;
          box-shadow:0 10px 24px rgba(0,0,0,.1);
          text-decoration:none;
          color:#111;
          transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease;
        }
        .doctor-dashboard .stat-box:hover{
          transform:translateY(-2px);
          border-color:rgba(0,0,0,.18);
          box-shadow:0 14px 28px rgba(0,0,0,.14);
        }
        .doctor-dashboard .stat-box:focus-visible{outline:3px solid #0b5cff;outline-offset:2px}
        .doctor-dashboard .stat-box[data-state="error"]{border-color:rgba(200,30,30,.45)}

        .doctor-dashboard .stat-head{display:flex;align-items:flex-start;gap:10px}
        .doctor-dashboard .stat-icon{
          width:34px;height:34px;border-radius:10px;flex-shrink:0;
          display:grid;place-items:center;color:#222;
          background:rgba(0,0,0,.06);border:1px solid rgba(0,0,0,.08);
        }
        .doctor-dashboard .stat-icon svg{width:18px;height:18px;display:block}
        .doctor-dashboard .stat-titlewrap{display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}
        .doctor-dashboard .stat-label{
          font-size:11px;font-weight:800;letter-spacing:1.4px;
          text-transform:uppercase;color:#111;
          overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
        }
        .doctor-dashboard .stat-sub{
          font-size:12px;color:#666;
          overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
        }
        .doctor-dashboard .stat-value{
          font-size:24px;font-weight:800;line-height:1.1;color:#111;
          font-variant-numeric:tabular-nums;flex-shrink:0;
        }
        .doctor-dashboard .skeleton-value-sm{width:52px;height:22px;border-radius:6px}

        .doctor-dashboard .stat-graph{min-height:92px;display:flex;flex-direction:column;justify-content:flex-end}
        .doctor-dashboard .stat-graph-empty{align-items:center;justify-content:center}
        .doctor-dashboard .stat-graph-empty span{font-size:12px;color:#888}
        .doctor-dashboard .bars{
          display:flex;align-items:flex-end;gap:2px;height:64px;
          border-bottom:1px solid rgba(0,0,0,.14);
        }
        .doctor-dashboard .stat-graph.is-skeleton .bars{border-bottom-color:transparent}
        .doctor-dashboard .bar-col{flex:1;height:100%;display:flex;align-items:flex-end;min-width:0}
        .doctor-dashboard .bar{
          display:block;width:100%;border-radius:3px 3px 0 0;background:#2b2b2e;
        }
        .doctor-dashboard .bar.is-last{background:#0b5cff}
        .doctor-dashboard .bar-skel{flex:1;border-radius:3px 3px 0 0;background:rgba(0,0,0,.08)}
        .doctor-dashboard .bar-labels{display:flex;gap:2px;margin-top:7px}
        .doctor-dashboard .bar-labels span{
          flex:1;text-align:center;font-size:10px;color:#888;min-width:0;
          overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
        }
        .doctor-dashboard .bar-labels span.is-last{color:#0b5cff;font-weight:700}

        .doctor-dashboard .stat-foot{
          display:flex;justify-content:space-between;gap:10px;
          border-top:1px solid rgba(0,0,0,.07);padding-top:12px;margin-top:auto;
          font-size:11px;color:#777;
        }
        .doctor-dashboard .stat-foot span:last-child{color:#444;font-weight:600}

        .doctor-dashboard .skeleton{
          display:inline-block;
          background:linear-gradient(90deg,rgba(0,0,0,.08),rgba(0,0,0,.16),rgba(0,0,0,.08));
          background-size:200% 100%;
          animation:ddShimmer 1.2s linear infinite;
          border-radius:8px;
        }
        .doctor-dashboard .skeleton-value{width:72px;height:32px}
        .doctor-dashboard .skeleton-row{display:block;height:14px;margin:0}
        @keyframes ddShimmer{from{background-position:200% 0}to{background-position:-200% 0}}

        .doctor-dashboard .dash-grid{
          display:grid;
          grid-template-columns:repeat(2,minmax(0,1fr));
          gap:20px;
        }
        .doctor-dashboard .panel{
          background:rgba(255,255,255,.72);
          border:1px solid rgba(255,255,255,.65);
          border-radius:18px;
          padding:18px;
          box-shadow:0 10px 24px rgba(0,0,0,.1);
          min-width:0;
        }
        .doctor-dashboard .panel-wide{grid-column:1/-1}
        .doctor-dashboard .panel-head{
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:12px;
          margin-bottom:8px;
        }
        .doctor-dashboard .panel-head h2{margin:0;font-size:16px}
        .doctor-dashboard .panel-link{font-size:13px;font-weight:700;color:#0b3ea8;text-decoration:underline}
        .doctor-dashboard .empty{margin:6px 0 2px;color:#555;font-size:14px}
        .doctor-dashboard .list{list-style:none;margin:0;padding:0}
        .doctor-dashboard .list-item{
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:12px;
          padding:10px 0;
          border-top:1px solid rgba(0,0,0,.08);
        }
        .doctor-dashboard .list-item:first-child{border-top:none}
        .doctor-dashboard .list-main{display:flex;flex-direction:column;min-width:0}
        .doctor-dashboard .list-main strong{font-size:14px}
        .doctor-dashboard .muted{
          font-size:12px;
          color:#555;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap;
        }
        .doctor-dashboard .chip{
          flex-shrink:0;
          font-size:12px;
          font-weight:700;
          background:rgba(0,0,0,.08);
          border-radius:999px;
          padding:4px 10px;
        }
        .doctor-dashboard .chip-overdue{background:#e53935;color:#fff}
        .doctor-dashboard .list-skeleton{display:flex;flex-direction:column;gap:12px;padding-top:6px}

        /* 24px desktop / 16px tablet (phones get 12-14px from globals). */
        @media (max-width:1199px) and (min-width:901px){
          .doctor-dashboard{padding:16px;gap:16px}
          .doctor-dashboard .sidebar{top:16px;height:calc(100vh - 32px)}
          .doctor-dashboard .content{padding:16px}
        }
        @media (max-width:1199px){
          .doctor-dashboard .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media (max-width:900px){
          /* Global fixed hamburger (MobileSidebarControl) handles the drawer. */
          .doctor-dashboard .dash-toolbar{display:none}
          .doctor-dashboard .dash-grid{grid-template-columns:1fr}
          .doctor-dashboard .panel-wide{grid-column:auto}
        }
        @media (max-width:719px){
          /* Phones: 2 cards per row, compact (not thin/tall). !important to
             override the global <=540px single-column stats rule. */
          .doctor-dashboard .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px}
          .doctor-dashboard .stat-box{gap:10px;padding:12px;border-radius:14px}
          .doctor-dashboard .stat-icon{width:28px;height:28px;border-radius:8px}
          .doctor-dashboard .stat-icon svg{width:15px;height:15px}
          .doctor-dashboard .stat-label{font-size:10px;letter-spacing:.8px}
          .doctor-dashboard .stat-sub{display:none}
          .doctor-dashboard .stat-value{font-size:20px}
          .doctor-dashboard .stat-graph{min-height:0}
          .doctor-dashboard .bars{height:44px;gap:1px}
          .doctor-dashboard .bar-labels{gap:1px;margin-top:5px}
          .doctor-dashboard .bar-labels span{font-size:9px}
          .doctor-dashboard .stat-foot{padding-top:8px;font-size:9.5px}
        }
        @media (max-width:400px){
          .doctor-dashboard .stat-box{padding:10px;gap:8px}
          .doctor-dashboard .stat-icon{display:none}
          .doctor-dashboard .bars{gap:1px}
          .doctor-dashboard .bar-labels{gap:1px}
          .doctor-dashboard .stat-foot{font-size:9px}
        }
        @media (prefers-reduced-motion: reduce){
          .doctor-dashboard *,
          .doctor-dashboard *::before,
          .doctor-dashboard *::after{
            animation:none!important;
            transition:none!important;
          }
        }
      `}</style>

      <aside className="sidebar" id="doctor-sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="nav" aria-label="Doctor panel">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.href === "/doctor-dashboard" ? "page" : undefined}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-profile">
          <p className="sidebar-profile-name">Dr. {displayName}</p>
          <p className="sidebar-profile-email">{profile.email}</p>
          <a
            href="/profile"
            className="logout-btn"
            style={{ display: "block", textAlign: "center", textDecoration: "none", background: "rgba(0,0,0,.85)", marginBottom: 8 }}
          >
            My Profile
          </a>
          <a
            href="/change-password"
            className="logout-btn"
            style={{ display: "block", textAlign: "center", textDecoration: "none", background: "rgba(0,0,0,.85)", marginBottom: 8 }}
          >
            Change Password
          </a>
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
            aria-controls="doctor-sidebar"
            onClick={() => setSidebarCollapsed((v) => !v)}
          >
            <span className="hamburger" aria-hidden="true">
              <span className="hamburger-bar" />
              <span className="hamburger-bar" />
              <span className="hamburger-bar" />
            </span>
          </button>
          <NotificationBell />
        </div>

        <section className="content" aria-busy={loading}>
          {error && (
            <div className="alert" role="alert">
              <span>{error}</span>
              <button
                type="button"
                className="retry-btn"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                Retry
              </button>
            </div>
          )}

          <div className="quick-actions" aria-label="Quick actions">
            {QUICK_ACTIONS.map((action) => (
              <Link key={action.label} href={action.href} className="quick-action">
                <span aria-hidden="true">{action.icon}</span>
                {action.label}
              </Link>
            ))}
          </div>

          <div className="stats-grid">
            {kpis.map((kpi) => (
              <StatCard
                key={kpi.label}
                label={kpi.label}
                icon={kpi.icon}
                href={kpi.href}
                value={kpi.value}
                sub={kpi.sub}
                series={kpi.series}
                seriesLabels={data?.series_labels ?? []}
                loading={loading}
                error={error}
              />
            ))}
          </div>

          <div className="dash-grid">
            <section className="panel panel-wide" aria-labelledby="queue-title">
              <header className="panel-head">
                <h2 id="queue-title">Today&apos;s queue</h2>
                <Link href="/doctor/visits" className="panel-link">
                  View all
                </Link>
              </header>
              {loading ? (
                <ListSkeleton />
              ) : error ? (
                <p className="empty">Data unavailable.</p>
              ) : data && data.today_queue && data.today_queue.length > 0 ? (
                <ul className="list">
                  {data.today_queue.map((v: any) => {
                    const chipStyle =
                      v.status === "Discharged"
                        ? { background: "rgba(19,115,51,.12)", color: "#137333" }
                        : v.status === "Ready for discharge"
                          ? { background: "rgba(255,152,0,.15)", color: "#b25f00" }
                          : v.status === "Admitted"
                            ? { background: "rgba(229,57,53,.12)", color: "#c62828" }
                            : { background: "rgba(11,92,255,.12)", color: "#0b5cff" };
                    return (
                      <li key={v.id} className="list-item">
                        <div className="list-main">
                          <strong>{v.patient_name || "Patient"}</strong>
                          <span className="muted">
                            {v.visit_type || "Visit"}
                            {v.started_at || v.visit_date ? ` · ${formatDateTime(v.started_at || v.visit_date)}` : ""}
                            {v.room ? ` · ${v.room}` : ""}
                            {v.location ? ` · ${v.location}` : ""}
                          </span>
                        </div>
                        <span className="chip" style={chipStyle}>
                          {v.priority} · {v.status}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="empty">No visits scheduled for today.</p>
              )}
            </section>

            <section className="panel" aria-labelledby="upcoming-title">
              <header className="panel-head">
                <h2 id="upcoming-title">Upcoming appointments</h2>
                <Link href="/appointments" className="panel-link">
                  View all
                </Link>
              </header>
              {loading ? (
                <ListSkeleton />
              ) : error ? (
                <p className="empty">Data unavailable.</p>
              ) : data && data.upcoming_appointments.length > 0 ? (
                <ul className="list">
                  {data.upcoming_appointments.map((a) => (
                    <li key={a.id} className="list-item">
                      <div className="list-main">
                        <strong>{a.patient_name || "Patient"}</strong>
                        <span className="muted">{a.reason || "General check-up"}</span>
                      </div>
                      <span className="chip">{formatDateTime(a.date)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty">No upcoming appointments scheduled.</p>
              )}
            </section>

            <section className="panel" aria-labelledby="recent-title">
              <header className="panel-head">
                <h2 id="recent-title">Recent visits</h2>
                <Link href="/doctor/visits" className="panel-link">
                  View all
                </Link>
              </header>
              {loading ? (
                <ListSkeleton />
              ) : error ? (
                <p className="empty">Data unavailable.</p>
              ) : data && data.recent_visits.length > 0 ? (
                <ul className="list">
                  {data.recent_visits.map((v) => (
                    <li key={v.id} className="list-item">
                      <div className="list-main">
                        <strong>{v.patient_name || "Patient"}</strong>
                        <span className="muted">{formatDateTime(v.visit_date)}</span>
                      </div>
                      <span className="chip">{v.visit_type}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty">No visits recorded yet.</p>
              )}
            </section>

            <section className="panel panel-wide" aria-labelledby="followups-title">
              <header className="panel-head">
                <h2 id="followups-title">Follow-ups due</h2>
                <Link href="/doctor/treatments" className="panel-link">
                  View treatments
                </Link>
              </header>
              {loading ? (
                <ListSkeleton />
              ) : error ? (
                <p className="empty">Data unavailable.</p>
              ) : data && data.follow_ups.length > 0 ? (
                <ul className="list">
                  {data.follow_ups.map((f) => {
                    const due = parseDay(f.follow_up_date);
                    const overdue = !!due && due < startOfToday;
                    return (
                      <li key={f.id} className="list-item">
                        <div className="list-main">
                          <strong>{f.patient_name || "Patient"}</strong>
                          <span className="muted">{f.diagnosis || "Follow-up"}</span>
                        </div>
                        <span className={`chip ${overdue ? "chip-overdue" : ""}`}>
                          {overdue ? "Overdue · " : "Due "}
                          {formatDay(f.follow_up_date)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="empty">No follow-ups scheduled.</p>
              )}
            </section>
          </div>
        </section>
      </main>
    </div>
  );
}
