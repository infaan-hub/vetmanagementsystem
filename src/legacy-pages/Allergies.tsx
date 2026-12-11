"use client";

import React, { useEffect, useState } from "react";
import { confirmDialog } from "@/lib/confirm";
import API from "@/lib/api";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";

export default function Allergies() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const [patients, setPatients] = useState<any[]>([]);
  const [allergies, setAllergies] = useState<any[]>([]);
  const [form, setForm] = useState({
    patient: "",
    severity_level: "",
    description: "",
  });
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadPatients();
    loadAllergies();
  }, []);

  function toList(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  }

  async function loadPatients() {
    try {
      const res = await API.get("/patients/");
      setPatients(toList(res.data));
    } catch (err) {
      console.error("loadPatients:", err);
      setStatus("Could not load patients");
    }
  }

  async function loadAllergies(searchTermArg: string | null = null) {
    try {
      const q = (searchTermArg ?? searchTerm).trim();
      const res = await API.get(q ? "/allergies/?limit=200&search=" + encodeURIComponent(q) : "/allergies/?limit=200");
      setAllergies(toList(res.data));
    } catch (err) {
      console.error("loadAllergies:", err);
      setStatus("Could not load allergies");
    }
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  }

  function clearForm() {
    setEditingId(null);
    setForm({ patient: "", severity_level: "", description: "" });
  }

  function startEdit(a) {
    setShowRegisterForm(true);
    setEditingId(a.id);
    setForm({
      patient: String(a.patient?.id ?? a.patient ?? ""),
      severity_level: a.severity_level || "",
      description: a.description || a.notes || "",
    });
    setStatus("Editing allergy record");
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this allergy?")) return;
    try {
      await API.delete(`/allergies/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Allergy deleted");
      await loadAllergies();
    } catch (err) {
      console.error("delete allergy:", err);
      setStatus("Failed to delete allergy");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.patient) {
      setStatus("Please select a patient");
      return;
    }

    setLoading(true);
    setStatus("");
    try {
      const fd = new FormData();
      fd.append("patient", form.patient);
      if (form.severity_level) fd.append("severity_level", form.severity_level);
      if (form.description) fd.append("description", form.description);

      if (editingId) {
        await API.patch(`/allergies/${editingId}/`, fd);
        setStatus("Allergy updated");
      } else {
        await API.post("/allergies/", fd);
        setStatus("Allergy added");
      }

      clearForm();
      await loadAllergies();
    } catch (err) {
      console.error("submit allergy:", err);
      setStatus("Failed to save allergy");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="layout">
      <style>{`
        .layout{display:flex;gap:20px;padding:24px;min-height:100vh;background:url("/assets/bg.jpg") center/cover}
        .sidebar{width:260px;background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:20px}
        .nav a{display:block;padding:10px 12px;border-radius:12px;text-decoration:none;color:#111;font-weight:700;margin-bottom:8px}
        .nav a.active,.nav a:hover{background:#000;color:#fff}
        .main{flex:1}
        .card{background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:18px;box-shadow:0 18px 40px rgba(0,0,0,.18)}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
        .full{grid-column:1/-1}
        input,select,textarea,button{width:100%;padding:10px;border-radius:10px;border:1px solid rgba(0,0,0,.15)}
        .actions{display:flex;gap:8px;margin-top:10px}
        .items{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:16px}
        .action-btn{
          background:rgba(0,0,0,0.9);
          color:#fff;
          border:1px solid rgba(0,0,0,0.9);
        }
        .action-btn:hover{
          background:#000;
          color:#fff;
        }
      `}</style>
      {isAdmin ? (
        <AdminSidebar variant="sidebar" activeHref="/admin/allergies" />
      ) : (
      <aside className="sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="nav" aria-label="Doctor panel">
          <Link href="/doctor-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
          <Link href="/doctor/overview"><NavIcon name="overview" />Overview</Link>
          <Link href="/patients"><NavIcon name="patients" />Patients</Link>
          <Link href="/appointments"><NavIcon name="appointments" />Appointments</Link>
          <Link href="/doctor/customer"><NavIcon name="clients" />Customers</Link>
          <Link href="/doctor/visits"><NavIcon name="visits" />Visits</Link>
          <Link href="/doctor/treatments"><NavIcon name="treatments" />Treatments</Link>
          <Link href="/doctor/allergies" className="active" aria-current="page"><NavIcon name="allergies" />Allergies</Link>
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

      <main className="main">
        {showRegisterForm && (
        <div className="card">
          <form onSubmit={handleSubmit}>
            <div className="grid">
              <div>
                <label>Patient</label>
                <select name="patient" value={form.patient} onChange={handleChange} required>
                  <option value="">Select patient</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name || p.patient_id || `Patient ${p.id}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Severity</label>
                <select name="severity_level" value={form.severity_level} onChange={handleChange}>
                  <option value="">(optional)</option>
                  <option>Low</option>
                  <option>Moderate</option>
                  <option>High</option>
                  <option>Critical</option>
                </select>
              </div>
              <div className="full">
                <label>Description</label>
                <textarea name="description" value={form.description} onChange={handleChange} />
              </div>
            </div>
            <div className="actions">
              <button className="action-btn" type="submit" disabled={loading}>
                {loading ? "Saving..." : editingId ? "Update Allergy" : "Add Allergy"}
              </button>
              {editingId ? <button className="action-btn" type="button" onClick={clearForm}>Cancel</button> : null}
            </div>
          </form>
        </div>
        )}
        {status ? <p style={{ margin: "8px 2px 0", fontWeight: 700 }}>{status}</p> : null}

              <section className="crud-panel">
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Allergies 🐾</h2>
          <input
            type="search"
            placeholder="Search..."
            aria-label="Search list"
            value={searchTerm}
            onChange={(e) => { const v = e.target.value; setSearchTerm(v); loadAllergies(v); }}
            style={{ width: "auto", flex: "1 1 160px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
          />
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
            {showRegisterForm ? "Hide form" : "+ Register Allergy"}
          </button>
        </div>
        {allergies.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No allergies yet.</p>
        ) : null}
        <div className="items">
          {allergies.map((a) => (
            <div key={a.id} className="card">
              <strong>{a.patient_name || `Patient ${a.patient}`}</strong>
              <p>Severity: {a.severity_level || "N/A"}</p>
              <p>{a.description || a.notes || ""}</p>
              <div className="actions">
                <button className="action-btn" type="button" onClick={() => startEdit(a)}>Edit</button>
                <button className="action-btn" type="button" onClick={() => handleDelete(a.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </section>
      </main>
    </div>
  );
}
