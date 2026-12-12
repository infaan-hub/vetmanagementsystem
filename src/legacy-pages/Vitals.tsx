"use client";

﻿import React, { useEffect, useState } from "react";
import API from "@/lib/api";
import { confirmDialog } from "@/lib/confirm";
import { crudThemeStyles } from "@/styles/crudThemeStyles";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";
import { usePathname, useRouter } from "next/navigation";

export default function Vitals() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const router = useRouter();
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const basePath = isAdminRoute ? "/admin/vitals" : "/doctor/vitals";
  const formPath = `${basePath}/form`;
  const normalizedPath = (pathname || "").replace(/\/+$/, "");
  const isFormRoute = normalizedPath.endsWith("/form");
  // Split view: doctor list and registration form live on separate routes.
  // Admin routes keep the previous inline form behavior.
  const isSplitView = !isAdminRoute && Boolean(pathname?.startsWith("/doctor/"));
  const showList = !isSplitView || !isFormRoute;
  const EDIT_KEY = "vitalsEditDraft";
  const FLASH_KEY = "vitalsFlash";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const [patients, setPatients] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [vitals, setVitals] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [form, setForm] = useState({
    patient: "",
    visit: "",
    temperature: "",
    heart_rate: "",
    respiratory_rate: "",
    weight_kg: "",
    recorded_at: "",
    notes: "",
    allergy_description: "",
    allergy_severity: "",
  });

  useEffect(() => {
    loadPatients();
    loadVitals();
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
          if (d?.form?.patient) loadVisits(d.form.patient);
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

  async function loadPatients() {
    try {
      const res = await API.get("/patients/");
      setPatients(toList(res.data));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadVisits(patientId) {
    if (!patientId) {
      setVisits([]);
      return;
    }
    try {
      const res = await API.get(`/visits/?patient=${patientId}`);
      setVisits(toList(res.data));
    } catch (err) {
      console.error(err);
      setVisits([]);
    }
  }

  async function loadVitals(searchTermArg: string | null = null) {
    try {
      const q = (searchTermArg ?? searchTerm).trim();
      const res = await API.get(q ? "/vitals/?limit=200&search=" + encodeURIComponent(q) : "/vitals/?limit=200");
      setVitals(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load vitals");
    }
  }

  function clearForm() {
    try { sessionStorage.removeItem(EDIT_KEY); } catch (_err) {}
    setEditingId(null);
    setForm({
      patient: "",
      visit: "",
      temperature: "",
      heart_rate: "",
      respiratory_rate: "",
      weight_kg: "",
      recorded_at: "",
      notes: "",
      allergy_description: "",
      allergy_severity: "",
    });
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
    if (name === "patient") loadVisits(value);
  }


  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(basePath);
  }
  function startEdit(v) {
    const patientId = String(v.patient?.id ?? v.patient ?? v.visit?.patient ?? "");
    const nextForm = {
      patient: patientId,
      visit: String(v.visit?.id ?? v.visit ?? ""),
      temperature: v.temperature ?? "",
      heart_rate: v.heart_rate ?? "",
      respiratory_rate: v.respiratory_rate ?? "",
      weight_kg: v.weight_kg ?? "",
      recorded_at: v.recorded_at ? String(v.recorded_at).slice(0, 16) : "",
      notes: v.notes || "",
      allergy_description: v.allergy_description || v.allergy || "",
      allergy_severity: v.allergy_severity || "",
    };
    setShowRegisterForm(true);
    setEditingId(v.id);
    setForm(nextForm);
    loadVisits(patientId);
    if (isSplitView) {
      try { sessionStorage.setItem(EDIT_KEY, JSON.stringify({ editingId: v.id, form: nextForm })); } catch (_err) {}
      router.push(formPath);
    }
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this vitals record?")) return;
    try {
      await API.delete(`/vitals/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Vitals deleted");
      await loadVitals();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete vitals");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.patient || !form.recorded_at) {
      setStatus("Patient and recorded time are required");
      return;
    }

    const payload = {
      ...(form.visit ? { visit: form.visit } : { patient: form.patient }),
      ...(form.temperature ? { temperature: Number(form.temperature) } : {}),
      ...(form.heart_rate ? { heart_rate: Number(form.heart_rate) } : {}),
      ...(form.respiratory_rate ? { respiratory_rate: Number(form.respiratory_rate) } : {}),
      ...(form.weight_kg ? { weight_kg: Number(form.weight_kg) } : {}),
      recorded_at: form.recorded_at,
      notes: form.notes || "",
      ...(form.allergy_description ? { allergy_description: form.allergy_description } : {}),
      ...(form.allergy_severity ? { allergy_severity: form.allergy_severity } : {}),
    };

    try {
      if (editingId) {
        await API.patch(`/vitals/${editingId}/`, payload);
      } else {
        await API.post("/vitals/", payload);
      }
      const msg = editingId ? "Vitals updated" : "Vitals added";
      clearForm();
      if (isSplitView) {
        try { sessionStorage.setItem(FLASH_KEY, msg); } catch (_err) {}
        router.push(basePath);
        return;
      }
      setStatus(msg);
      await loadVitals();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save vitals");
    }
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <div className="crud-shell">
      {isAdmin ? (
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/vitals" />
      ) : (
      <aside className="crud-sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="crud-nav" aria-label="Doctor panel">
          <Link href="/doctor-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
          <Link href="/doctor/overview"><NavIcon name="overview" />Overview</Link>
          <Link href="/patients"><NavIcon name="patients" />Patients</Link>
          <Link href="/appointments"><NavIcon name="appointments" />Appointments</Link>
          <Link href="/doctor/customer"><NavIcon name="customers" />Customers</Link>
          <Link href="/doctor/visits"><NavIcon name="visits" />Visits</Link>
          <Link href="/doctor/treatments"><NavIcon name="treatments" />Treatments</Link>
          <Link href="/doctor/vitals" className="active" aria-current="page"><NavIcon name="vitals" />Vitals</Link>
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
      {(isSplitView ? isFormRoute : showRegisterForm) && (
      <form onSubmit={handleSubmit}>
        <label>Patient</label>
        <select name="patient" value={form.patient} onChange={handleChange} required>
          <option value="">Select patient</option>
          {patients.map((p) => <option key={p.id} value={p.id}>{p.name || p.id}</option>)}
        </select>
        <label>Visit (Optional)</label>
        <select name="visit" value={form.visit} onChange={handleChange}>
          <option value="">Select visit (optional)</option>
          {visits.map((v) => <option key={v.id} value={v.id}>{v.visit_date || `Visit ${v.id}`}</option>)}
        </select>
        <label>Temperature</label>
        <input type="number" step="0.1" name="temperature" value={form.temperature} onChange={handleChange} placeholder="Temperature" />
        <label>Heart Rate</label>
        <input type="number" name="heart_rate" value={form.heart_rate} onChange={handleChange} placeholder="Heart rate" />
        <label>Respiratory Rate</label>
        <input type="number" name="respiratory_rate" value={form.respiratory_rate} onChange={handleChange} placeholder="Respiratory rate" />
        <label>Weight (kg)</label>
        <input type="number" step="0.01" name="weight_kg" value={form.weight_kg} onChange={handleChange} placeholder="Weight kg" />
        <label>Recorded At</label>
        <input type="datetime-local" name="recorded_at" value={form.recorded_at} onChange={handleChange} required />
        <label>Allergy (optional)</label>
        <input name="allergy_description" value={form.allergy_description} onChange={handleChange} placeholder="Allergy description (if any)" />
        <label>Allergy Severity</label>
        <input name="allergy_severity" value={form.allergy_severity} onChange={handleChange} placeholder="Severity (e.g. High)" />
        <label>Notes</label>
        <textarea name="notes" value={form.notes} onChange={handleChange} placeholder="Notes" />
        <button type="submit">{editingId ? "Update Vitals" : "Add Vitals"}</button>
        {isSplitView ? <button type="button" onClick={() => router.push(basePath)}>Back to Vitals</button> : null}
        {editingId ? <button type="button" onClick={cancelEdit}>Cancel</button> : null}
      </form>
      )}
      <p className={status ? (/could not|failed|required|not found|already|invalid|must|only images|no appointments|logged customer/i.test(status) ? "status-msg error" : "status-msg success") : "status-msg"}>{status}</p>
      {showList ? (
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Vitals 🐾</h2>
          <input
            type="search"
            placeholder="Search..."
            aria-label="Search list"
            value={searchTerm}
            onChange={(e) => { const v = e.target.value; setSearchTerm(v); loadVitals(v); }}
            style={{ width: "auto", flex: "1 1 160px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
          />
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
            {isSplitView ? "+ Register Vitals" : showRegisterForm ? "Hide form" : "+ Register Vitals"}
          </button>
        </div>
        {vitals.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No vitals yet.</p>
        ) : null}
      <div className="crud-list">
      {vitals.map((v) => (
        <div key={v.id} className="crud-record-card">
          <strong>{v.patient_name || `Patient ${v.patient}`}</strong>
          <div>{v.recorded_at}</div>
          <div>Temp: {v.temperature}</div>
          {v.allergy_description || v.allergy ? (<div>Allergy: {v.allergy_description || v.allergy}{v.allergy_severity ? ` (${v.allergy_severity})` : ""}</div>) : null}
          <button type="button" className="action-btn" onClick={() => startEdit(v)}>Edit</button>
          <button type="button" className="action-btn" onClick={() => handleDelete(v.id)}>Delete</button>
        </div>
      ))}
      </div>
      </section>
      ) : null}
      </div>
      </main>
      </div>
    </div>
  );
}







