"use client";

import React, { useEffect, useMemo, useState } from "react";
import { confirmDialog } from "@/lib/confirm";
import API from "@/lib/api";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";
import { usePathname, useRouter } from "next/navigation";

export default function Appointments() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    customer: "",
    patient: "",
    date: "",
    reason: "",
    status: "Scheduled",
  });

  const role = typeof window !== "undefined" ? getRole() : "customer";
  const isDoctor = role === "doctor";
  const isAdmin = role === "admin";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const router = useRouter();
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const basePath = isAdminRoute ? "/admin/appointments" : "/appointments";
  const formPath = `${basePath}/form`;
  const normalizedPath = (pathname || "").replace(/\/+$/, "");
  const isFormRoute = normalizedPath.endsWith("/form");
  // Only the doctor route uses the split list/form. Customers keep the
  // inline form at /appointments; admins keep it on /admin/appointments.
  const isSplitView = isDoctor && !isAdminRoute && Boolean(pathname?.startsWith("/appointments"));
  const showList = !isSplitView || !isFormRoute;
  const EDIT_KEY = "appointmentEditDraft";
  const FLASH_KEY = "appointmentFlash";

  useEffect(() => {
    loadCustomers();
    loadPatients();
    loadAppointments();
  }, []);

  useEffect(() => {
    if (!isSplitView) return;
    if (isFormRoute) {
      try {
        const raw = sessionStorage.getItem(EDIT_KEY);
        if (raw) {
          const d = JSON.parse(raw);
          if (d?.form) setForm((s) => ({ ...s, ...d.form }));
          if (d?.editingId) setEditingId(d.editingId);
        }
      } catch (_err) {}
    } else {
      try {
        const flash = sessionStorage.getItem(FLASH_KEY);
        if (flash) {
          setStatus(flash);
          sessionStorage.removeItem(FLASH_KEY);
        }
      } catch (_err) {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toList(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  }

  async function loadCustomers() {
    try {
      const res = await API.get("/customers/");
      setCustomers(toList(res.data));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadPatients() {
    try {
      const res = await API.get("/patients/");
      setPatients(toList(res.data));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadAppointments(termArg: string | null = null, statusArg: string | null = null) {
    try {
      const params = new URLSearchParams({ limit: "200" });
      const q = (termArg ?? searchTerm).trim();
      if (q) params.set("search", q);
      const st = (statusArg ?? statusFilter).trim();
      if (st) params.set("status", st);
      const res = await API.get(`/appointments/?${params.toString()}`);
      setAppointments(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load appointments");
    }
  }

  const filteredPatients = useMemo(() => {
    if (!form.customer) return [];
    return patients.filter((p) => String(p.customer?.id ?? p.customer) === String(form.customer));
  }, [patients, form.customer]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  function clearForm() {
    try { sessionStorage.removeItem(EDIT_KEY); } catch (_err) {}
    setEditingId(null);
    setForm({ customer: "", patient: "", date: "", reason: "", status: "Scheduled" });
  }


  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(basePath);
  }
  function startEdit(a) {
    const nextForm = {
      customer: String(a.customer?.id ?? a.customer ?? ""),
      patient: String(a.patient?.id ?? a.patient ?? ""),
      date: a.date ? String(a.date).slice(0, 16) : "",
      reason: a.reason || "",
      status: a.status || "Scheduled",
    };
    setShowRegisterForm(true);
    setEditingId(a.id);
    setForm(nextForm);
    setStatus("Editing appointment");
    if (isSplitView) {
      try { sessionStorage.setItem(EDIT_KEY, JSON.stringify({ editingId: a.id, form: nextForm })); } catch (_err) {}
      router.push(formPath);
    }
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this appointment?")) return;
    try {
      await API.delete(`/appointments/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Appointment deleted");
      await loadAppointments();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete appointment");
    }
  }

  async function handleCancel(a) {
    if (!(await confirmDialog("Cancel this appointment?", "Cancel appointment"))) return;
    try {
      await API.patch(`/appointments/${a.id}/`, { status: "Cancelled" });
      setStatus("Appointment cancelled");
      await loadAppointments();
    } catch (err) {
      console.error(err);
      setStatus(err?.response?.data?.detail || "Failed to cancel appointment");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.customer || !form.patient || !form.date) {
      setStatus("Customer, patient and date are required");
      return;
    }
    const payload = {
      customer: form.customer,
      patient: form.patient,
      date: form.date,
      reason: form.reason || "",
      status: (isDoctor || isAdmin) ? (form.status || "Scheduled") : editingId ? (form.status || "Pending") : "Pending",
    };
    try {
      if (editingId) {
        await API.patch(`/appointments/${editingId}/`, payload);
      } else {
        await API.post("/appointments/", payload);
      }
      const msg = editingId ? "Appointment updated" : (isDoctor || isAdmin) ? "Appointment added" : "Appointment requested — waiting for the doctor to accept";
      clearForm();
      if (isSplitView) {
        try { sessionStorage.setItem(FLASH_KEY, msg); } catch (_err) {}
        router.push(basePath);
        return;
      }
      setStatus(msg);
      await loadAppointments();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save appointment");
    }
  }

  function fmtAppointmentDate(v: any) {
    return v ? String(v).replace("T", " ").slice(0, 16) : "";
  }

  return (
    <div className="layout">
      <style>{`
        *{box-sizing:border-box}
        .layout{
          min-height:100vh;
          display:flex;
          gap:20px;
          padding:20px;
          background-image:url("/assets/bg.jpg");
          background-size:cover;
          background-position:center;
          background-repeat:repeat;
          font-family:"Segoe UI",Tahoma,Verdana,sans-serif;
          color:#111;
        }
        .sidebar{
          width:260px;
          flex-shrink:0;
          background:rgba(255,255,255,.72);
          backdrop-filter:blur(14px);
          box-shadow:0 18px 40px rgba(0,0,0,.18);
          border-radius:18px;
          padding:20px 16px;
          display:flex;
          flex-direction:column;
          position:sticky;
          top:20px;
          height:calc(100dvh - 40px);
          overflow-y:auto;
        }
        .sidebar h2{margin:0 0 14px;text-align:center;font-size:20px}
        .nav a{
          display:block;text-decoration:none;color:#111;font-weight:700;
          padding:10px 12px;border-radius:12px;margin-bottom:8px;
        }
        .nav a:hover,.nav a.active{background:rgba(0,0,0,.88);color:#fff}
        .main{flex:1;min-width:0}
        .hero,.form-card,.record-card{
          background:rgba(255,255,255,.72);
          backdrop-filter:blur(14px);
          box-shadow:0 18px 40px rgba(0,0,0,.18);
          border-radius:18px;
        }
        .hero{padding:22px;text-align:center;margin-bottom:14px}
        .hero h1{margin:0}
        .form-card{padding:14px;margin-bottom:14px}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .full{grid-column:1/-1}
        input,select,textarea{
          width:100%;padding:10px 12px;border-radius:12px;border:1px solid rgba(0,0,0,.14);font-size:14px;
        }
        textarea{min-height:86px}
        .actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
        button{
          border-radius:999px;padding:9px 16px;font-weight:700;border:1px solid rgba(0,0,0,.14);
          background:rgba(255,255,255,.42);cursor:pointer;transition:all .16s ease;
        }
        button:hover{transform:translateY(-2px);background:rgba(0,0,0,.88);color:#fff}
        .action-btn{background:rgba(0,0,0,.92);color:#fff;border-color:rgba(0,0,0,.92)}
        .action-btn:hover{background:#000;color:#fff}
        .status{margin:8px 2px 0;font-weight:700}
        .list{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
        .record-card{padding:12px}
        .appointment-list.list{grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
        .appointment-card.record-card{
          margin:0;padding:0;min-width:0;overflow:hidden;display:flex;flex-direction:column;
          border:1px solid rgba(17,17,17,.09);border-radius:18px;
          background:linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,255,255,.78));
          box-shadow:0 12px 30px rgba(17,17,17,.14);
        }
        .appointment-card__head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:rgba(17,17,17,.05);border-bottom:1px solid rgba(17,17,17,.07)}
        .appointment-card__status{padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.02em;background:rgba(17,17,17,.14);color:#111;white-space:nowrap}
        .appointment-card--pending .appointment-card__status{background:#f7e3ae;color:#7a5200}
        .appointment-card--scheduled .appointment-card__status{background:#cdeedd;color:#0d5c34}
        .appointment-card--cancelled .appointment-card__status{background:#f6caca;color:#8c1d18}
        .appointment-card--completed .appointment-card__status{background:rgba(17,17,17,.78);color:#fff}
        .appointment-card__queue{font-size:11px;font-weight:800;background:#111;color:#fff;padding:3px 9px;border-radius:999px;white-space:nowrap}
        .appointment-card__body{flex:1;display:flex;flex-direction:column;gap:5px;padding:12px}
        .appointment-card__name{font-size:16px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .appointment-card__when{font-weight:800;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .appointment-card__line{color:#444;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .appointment-card__note{font-size:12px;font-weight:700;color:#8a5a00}
        .appointment-card .appointment-card__actions{margin-top:auto;padding-top:8px;display:flex;flex-wrap:wrap;gap:8px}
        .appointment-card .appointment-card__actions button,.appointment-card .appointment-card__actions a{width:auto;flex:1 1 42%;min-height:36px;display:inline-flex;align-items:center;justify-content:center;padding:8px 6px;font-size:12px;font-weight:700;text-align:center}
        .appointment-card .appointment-card__actions .span2{flex-basis:100%}
        @media (max-width: 640px){
          .appointment-list.list{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
          .appointment-card.record-card{border-radius:16px}
          .appointment-card__head{padding:8px 10px}
          .appointment-card__body{padding:10px;gap:4px}
          .appointment-card__name{font-size:14px}
          .appointment-card__when{font-size:12px}
          .appointment-card__line{font-size:12px}
          .appointment-card__note{font-size:11px}
          .appointment-card .appointment-card__actions{gap:6px;padding-top:6px}
          .appointment-card .appointment-card__actions button,.appointment-card .appointment-card__actions a{min-height:34px;font-size:11px;padding:7px 4px}
          .appointment-card__status,.appointment-card__queue{font-size:10px;padding:2px 8px}
        }

        @media (max-width: 900px){
          .layout{flex-direction:column;padding:14px}
          .sidebar{width:100%}
          .grid{grid-template-columns:1fr}
        }
        @media (max-width: 430px){
          .layout{padding:10px;gap:10px}
          .hero{padding:14px}
          .hero h1{font-size:22px}
          .form-card,.record-card{padding:10px}
          .actions button{width:100%}
        }
      `}</style>

      {isAdmin ? (
        <AdminSidebar variant="sidebar" activeHref="/admin/appointments" />
      ) : (
      <aside className="sidebar">
        <SidebarBrand />
        <h2>{isDoctor ? "VMS Doctor Panel" : "VMS Customer Panel"}</h2>
        {isDoctor ? (
          <nav className="nav" aria-label="Doctor panel">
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
        ) : (
          <nav className="nav" aria-label="Customer panel">
            <Link href="/customer-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
            <Link href="/overview"><NavIcon name="overview" />Overview</Link>
            <Link href="/appointments" className="active" aria-current="page"><NavIcon name="appointments" />Appointments</Link>
            <Link href="/patients"><NavIcon name="patients" />Patients</Link>
          </nav>
        )}
        <div className="sidebar-profile">
          <a className="logout-btn" href={isDoctor ? "/logout?role=doctor" : "/logout?role=customer"}>Logout</a>
        </div>
      </aside>
      )}

      <main className="main">
        {(isSplitView ? isFormRoute : showRegisterForm) && (
        <section className="form-card">
          <form onSubmit={handleSubmit}>
            <div className="grid">
              <div className="full">
                <label>Customer</label>
                <select name="customer" value={form.customer} onChange={handleChange} required>
                  <option value="">Select customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.full_name || c.username || c.id}</option>
                  ))}
                </select>
              </div>
              <div className="full">
                <label>Patient</label>
                <select name="patient" value={form.patient} onChange={handleChange} required>
                  <option value="">Select patient</option>
                  {filteredPatients.map((p) => (
                    <option key={p.id} value={p.id}>{p.name || p.id}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Date & Time</label>
                <input type="datetime-local" name="date" value={form.date} onChange={handleChange} required />
              </div>
              <div>
                <label>Status</label>
                {(isDoctor || isAdmin) ? (
                <select name="status" value={form.status} onChange={handleChange}>
                  <option>Pending</option>
                  <option>Scheduled</option>
                  <option>Completed</option>
                  <option>Cancelled</option>
                  <option>No-show</option>
                </select>
                ) : (
                <input name="status" value={editingId ? form.status : "Pending"} readOnly aria-readonly="true" />
                )}
                {!isDoctor && !isAdmin ? <p style={{ margin: "6px 0 0", color: "#555", fontSize: 13 }}>New appointments stay Pending until the doctor accepts them.</p> : null}
              </div>
              <div className="full">
                <label>Reason</label>
                <textarea name="reason" value={form.reason} onChange={handleChange} placeholder="Reason" />
              </div>
            </div>
            <div className="actions">
              <button type="submit" className="action-btn">
                {editingId ? "Update Appointment" : "Add Appointment"}
              </button>
              {isSplitView ? <button type="button" className="action-btn" onClick={() => router.push(basePath)}>Back to Appointments</button> : null}
              {editingId ? <button type="button" className="action-btn" onClick={cancelEdit}>Cancel</button> : null}
            </div>
          </form>
        </section>
        )}
        <p className="status">{status}</p>

        {showList ? (
        <section
          style={{
            background: "rgba(255,255,255,.72)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            borderRadius: 18,
            padding: 18,
            boxShadow: "0 18px 40px rgba(0,0,0,.18)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 12,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 20 }}>Appointments 🐾</h2>
            <input
              type="search"
              placeholder="Search appointments..."
              aria-label="Search appointments"
              value={searchTerm}
              onChange={(e) => {
                const v = e.target.value;
                setSearchTerm(v);
                loadAppointments(v, statusFilter);
              }}
              style={{ width: "auto", flex: "1 1 160px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
            />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                const v = e.target.value;
                setStatusFilter(v);
                loadAppointments(searchTerm, v);
              }}
              style={{ width: "auto", padding: "8px 12px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111", fontWeight: 700 }}
            >
              <option value="">All statuses</option>
              <option>Pending</option>
              <option>Scheduled</option>
              <option>Completed</option>
              <option>Cancelled</option>
              <option>No-show</option>
            </select>
            <button
              type="button"
              onClick={() => { if (isSplitView) { try { sessionStorage.removeItem(EDIT_KEY); } catch (_err) {} router.push(formPath); } else setShowRegisterForm((v) => !v); }}
              aria-expanded={isSplitView ? undefined : showRegisterForm}
              style={{
                width: "auto",
                flexShrink: 0,
                padding: "8px 14px",
                borderRadius: 999,
                background: "#fff",
                border: "1px solid rgba(0,0,0,.2)",
                color: "#111",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {isSplitView ? "+ Register Appointment" : showRegisterForm ? "Hide form" : "+ Register Appointment"}
            </button>
          </div>
          {appointments.length === 0 ? (
            <p style={{ margin: 0, color: "#555" }}>No appointments yet.</p>
          ) : null}
          <div className="list appointment-list">
          {appointments.map((a) => {
            const apptStatus = a.status || "Scheduled";
            const statusClass = String(apptStatus).toLowerCase().replace(/[^a-z0-9]+/g, "-");
            return (
            <article key={a.id} className={`record-card appointment-card appointment-card--${statusClass}`}>
              <div className="appointment-card__head">
                <span className="appointment-card__status">{apptStatus}</span>
                {a.queue_position ? <span className="appointment-card__queue">{apptStatus === "Pending" ? "Request" : "Queue"} #{a.queue_position}</span> : null}
              </div>
              <div className="appointment-card__body">
                <strong className="appointment-card__name">{a.patient_name || a.patient}</strong>
                <div className="appointment-card__when">{apptStatus === "Pending" ? "Requested" : "Meeting"}: {fmtAppointmentDate(a.date)}</div>
                {(isDoctor || isAdmin) && a.customer_name ? <div className="appointment-card__line">Owner: {a.customer_name}</div> : null}
                {a.reason ? <div className="appointment-card__line">{a.reason}</div> : null}
                {apptStatus === "Pending" ? (
                  <div className="appointment-card__note">Waiting for the doctor to accept</div>
                ) : null}
                <div className="actions appointment-card__actions">
                  <button type="button" className="action-btn" onClick={() => startEdit(a)}>Edit</button>
                  <button type="button" className="action-btn" onClick={() => handleDelete(a.id)}>Delete</button>
                  {(!a.status || a.status === "Pending" || a.status === "Scheduled") ? (<button type="button" className="action-btn" onClick={() => handleCancel(a)}>Cancel</button>) : null}
                  {(isDoctor || isAdmin) && a.status !== "Cancelled" && a.status !== "Completed" ? (
                    <a href={`/doctor/visits/form/?appointment=${a.id}`} className="action-btn span2" style={{ textDecoration: "none" }}>
                      Start Visit
                    </a>
                  ) : null}
                  {a.customer_phone ? (
                    <a
                      href={`https://wa.me/${String(a.customer_phone).replace(/\D/g, "").replace(/^0/, "255")}?text=${encodeURIComponent(`Reminder: appointment for ${a.patient_name || "your pet"} on ${a.date || ""}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="action-btn span2"
                      style={{ textDecoration: "none" }}
                    >
                      WhatsApp Reminder
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
            );
          })}
          </div>
        </section>
        ) : null}
      </main>
    </div>
  );
}
