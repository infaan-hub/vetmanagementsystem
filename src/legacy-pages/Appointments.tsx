"use client";

import React, { useEffect, useMemo, useState } from "react";
import API from "@/lib/api";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";

export default function Appointments() {
  const [clients, setClients] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [form, setForm] = useState({
    client: "",
    patient: "",
    date: "",
    reason: "",
  });

  const role = typeof window !== "undefined" ? getRole() : "customer";
  const isDoctor = role === "doctor";
  const isAdmin = role === "admin";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);

  useEffect(() => {
    loadClients();
    loadPatients();
    loadAppointments();
  }, []);

  function toList(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  }

  async function loadClients() {
    try {
      const res = await API.get("/clients/");
      setClients(toList(res.data));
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

  async function loadAppointments() {
    try {
      const res = await API.get("/appointments/");
      setAppointments(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load appointments");
    }
  }

  const filteredPatients = useMemo(() => {
    if (!form.client) return [];
    return patients.filter((p) => String(p.client?.id ?? p.client) === String(form.client));
  }, [patients, form.client]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  function clearForm() {
    setEditingId(null);
    setForm({ client: "", patient: "", date: "", reason: "" });
  }

  function startEdit(a) {
    setShowRegisterForm(true);
    setEditingId(a.id);
    setForm({
      client: String(a.client?.id ?? a.client ?? ""),
      patient: String(a.patient?.id ?? a.patient ?? ""),
      date: a.date ? String(a.date).slice(0, 16) : "",
      reason: a.reason || "",
    });
    setStatus("Editing appointment");
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this appointment?")) return;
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

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.client || !form.patient || !form.date) {
      setStatus("Client, patient and date are required");
      return;
    }
    const payload = {
      client: form.client,
      patient: form.patient,
      date: form.date,
      reason: form.reason || "",
    };
    try {
      if (editingId) {
        await API.patch(`/appointments/${editingId}/`, payload);
        setStatus("Appointment updated");
      } else {
        await API.post("/appointments/", payload);
        setStatus("Appointment added");
      }
      clearForm();
      await loadAppointments();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save appointment");
    }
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
          background-image:url("https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg");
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
          height:fit-content;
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
            <Link href="/appointments" className="active" aria-current="page"><NavIcon name="appointments" />Appointments</Link>
            <Link href="/doctor/customer"><NavIcon name="clients" />Clients</Link>
            <Link href="/doctor/visits"><NavIcon name="visits" />Visits</Link>
            <Link href="/doctor/treatments"><NavIcon name="treatments" />Treatments</Link>
            <Link href="/doctor/allergies"><NavIcon name="allergies" />Allergies</Link>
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
        {showRegisterForm && (
        <section className="form-card">
          <form onSubmit={handleSubmit}>
            <div className="grid">
              <div className="full">
                <label>Client</label>
                <select name="client" value={form.client} onChange={handleChange} required>
                  <option value="">Select client</option>
                  {clients.map((c) => (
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
              <div className="full">
                <label>Reason</label>
                <textarea name="reason" value={form.reason} onChange={handleChange} placeholder="Reason" />
              </div>
            </div>
            <div className="actions">
              <button type="submit" className="action-btn">
                {editingId ? "Update Appointment" : "Add Appointment"}
              </button>
              {editingId ? <button type="button" className="action-btn" onClick={clearForm}>Cancel</button> : null}
            </div>
          </form>
        </section>
        )}
        <p className="status">{status}</p>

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
            <button
              type="button"
              onClick={() => setShowRegisterForm((v) => !v)}
              aria-expanded={showRegisterForm}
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
              {showRegisterForm ? "Hide form" : "+ Register Appointment"}
            </button>
          </div>
          {appointments.length === 0 ? (
            <p style={{ margin: 0, color: "#555" }}>No appointments yet.</p>
          ) : null}
          <div className="list">
          {appointments.map((a) => (
            <article key={a.id} className="record-card">
              <strong>{a.patient_name || a.patient}</strong>
              <div>{a.date}</div>
              <div>{a.reason}</div>
              <div className="actions">
                <button type="button" className="action-btn" onClick={() => startEdit(a)}>Edit</button>
                <button type="button" className="action-btn" onClick={() => handleDelete(a.id)}>Delete</button>
              </div>
            </article>
          ))}
          </div>
        </section>
      </main>
    </div>
  );
}
