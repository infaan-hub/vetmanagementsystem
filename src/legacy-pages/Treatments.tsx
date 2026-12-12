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

export default function Treatments() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const router = useRouter();
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const basePath = isAdminRoute ? "/admin/treatments" : "/doctor/treatments";
  const formPath = `${basePath}/form`;
  const normalizedPath = (pathname || "").replace(/\/+$/, "");
  const isFormRoute = normalizedPath.endsWith("/form");
  // Split view: doctor list and registration form live on separate routes.
  // Admin routes keep the previous inline form behavior.
  const isSplitView = !isAdminRoute && Boolean(pathname?.startsWith("/doctor/"));
  const showList = !isSplitView || !isFormRoute;
  const EDIT_KEY = "treatmentEditDraft";
  const FLASH_KEY = "treatmentFlash";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const [patients, setPatients] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [treatments, setTreatments] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [form, setForm] = useState({
    patient: "",
    visit: "",
    name: "",
    date: "",
    veterinarian: "",
    description: "",
  });

  useEffect(() => {
    loadPatients();
    loadTreatments();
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
    if (!patientId) return setVisits([]);
    try {
      const res = await API.get(`/visits/?patient=${encodeURIComponent(patientId)}`);
      setVisits(toList(res.data));
    } catch (err) {
      console.error(err);
      setVisits([]);
    }
  }

  async function loadTreatments(searchTermArg: string | null = null) {
    try {
      const q = (searchTermArg ?? searchTerm).trim();
      const res = await API.get(q ? "/treatments/?limit=200&search=" + encodeURIComponent(q) : "/treatments/?limit=200");
      setTreatments(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load treatments");
    }
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
    if (name === "patient") loadVisits(value);
  }

  function clearForm() {
    try { sessionStorage.removeItem(EDIT_KEY); } catch (_err) {}
    setEditingId(null);
    setForm({
      patient: "",
      visit: "",
      name: "",
      date: "",
      veterinarian: "",
      description: "",
    });
  }


  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(basePath);
  }
  function startEdit(t) {
    const patientId = String(t.patient?.id ?? t.patient ?? "");
    const nextForm = {
      patient: patientId,
      visit: String(t.visit?.id ?? t.visit ?? ""),
      name: t.name || "",
      date: t.date || "",
      veterinarian: t.veterinarian || "",
      description: t.description || "",
    };
    setShowRegisterForm(true);
    setEditingId(t.id);
    setForm(nextForm);
    loadVisits(patientId);
    if (isSplitView) {
      try { sessionStorage.setItem(EDIT_KEY, JSON.stringify({ editingId: t.id, form: nextForm })); } catch (_err) {}
      router.push(formPath);
    }
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this treatment?")) return;
    try {
      await API.delete(`/treatments/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Treatment deleted");
      await loadTreatments();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete treatment");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.patient || !form.visit || !form.name.trim()) {
      setStatus("Patient, visit and name are required");
      return;
    }
    const payload = {
      patient: form.patient,
      visit: form.visit,
      name: form.name,
      date: form.date || null,
      veterinarian: form.veterinarian || "",
      description: form.description || "",
    };
    try {
      if (editingId) {
        await API.patch(`/treatments/${editingId}/`, payload);
      } else {
        await API.post("/treatments/", payload);
      }
      const msg = editingId ? "Treatment updated" : "Treatment added";
      clearForm();
      if (isSplitView) {
        try { sessionStorage.setItem(FLASH_KEY, msg); } catch (_err) {}
        router.push(basePath);
        return;
      }
      setStatus(msg);
      await loadTreatments();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save treatment");
    }
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <div className="crud-shell">
      {isAdmin ? (
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/treatments" />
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
          <Link href="/doctor/treatments" className="active" aria-current="page"><NavIcon name="treatments" />Treatments</Link>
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
      {(isSplitView ? isFormRoute : showRegisterForm) && (
      <form onSubmit={handleSubmit}>
        <label>Patient</label>
        <select name="patient" value={form.patient} onChange={handleChange} required>
          <option value="">Select patient</option>
          {patients.map((p) => <option key={p.id} value={p.id}>{p.name || p.id}</option>)}
        </select>
        <label>Visit</label>
        <select name="visit" value={form.visit} onChange={handleChange} required>
          <option value="">Select visit</option>
          {visits.map((v) => <option key={v.id} value={v.id}>{v.visit_date || `Visit ${v.id}`}</option>)}
        </select>
        <label>Treatment Name</label>
        <input name="name" value={form.name} onChange={handleChange} placeholder="Treatment name" required />
        <label>Treatment Date</label>
        <input type="date" name="date" value={form.date} onChange={handleChange} />
        <label>Veterinarian</label>
        <input name="veterinarian" value={form.veterinarian} onChange={handleChange} placeholder="Veterinarian" />
        <label>Description</label>
        <textarea name="description" value={form.description} onChange={handleChange} placeholder="Description" />
        <button type="submit">{editingId ? "Update Treatment" : "Add Treatment"}</button>
        {isSplitView ? <button type="button" onClick={() => router.push(basePath)}>Back to Treatments</button> : null}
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Treatments 🐾</h2>
          <input
            type="search"
            placeholder="Search..."
            aria-label="Search list"
            value={searchTerm}
            onChange={(e) => { const v = e.target.value; setSearchTerm(v); loadTreatments(v); }}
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
            {isSplitView ? "+ Register Treatment" : showRegisterForm ? "Hide form" : "+ Register Treatment"}
          </button>
        </div>
        {treatments.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No treatments yet.</p>
        ) : null}
      <div className="crud-list">
      {treatments.map((t) => (
        <div key={t.id} className="crud-record-card">
          <strong>{t.name}</strong>
          <div>{t.patient_name || t.patient}</div>
          <button type="button" className="action-btn" onClick={() => startEdit(t)}>Edit</button>
          <button type="button" className="action-btn" onClick={() => handleDelete(t.id)}>Delete</button>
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







