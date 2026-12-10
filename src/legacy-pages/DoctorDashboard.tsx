"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import SidebarBrand from "@/components/SidebarBrand";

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
  visit_status: string;
};

type FollowUp = {
  id: number;
  patient_name: string;
  diagnosis: string;
  follow_up_date: string | null;
};

type DashboardData = {
  // null means "unknown" and renders as an em dash, never as a fake zero.
  patients_count: number | null;
  appointments_count: number | null;
  receipts_count: number | null;
  receipts_total: number | null;
  upcoming_appointments: UpcomingAppointment[];
  recent_visits: RecentVisit[];
  follow_ups: FollowUp[];
};

function toCountOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/doctor-dashboard" },
  { label: "Overview", href: "/overview" },
  { label: "Patients", href: "/patients" },
  { label: "Appointments", href: "/appointments" },
  { label: "Clients", href: "/clients" },
  { label: "Visits", href: "/visits" },
  { label: "Treatments", href: "/treatments" },
  { label: "Allergies", href: "/allergies" },
  { label: "Vitals", href: "/vitals" },
  { label: "Medical Notes", href: "/medical-notes" },
  { label: "Medications", href: "/medications" },
  { label: "Documents", href: "/documents" },
  { label: "Receipts", href: "/receipts" },
];

const QUICK_ACTIONS = [
  { label: "Add Patient", icon: "🐶", href: "/patients" },
  { label: "New Appointment", icon: "📅", href: "/appointments" },
  { label: "New Visit", icon: "🩺", href: "/visits" },
  { label: "New Receipt", icon: "🧾", href: "/receipts" },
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

// The heartbeat stat card: pulsing ring + ECG wave + count-up, as on the
// original dashboard. Speed reacts to the value, but stays in a calm range.
function HeartbeatStat({
  label,
  icon,
  href,
  value,
  sub,
  loading,
  error,
}: {
  label: string;
  icon: string;
  href: string;
  value: number | null | undefined;
  sub: string;
  loading: boolean;
  error: string;
}) {
  const [display, setDisplay] = useState(0);
  const numericValue = !loading && !error && value !== null && value !== undefined ? value : null;

  useEffect(() => {
    if (numericValue === null) {
      setDisplay(0);
      return;
    }
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setDisplay(numericValue);
      return;
    }
    let frame = 0;
    const duration = 800;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(numericValue * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else setDisplay(numericValue);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [numericValue]);

  // 55-100 BPM mapped logarithmically from the count, so big revenue totals
  // do not turn the cards into a strobe.
  const magnitude = numericValue && numericValue > 0 ? numericValue : 1;
  const bpm = Math.min(
    100,
    Math.max(55, (Math.log10(magnitude + 1) / Math.log10(1000)) * 60 + 50)
  );
  const beatSpeed = `${60 / bpm}s`;

  const ariaLabel =
    numericValue !== null
      ? `${label}: ${formatStat(numericValue)}. ${sub}`
      : `${label}. ${sub}`;

  return (
    <Link
      href={href}
      className="stat-box"
      style={{ "--beat-speed": beatSpeed } as React.CSSProperties}
      aria-label={ariaLabel}
    >
      <div className="stat-head">
        <span className="stat-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="stat-label">{label}</span>
      </div>

      <div className="heart" aria-hidden="true">
        <div className="heart-circle">
          {loading ? (
            <span className="skeleton skeleton-value" />
          ) : numericValue !== null ? (
            <span className="heart-value">{formatStat(display)}</span>
          ) : (
            <span className="heart-value">—</span>
          )}
        </div>
      </div>

      <div className="wave" aria-hidden="true">
        <svg viewBox="0 0 300 40" preserveAspectRatio="none">
          <path
            className="ecg"
            d="M0 20 L30 20 L40 10 L50 30 L60 20 L90 20 L100 10 L110 30 L120 20 L300 20"
          />
        </svg>
      </div>

      <span className="stat-sub">{sub}</span>
    </Link>
  );
}

export default function DoctorDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState({ username: "Doctor", email: "" });
  const profileRef = useRef<HTMLDivElement | null>(null);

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
          upcoming_appointments: Array.isArray(d.upcoming_appointments) ? d.upcoming_appointments : [],
          recent_visits: Array.isArray(d.recent_visits) ? d.recent_visits : [],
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

  // Close the profile menu on outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    []
  );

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
      icon: "🐶",
      href: "/patients",
      value: data?.patients_count,
      sub: "Registered pets",
    },
    {
      label: "Appointments",
      icon: "📅",
      href: "/appointments",
      value: data?.appointments_count,
      sub: "Booked visits",
    },
    {
      label: "Receipts",
      icon: "🧾",
      href: "/receipts",
      value: data?.receipts_count,
      sub: "Issued to clients",
    },
    {
      label: "Revenue",
      icon: "💰",
      href: "/receipts",
      value: data?.receipts_total,
      sub: "Total billed",
    },
  ];

  return (
    <div className="layout doctor-dashboard">
      <style>{`
        .doctor-dashboard{
          --glass-bg: rgba(255,255,255,.72);
          --glass-shadow: 0 18px 40px rgba(0,0,0,.18);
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
          display:block;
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

        .doctor-dashboard .topbar{
          background:var(--glass-bg);
          backdrop-filter:blur(14px);
          box-shadow:var(--glass-shadow);
          border-radius:18px;
          padding:18px 22px;
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:16px;
          flex-wrap:wrap;
          position:relative;
          z-index:1000;
        }
        .doctor-dashboard .topbar h1{margin:0;font-size:22px;line-height:1.25}
        .doctor-dashboard .topbar .sub{margin:4px 0 0;font-size:13px;color:#444}

        .doctor-dashboard .profile{position:relative}
        .doctor-dashboard .profile-btn{
          display:flex;
          align-items:center;
          gap:8px;
          padding:8px 14px;
          border-radius:999px;
          background:rgba(255,255,255,.55)!important;
          border:1px solid rgba(0,0,0,.15)!important;
          color:#111!important;
          font-weight:700;
          font-size:14px;
          cursor:pointer;
        }
        .doctor-dashboard .profile-btn:hover{
          background:rgba(0,0,0,.85)!important;
          border-color:rgba(0,0,0,.85)!important;
          color:#fff!important;
        }
        .doctor-dashboard .profile-menu{
          position:absolute;
          right:0;
          top:calc(100% + 10px);
          width:260px;
          background:var(--glass-bg);
          backdrop-filter:blur(14px);
          box-shadow:var(--glass-shadow);
          border-radius:16px;
          padding:14px;
          display:none;
          z-index:9999;
        }
        .doctor-dashboard .profile-menu.show{display:block}
        .doctor-dashboard .profile-menu p{margin:0 0 10px;font-size:14px;overflow-wrap:anywhere}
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
          background:rgba(0,0,0,.88);
          color:#fff;
          text-decoration:none;
          font-weight:700;
          font-size:14px;
          transition:transform .16s ease,background .16s ease;
        }
        .doctor-dashboard .quick-action:hover{transform:translateY(-2px);background:#111}

        .doctor-dashboard .stats-grid{
          display:grid;
          grid-template-columns:repeat(4,minmax(0,1fr));
          gap:16px;
        }
        .doctor-dashboard .stat-box{
          display:flex;
          flex-direction:column;
          gap:8px;
          background:rgba(255,255,255,.72);
          border:1px solid rgba(255,255,255,.65);
          border-radius:16px;
          padding:18px;
          box-shadow:0 10px 24px rgba(0,0,0,.1);
          text-decoration:none;
          color:inherit;
          text-align:center;
          transition:transform .16s ease,box-shadow .16s ease;
        }
        .doctor-dashboard .stat-box:hover{
          transform:translateY(-3px);
          box-shadow:0 14px 28px rgba(0,0,0,.16);
        }
        .doctor-dashboard .stat-head{display:flex;align-items:center;gap:10px;text-align:left}
        .doctor-dashboard .stat-icon{
          width:38px;
          height:38px;
          border-radius:12px;
          background:#111;
          color:#fff;
          display:grid;
          place-items:center;
          font-size:18px;
          flex-shrink:0;
        }
        .doctor-dashboard .stat-label{
          font-size:12px;
          font-weight:800;
          letter-spacing:.8px;
          text-transform:uppercase;
          color:#333;
        }
        .doctor-dashboard .heart{display:flex;justify-content:center;padding:10px 0 0}
        .doctor-dashboard .heart-circle{
          position:relative;
          width:120px;
          height:120px;
          border-radius:50%;
          background:#fff;
          display:flex;
          align-items:center;
          justify-content:center;
          box-shadow:inset 0 0 0 1px rgba(0,0,0,.06);
          animation:ddBeat var(--beat-speed,1.1s) infinite ease-in-out;
        }
        .doctor-dashboard .heart-circle::before{
          content:"";
          position:absolute;
          inset:-10px;
          border-radius:50%;
          border:3px solid rgba(229,57,53,.6);
          filter:drop-shadow(0 0 6px rgba(229,57,53,.75));
          animation:ddPulse var(--beat-speed,1.1s) infinite;
        }
        .doctor-dashboard .heart-value{
          font-size:clamp(16px,1.7vw,26px);
          font-weight:800;
          letter-spacing:-.5px;
          line-height:1;
          max-width:102px;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap;
        }
        .doctor-dashboard .heart-circle .skeleton-value{width:56px;height:22px}
        .doctor-dashboard .wave{margin:4px auto 0;width:100%;max-width:220px;height:34px;overflow:hidden}
        .doctor-dashboard .wave svg{display:block;width:200%;height:34px}
        .doctor-dashboard .ecg{
          fill:none;
          stroke:#e53935;
          stroke-width:3;
          stroke-linejoin:round;
          stroke-dasharray:240;
          filter:drop-shadow(0 0 5px rgba(229,57,53,.65));
          animation:ddEcgMove var(--beat-speed,1.1s) linear infinite;
        }
        @keyframes ddBeat{
          0%{transform:scale(1)}
          30%{transform:scale(1.06)}
          60%{transform:scale(.97)}
          100%{transform:scale(1)}
        }
        @keyframes ddPulse{
          0%{opacity:.75;transform:scale(.92)}
          70%{opacity:0;transform:scale(1.22)}
          100%{opacity:0}
        }
        @keyframes ddEcgMove{
          from{stroke-dashoffset:0}
          to{stroke-dashoffset:-240}
        }
        .doctor-dashboard .stat-sub{font-size:13px;color:#555}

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
          .doctor-dashboard .topbar{padding:16px}
        }
        @media (max-width:1199px){
          .doctor-dashboard .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media (max-width:900px){
          .doctor-dashboard .dash-grid{grid-template-columns:1fr}
          .doctor-dashboard .panel-wide{grid-column:auto}
        }
        @media (max-width:719px){
          .doctor-dashboard .stats-grid{grid-template-columns:1fr}
          .doctor-dashboard .heart-circle{width:96px;height:96px}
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

      <aside className="sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel🩺</h2>
        <nav className="nav" aria-label="Doctor panel">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.href === "/doctor-dashboard" ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>
              {greeting}, Dr. {displayName}
            </h1>
            <p className="sub">{todayLabel} · Here&apos;s what&apos;s happening at the clinic.</p>
          </div>

          <div className="profile" ref={profileRef}>
            <button
              type="button"
              className="profile-btn"
              id="profileBtn"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls="doctor-profile-menu"
              onClick={() => setMenuOpen((v) => !v)}
            >
              Dr. {displayName} ▼
            </button>

            <div
              className={`profile-menu ${menuOpen ? "show" : ""}`}
              id="doctor-profile-menu"
            >
              <p>
                <strong>{displayName}</strong>
              </p>
              <p>Email: {profile.email}</p>
              <button type="button" className="logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
        </header>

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
              <HeartbeatStat
                key={kpi.label}
                label={kpi.label}
                icon={kpi.icon}
                href={kpi.href}
                value={kpi.value}
                sub={kpi.sub}
                loading={loading}
                error={error}
              />
            ))}
          </div>

          <div className="dash-grid">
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
                <Link href="/visits" className="panel-link">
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
                      <span className="chip">{v.visit_status}</span>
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
                <Link href="/treatments" className="panel-link">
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
