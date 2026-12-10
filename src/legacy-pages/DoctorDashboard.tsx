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

// Premium clinical monitor card: dark tile, white circle with a pulsing red
// ring, animated ECG graph strip and a count-up (0 -> value). Beat speed
// reacts to the value (55-100 BPM, capped so revenue does not strobe).
function HeartbeatStat({
  label,
  icon,
  href,
  value,
  sub,
  loading,
  error,
  delay = 0,
}: {
  label: string;
  icon: React.ReactNode;
  href: string;
  value: number | null | undefined;
  sub: string;
  loading: boolean;
  error: string;
  delay?: number;
}) {
  const [display, setDisplay] = useState(0);
  const numericValue = !loading && !error && value !== null && value !== undefined ? value : null;
  const status = loading ? "loading" : error ? "error" : numericValue === null ? "empty" : "ready";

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
    const duration = 950;
    const startedAt = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(numericValue * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else setDisplay(numericValue);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [numericValue, delay]);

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
      ? `${label}: ${formatStat(numericValue)}. ${sub}. Pulse ${Math.round(bpm)} BPM.`
      : `${label} unavailable. ${sub}`;

  const liveLabel =
    status === "ready" ? "LIVE" : status === "loading" ? "SYNC" : status === "error" ? "NO DATA" : "EMPTY";

  const footLabel =
    status === "ready"
      ? "Total recorded"
      : status === "loading"
        ? "Syncing"
        : status === "error"
          ? "Data unavailable"
          : "No records yet";

  const ecgPath =
    "M0 34 H30 L40 34 48 16 56 48 64 34 H96 L106 34 114 12 122 52 130 34 H162 L172 34 180 18 188 46 196 34 H228 L238 34 246 12 254 52 262 34 H294 L304 34 312 20 320 34";

  return (
    <Link
      href={href}
      className="stat-box"
      data-state={status}
      style={{ "--beat-speed": beatSpeed } as React.CSSProperties}
      aria-label={ariaLabel}
    >
      <span className="stat-sheen" aria-hidden="true" />

      <div className="stat-head">
        <span className="stat-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="stat-titlewrap">
          <span className="stat-label">{label}</span>
          <span className="stat-sub">{sub}</span>
        </span>
        <span className={`stat-live is-${status}`} aria-hidden="true">
          <span className="stat-live-dot" />
          {liveLabel}
        </span>
      </div>

      <div className="heart" aria-hidden="true">
        <span className="heart-wrap">
          <span className="heart-orbit" />
          <span className="heart-circle">
            {loading ? (
              <span className="skeleton skeleton-value" />
            ) : numericValue !== null ? (
              <span className="heart-value">{formatStat(display)}</span>
            ) : (
              <span className="heart-value heart-value-empty">—</span>
            )}
          </span>
        </span>
      </div>

      <div className="ecg-graph" aria-hidden="true">
        <span className="ecg-lead">LEAD II</span>
        <span className="ecg-bpm">
          {numericValue !== null ? Math.round(bpm) : "--"}
          <small>BPM</small>
        </span>
        <svg viewBox="0 0 320 64" preserveAspectRatio="none" focusable="false">
          <path className="ecg-baseline" d="M0 34 H320" vectorEffect="non-scaling-stroke" />
          <path className="ecg-area" d={`${ecgPath} L320 64 L0 64 Z`} />
          <path
            className="ecg"
            d={ecgPath}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="ecg-scan" />
      </div>

      <div className="stat-foot" aria-hidden="true">
        <span>{footLabel}</span>
        <span className="stat-cta">
          Open <span className="stat-arrow">→</span>
        </span>
      </div>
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
      icon: <PawIcon />,
      href: "/patients",
      value: data?.patients_count,
      sub: "Registered pets",
    },
    {
      label: "Appointments",
      icon: <CalendarIcon />,
      href: "/appointments",
      value: data?.appointments_count,
      sub: "Booked visits",
    },
    {
      label: "Receipts",
      icon: <ReceiptIcon />,
      href: "/receipts",
      value: data?.receipts_count,
      sub: "Issued to clients",
    },
    {
      label: "Revenue",
      icon: <BanknoteIcon />,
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

        .doctor-dashboard .stats-title{
          display:flex;
          align-items:flex-end;
          justify-content:space-between;
          gap:16px;
          flex-wrap:wrap;
        }
        .doctor-dashboard .stats-title-main{display:flex;gap:12px;align-items:flex-start}
        .doctor-dashboard .stats-title-mark{
          width:4px;height:36px;border-radius:999px;
          background:linear-gradient(#ff3b30,#6d0d08);
          margin-top:2px;flex-shrink:0;
        }
        .doctor-dashboard .stats-title h2{
          margin:0;font-size:15px;font-weight:800;letter-spacing:2.2px;
          text-transform:uppercase;color:#111;
        }
        .doctor-dashboard .stats-title p{margin:3px 0 0;font-size:12.5px;color:#555}
        .doctor-dashboard .stats-title-chip{
          font-size:9.5px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;
          color:#a1140d;border:1px solid rgba(229,57,53,.35);
          background:rgba(229,57,53,.08);border-radius:999px;padding:6px 11px;
        }

        .doctor-dashboard .stats-grid{
          display:grid;
          grid-template-columns:repeat(4,minmax(0,1fr));
          gap:20px;
        }
        .doctor-dashboard .stat-box{
          position:relative;
          overflow:hidden;
          display:flex;
          flex-direction:column;
          background:
            radial-gradient(320px 180px at 85% -20%,rgba(229,57,53,.38),transparent 60%),
            radial-gradient(260px 210px at -10% 110%,rgba(229,57,53,.14),transparent 55%),
            linear-gradient(165deg,#17171b 0%,#0a0a0c 52%,#121216 100%);
          border:1px solid rgba(255,255,255,.13);
          border-radius:20px;
          padding:20px 20px 14px;
          box-shadow:0 22px 44px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.08);
          text-decoration:none;
          color:#fff;
          transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease;
        }
        .doctor-dashboard .stat-box::before{
          content:"";
          position:absolute;top:0;left:20px;right:20px;height:2px;
          background:linear-gradient(90deg,transparent,#ff3b30,transparent);
          opacity:.85;z-index:2;
        }
        .doctor-dashboard .stat-box>*{position:relative;z-index:1}
        .doctor-dashboard .stat-box>.stat-sheen{
          position:absolute;top:-25%;bottom:-25%;left:0;width:45%;z-index:0;
          background:linear-gradient(105deg,transparent,rgba(255,255,255,.09),transparent);
          transform:skewX(-18deg) translateX(-180%);
          transition:transform .7s ease;pointer-events:none;
        }
        .doctor-dashboard .stat-box:hover{
          transform:translateY(-4px);
          border-color:rgba(255,92,82,.55);
          box-shadow:0 28px 52px rgba(0,0,0,.45),0 0 0 1px rgba(229,57,53,.18),inset 0 1px 0 rgba(255,255,255,.1);
        }
        .doctor-dashboard .stat-box:hover>.stat-sheen{transform:skewX(-18deg) translateX(430%)}
        .doctor-dashboard .stat-box:focus-visible{outline:3px solid #ff3b30;outline-offset:3px}
        .doctor-dashboard .stat-box[data-state="error"]{border-color:rgba(255,92,82,.6)}
        .doctor-dashboard .stat-box[data-state="loading"] .ecg-graph,
        .doctor-dashboard .stat-box[data-state="error"] .ecg-graph{opacity:.45}

        .doctor-dashboard .stat-head{display:flex;align-items:center;gap:12px}
        .doctor-dashboard .stat-icon{
          width:44px;height:44px;border-radius:14px;flex-shrink:0;
          display:grid;place-items:center;color:#ff5a52;
          background:linear-gradient(160deg,rgba(229,57,53,.3),rgba(229,57,53,.07));
          border:1px solid rgba(255,92,82,.45);
          box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 8px 18px rgba(0,0,0,.35);
        }
        .doctor-dashboard .stat-icon svg{display:block}
        .doctor-dashboard .stat-titlewrap{
          display:flex;flex-direction:column;gap:2px;min-width:0;margin-right:auto;
        }
        .doctor-dashboard .stat-label{
          font-size:12px;font-weight:800;letter-spacing:1.8px;
          text-transform:uppercase;color:#fff;
        }
        .doctor-dashboard .stat-sub{
          font-size:12px;color:#9c9ca6;
          overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
        }
        .doctor-dashboard .stat-live{
          display:inline-flex;align-items:center;gap:6px;flex-shrink:0;
          font-size:9px;font-weight:800;letter-spacing:1.6px;color:#ff8a80;
          border:1px solid rgba(255,92,82,.4);background:rgba(229,57,53,.12);
          border-radius:999px;padding:5px 9px;
        }
        .doctor-dashboard .stat-live-dot{
          width:6px;height:6px;border-radius:50%;background:#ff3b30;
          animation:ddLiveDot var(--beat-speed,1.1s) ease-out infinite;
        }
        .doctor-dashboard .stat-live.is-loading,
        .doctor-dashboard .stat-live.is-error,
        .doctor-dashboard .stat-live.is-empty{
          color:#a8a8b2;border-color:rgba(255,255,255,.16);background:rgba(255,255,255,.05);
        }
        .doctor-dashboard .stat-live.is-loading .stat-live-dot,
        .doctor-dashboard .stat-live.is-error .stat-live-dot,
        .doctor-dashboard .stat-live.is-empty .stat-live-dot{
          background:#8b8b94;animation:none;
        }
        @keyframes ddLiveDot{
          0%{box-shadow:0 0 0 0 rgba(255,59,48,.5)}
          70%{box-shadow:0 0 0 7px rgba(255,59,48,0)}
          100%{box-shadow:0 0 0 0 rgba(255,59,48,0)}
        }
        .doctor-dashboard .heart{display:flex;justify-content:center;padding:24px 0 6px}
        .doctor-dashboard .heart-wrap{position:relative;display:block}
        .doctor-dashboard .heart-orbit{
          position:absolute;inset:-15px;border-radius:50%;
          border:1px dashed rgba(255,255,255,.22);
          animation:ddSpin 26s linear infinite;
        }
        .doctor-dashboard .heart-orbit::before{
          content:"";position:absolute;top:-3px;left:50%;
          width:6px;height:6px;margin-left:-3px;border-radius:50%;
          background:#ff3b30;box-shadow:0 0 8px rgba(255,59,48,.9);
        }
        @keyframes ddSpin{to{transform:rotate(360deg)}}
        .doctor-dashboard .heart-circle{
          position:relative;
          width:124px;height:124px;
          border-radius:50%;
          background:radial-gradient(circle at 32% 28%,#ffffff,#e9e9ee 74%);
          border:1px solid rgba(255,255,255,.7);
          display:flex;align-items:center;justify-content:center;
          box-shadow:0 20px 38px rgba(0,0,0,.55),inset 0 -10px 18px rgba(0,0,0,.1),inset 0 2px 3px #fff;
          animation:ddBeat var(--beat-speed,1.1s) infinite ease-in-out;
        }
        .doctor-dashboard .heart-circle::before{
          content:"";
          position:absolute;inset:-9px;border-radius:50%;
          border:2px solid rgba(255,59,48,.75);
          filter:drop-shadow(0 0 7px rgba(255,59,48,.8));
          animation:ddPulse var(--beat-speed,1.1s) infinite;
        }
        .doctor-dashboard .heart-circle::after{
          content:"";
          position:absolute;inset:7px;border-radius:50%;
          border:1px solid rgba(0,0,0,.08);pointer-events:none;
        }
        .doctor-dashboard .heart-value{
          color:#0b0b0d;
          font-size:clamp(17px,1.8vw,28px);
          font-weight:800;letter-spacing:-.5px;line-height:1;
          font-variant-numeric:tabular-nums;
          max-width:104px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
        }
        .doctor-dashboard .heart-value-empty{color:#8b8b94}
        .doctor-dashboard .heart-circle .skeleton-value{width:56px;height:22px}

        .doctor-dashboard .ecg-graph{
          position:relative;margin:16px -20px 0;height:74px;overflow:hidden;
          border-top:1px solid rgba(255,255,255,.09);
          background:
            linear-gradient(rgba(255,255,255,.055) 1px,transparent 1px),
            linear-gradient(90deg,rgba(255,255,255,.055) 1px,transparent 1px),
            linear-gradient(180deg,rgba(255,255,255,.025),rgba(0,0,0,.25));
          background-size:22px 18px,22px 18px,100% 100%;
        }
        .doctor-dashboard .ecg-graph svg{
          position:absolute;inset:16px 0 4px;width:100%;height:calc(100% - 20px);
          overflow:visible;
        }
        .doctor-dashboard .ecg-lead{
          position:absolute;top:8px;left:14px;z-index:2;
          font-size:8.5px;font-weight:800;letter-spacing:2px;color:rgba(255,255,255,.42);
        }
        .doctor-dashboard .ecg-bpm{
          position:absolute;top:5px;right:14px;z-index:2;
          font-size:15px;font-weight:800;color:#ff5147;letter-spacing:.4px;
          font-variant-numeric:tabular-nums;
        }
        .doctor-dashboard .ecg-bpm small{
          font-size:8px;font-weight:800;letter-spacing:1.4px;margin-left:4px;
          color:rgba(255,138,128,.85);
        }
        .doctor-dashboard .ecg-scan{
          position:absolute;top:0;bottom:0;left:0;width:26%;z-index:1;pointer-events:none;
          background:linear-gradient(90deg,transparent,rgba(255,59,48,.14),transparent);
          transform:translateX(-120%);
          animation:ddScan var(--beat-speed,1.1s) linear infinite;
        }
        @keyframes ddScan{
          from{transform:translateX(-120%)}
          to{transform:translateX(470%)}
        }
        .doctor-dashboard .ecg-area{fill:rgba(229,57,53,.13)}
        .doctor-dashboard .ecg-baseline{
          fill:none;stroke:rgba(255,255,255,.14);stroke-width:1;stroke-dasharray:2 6;
        }
        .doctor-dashboard .ecg{
          fill:none;stroke:#ff3b30;stroke-width:2.6;
          stroke-dasharray:240;
          filter:drop-shadow(0 0 5px rgba(255,59,48,.7));
          animation:ddEcgMove var(--beat-speed,1.1s) linear infinite;
        }
        .doctor-dashboard .stat-box:hover .ecg{stroke:#ff6a61}
        @keyframes ddBeat{
          0%{transform:scale(1)}
          30%{transform:scale(1.05)}
          60%{transform:scale(.98)}
          100%{transform:scale(1)}
        }
        @keyframes ddPulse{
          0%{opacity:.8;transform:scale(.93)}
          70%{opacity:0;transform:scale(1.2)}
          100%{opacity:0}
        }
        @keyframes ddEcgMove{
          from{stroke-dashoffset:0}
          to{stroke-dashoffset:-240}
        }

        .doctor-dashboard .stat-foot{
          display:flex;align-items:center;justify-content:space-between;gap:12px;
          margin-top:12px;
          font-size:9.5px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;
          color:#8e8e98;
        }
        .doctor-dashboard .stat-cta{color:#ff6a61;display:inline-flex;align-items:center;gap:6px}
        .doctor-dashboard .stat-arrow{
          display:inline-block;transition:transform .18s ease;
        }
        .doctor-dashboard .stat-box:hover .stat-arrow{transform:translateX(3px)}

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
          .doctor-dashboard .stat-box{padding:18px 16px 12px}
          .doctor-dashboard .ecg-graph{margin-left:-16px;margin-right:-16px}
          .doctor-dashboard .heart-circle{width:96px;height:96px}
          .doctor-dashboard .heart-value{max-width:82px;font-size:20px}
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

          <div className="stats-title">
            <div className="stats-title-main">
              <span className="stats-title-mark" aria-hidden="true" />
              <div>
                <h2>Clinic pulse</h2>
                <p>Live operational totals — select a card to open the module.</p>
              </div>
            </div>
            <span className="stats-title-chip" aria-hidden="true">
              Real-time overview
            </span>
          </div>

          <div className="stats-grid">
            {kpis.map((kpi, index) => (
              <HeartbeatStat
                key={kpi.label}
                label={kpi.label}
                icon={kpi.icon}
                href={kpi.href}
                value={kpi.value}
                sub={kpi.sub}
                loading={loading}
                error={error}
                delay={index * 130}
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
