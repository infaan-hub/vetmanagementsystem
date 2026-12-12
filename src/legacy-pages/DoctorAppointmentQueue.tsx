"use client";

import React, { useEffect, useMemo, useState } from "react";
import API from "@/lib/api";
import { confirmDialog } from "@/lib/confirm";
import { crudThemeStyles } from "@/styles/crudThemeStyles";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";

// Doctor appointment queue (/doctor/appointment/): appointments booked by
// customers arrive as Pending. Accepting one confirms it (Scheduled), puts
// the patient into that day's queue, and notifies the customer of their
// queue number and meeting time.
export default function DoctorAppointmentQueue() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const [pending, setPending] = useState<any[]>([]);
  const [scheduled, setScheduled] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  function toList(data: any) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  }

  function byDate(a: any, b: any) {
    const da = String(a.date || "");
    const db = String(b.date || "");
    if (da !== db) return da.localeCompare(db);
    return Number(a.id || 0) - Number(b.id || 0);
  }

  function fmt(v: any) {
    return v ? String(v).replace("T", " ").slice(0, 16) : "";
  }

  async function loadAppointments() {
    try {
      const [pRes, sRes] = await Promise.all([
        API.get("/appointments/?status=Pending&limit=200"),
        API.get("/appointments/?status=Scheduled&limit=200"),
      ]);
      setPending(toList(pRes.data).sort(byDate));
      setScheduled(toList(sRes.data).sort(byDate));
    } catch (err) {
      console.error(err);
      setStatus("Could not load appointments");
    }
  }

  useEffect(() => {
    loadAppointments();
  }, []);

  const matches = (a: any) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return [a.patient_name, a.customer_name, a.customer_phone, a.reason, a.date]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  };

  const todayKey = new Date().toISOString().slice(0, 10);
  const pendingList = useMemo(() => pending.filter(matches), [pending, searchTerm]);
  const upcoming = useMemo(
    () => scheduled.filter((a) => String(a.date || "").slice(0, 10) >= todayKey && matches(a)),
    [scheduled, searchTerm, todayKey]
  );

  async function handleAccept(a: any) {
    try {
      const res = await API.patch(`/appointments/${a.id}/`, { status: "Scheduled" });
      const q = res.data?.queue_position ? ` — Queue #${res.data.queue_position}` : "";
      setStatus(`Appointment accepted for ${a.patient_name || "patient"}${q}. Meeting time: ${fmt(res.data?.date || a.date)}`);
      await loadAppointments();
    } catch (err: any) {
      console.error(err);
      setStatus(err?.response?.data?.detail || "Failed to accept appointment");
    }
  }

  async function handleCancel(a: any) {
    if (!(await confirmDialog("Cancel this appointment?", "Cancel appointment"))) return;
    try {
      await API.patch(`/appointments/${a.id}/`, { status: "Cancelled" });
      setStatus("Appointment cancelled");
      await loadAppointments();
    } catch (err: any) {
      console.error(err);
      setStatus(err?.response?.data?.detail || "Failed to cancel appointment");
    }
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <style>{`
        .queue-list.crud-list{grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
        .queue-card.crud-record-card{
          margin:0;padding:0;min-width:0;overflow:hidden;display:flex;flex-direction:column;
          border:1px solid rgba(17,17,17,.09);border-radius:18px;
          background:linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,255,255,.78));
          box-shadow:0 12px 30px rgba(17,17,17,.14);
        }
        .queue-card__head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(17,17,17,.07)}
        .queue-card--pending .queue-card__head{background:#fbf0d3}
        .queue-card--scheduled .queue-card__head{background:#e2f5e9}
        .queue-card__status{padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.02em;background:rgba(17,17,17,.14);color:#111;white-space:nowrap}
        .queue-card--pending .queue-card__status{background:#f7e3ae;color:#7a5200}
        .queue-card--scheduled .queue-card__status{background:#cdeedd;color:#0d5c34}
        .queue-card__queue{font-size:11px;font-weight:800;background:#111;color:#fff;padding:3px 9px;border-radius:999px;white-space:nowrap}
        .queue-card__body{flex:1;display:flex;flex-direction:column;gap:5px;padding:12px}
        .queue-card__name{font-size:16px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .queue-card__line{color:#444;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .queue-card__when{font-weight:800;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .queue-card__actions{margin-top:auto;padding-top:8px;display:flex;flex-wrap:wrap;gap:8px}
        .queue-card .queue-card__actions button,.queue-card .queue-card__actions a{width:auto;flex:1 1 42%;min-height:36px;display:inline-flex;align-items:center;justify-content:center;padding:8px 6px;font-size:12px;font-weight:700;text-align:center;text-decoration:none}
        .queue-card .queue-card__actions .span2{flex-basis:100%}
        @media (max-width: 640px){
          .crud-panel{padding:12px}
          .queue-list.crud-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
          .queue-card.crud-record-card{border-radius:16px}
          .queue-card__head{padding:8px 10px}
          .queue-card__body{padding:10px;gap:4px}
          .queue-card__name{font-size:14px}
          .queue-card__line{font-size:12px}
          .queue-card__when{font-size:12px}
          .queue-card .queue-card__actions{gap:6px;padding-top:6px}
          .queue-card .queue-card__actions button,.queue-card .queue-card__actions a{min-height:34px;font-size:11px;padding:7px 4px}
          .queue-card__status,.queue-card__queue{font-size:10px;padding:2px 8px}
        }
      `}</style>
      <div className="crud-shell">
      {isAdmin ? (
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/appointments" />
      ) : (
      <aside className="crud-sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="crud-nav" aria-label="Doctor panel">
          <Link href="/doctor-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
          <Link href="/doctor/overview"><NavIcon name="overview" />Overview</Link>
          <Link href="/patients"><NavIcon name="patients" />Patients</Link>
          <Link href="/doctor/appointment" className="active" aria-current="page"><NavIcon name="appointments" />Appointments</Link>
          <Link href="/doctor/customer"><NavIcon name="customers" />Customers</Link>
          <Link href="/doctor/visits"><NavIcon name="visits" />Visits</Link>
          <Link href="/doctor/treatments"><NavIcon name="treatments" />Treatments</Link>
          <Link href="/doctor/vitals"><NavIcon name="vitals" />Vitals</Link>
          <Link href="/doctor/medical-notes"><NavIcon name="medical-notes" />Medical Notes</Link>
          <Link href="/doctor/medications"><NavIcon name="medications" />Medications</Link>
          <Link href="/doctor/documents"><NavIcon name="documents" />Documents</Link>
          <Link href="/doctor/receipts"><NavIcon name="receipts" />Receipts</Link>
        </nav>
        <div className="sidebar-profile">
          <a className="logout-btn" href="/logout?role=doctor">Logout</a>
        </div>
      </aside>
      )}
      <main className="crud-main">
      <div className="crud-content">
      <section className="crud-panel" style={{ marginTop: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>Appointment Queue 🐾</h2>
          <input
            type="search"
            placeholder="Search appointments..."
            aria-label="Search appointments"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: "auto", flex: "1 1 180px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
          />
          <Link href="/appointments" className="action-btn" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none", borderRadius: 999, padding: "9px 16px", fontWeight: 700, fontSize: 14 }}>
            All appointments
          </Link>
        </div>
        <p style={{ margin: "10px 0 0", color: "#555" }}>
          Appointments booked by customers arrive here as <strong>Pending</strong>. Accept one to confirm it — the customer then sees their queue number and meeting time.
        </p>
        <p className={status ? (/could not|failed|required|not found|already|invalid|must/i.test(status) ? "status-msg error" : "status-msg success") : "status-msg"}>{status}</p>
      </section>

      <section className="crud-panel">
        <h3 style={{ margin: "0 0 4px", fontSize: 17 }}>Pending appointments ({pendingList.length})</h3>
        {pendingList.length === 0 ? (
          <p style={{ margin: "8px 0 0", color: "#555" }}>No pending appointments — new customer requests will appear here.</p>
        ) : null}
        <div className="crud-list queue-list">
          {pendingList.map((a) => (
            <div key={a.id} className="crud-record-card queue-card queue-card--pending">
              <div className="queue-card__head">
                <span className="queue-card__status">Pending</span>
                {a.queue_position ? <span className="queue-card__queue">Request #{a.queue_position}</span> : null}
              </div>
              <div className="queue-card__body">
                <strong className="queue-card__name">{a.patient_name || `Patient ${a.patient}`}</strong>
                <div className="queue-card__line">{a.customer_name || `Customer ${a.customer}`}{a.customer_phone ? ` · ${a.customer_phone}` : ""}</div>
                <div className="queue-card__when">Requested: {fmt(a.date)}</div>
                {a.reason ? <div className="queue-card__line">{a.reason}</div> : null}
                <div className="queue-card__actions">
                  <button type="button" className="action-btn" onClick={() => handleAccept(a)}>Accept</button>
                  <button type="button" onClick={() => handleCancel(a)}>Cancel</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="crud-panel">
        <h3 style={{ margin: "0 0 4px", fontSize: 17 }}>Accepted queue — upcoming ({upcoming.length})</h3>
        {upcoming.length === 0 ? (
          <p style={{ margin: "8px 0 0", color: "#555" }}>No accepted appointments coming up. Accepted appointments will appear here in queue order.</p>
        ) : null}
        <div className="crud-list queue-list">
          {upcoming.map((a) => (
            <div key={a.id} className="crud-record-card queue-card queue-card--scheduled">
              <div className="queue-card__head">
                <span className="queue-card__status">Scheduled</span>
                <span className="queue-card__queue">Queue #{a.queue_position ?? "-"}</span>
              </div>
              <div className="queue-card__body">
                <strong className="queue-card__name">{a.patient_name || `Patient ${a.patient}`}</strong>
                <div className="queue-card__line">{a.customer_name || `Customer ${a.customer}`}</div>
                <div className="queue-card__when">Meeting: {fmt(a.date)}</div>
                {a.reason ? <div className="queue-card__line">{a.reason}</div> : null}
                <div className="queue-card__actions">
                  <a href={`/doctor/visits/form/?appointment=${a.id}`} className="action-btn span2">
                    Start Visit
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      </div>
      </main>
      </div>
    </div>
  );
}
