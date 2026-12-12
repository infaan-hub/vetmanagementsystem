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

export default function MedicalNotes() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const router = useRouter();
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const basePath = isAdminRoute ? "/admin/medical-notes" : "/doctor/medical-notes";
  const formPath = `${basePath}/form`;
  const normalizedPath = (pathname || "").replace(/\/+$/, "");
  const isFormRoute = normalizedPath.endsWith("/form");
  // Split view: doctor list and registration form live on separate routes.
  // Admin routes keep the previous inline form behavior.
  const isSplitView = !isAdminRoute && Boolean(pathname?.startsWith("/doctor/"));
  const showList = !isSplitView || !isFormRoute;
  const EDIT_KEY = "medicalNoteEditDraft";
  const FLASH_KEY = "medicalNoteFlash";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const [patients, setPatients] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [form, setForm] = useState({
    patient: "",
    visit: "",
    body: "",
  });

  useEffect(() => {
    loadPatients();
    loadNotes();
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
      const res = await API.get(`/visits/?patient=${encodeURIComponent(patientId)}`);
      setVisits(toList(res.data));
    } catch (err) {
      console.error(err);
      setVisits([]);
    }
  }

  async function loadNotes(searchTermArg: string | null = null) {
    try {
      const q = (searchTermArg ?? searchTerm).trim();
      const res = await API.get(q ? "/medical-notes/?limit=200&search=" + encodeURIComponent(q) : "/medical-notes/?limit=200");
      setNotes(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load notes");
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
    setForm({ patient: "", visit: "", body: "" });
  }


  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(basePath);
  }
  function startEdit(n) {
    const visitId = String(n.visit?.id ?? n.visit ?? "");
    const patientId = String(n.patient?.id ?? n.patient ?? n.visit?.patient ?? "");
    const nextForm = {
      patient: patientId,
      visit: visitId,
      body: n.note || n.body || "",
    };
    setShowRegisterForm(true);
    setEditingId(n.id);
    setForm(nextForm);
    loadVisits(patientId);
    if (isSplitView) {
      try { sessionStorage.setItem(EDIT_KEY, JSON.stringify({ editingId: n.id, form: nextForm })); } catch (_err) {}
      router.push(formPath);
    }
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this note?")) return;
    try {
      await API.delete(`/medical-notes/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Note deleted");
      await loadNotes();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete note");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.visit || !form.body.trim()) {
      setStatus("Visit and note are required");
      return;
    }
    const payload = { visit: form.visit, note: form.body };
    try {
      if (editingId) {
        await API.patch(`/medical-notes/${editingId}/`, payload);
      } else {
        await API.post("/medical-notes/", payload);
      }
      const msg = editingId ? "Note updated" : "Note added";
      clearForm();
      if (isSplitView) {
        try { sessionStorage.setItem(FLASH_KEY, msg); } catch (_err) {}
        router.push(basePath);
        return;
      }
      setStatus(msg);
      await loadNotes();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save note");
    }
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <div className="crud-shell">
      {isAdmin ? (
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/medical-notes" />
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
          <Link href="/doctor/vitals"><NavIcon name="vitals" />Vitals</Link>
          <Link href="/doctor/medical-notes" className="active" aria-current="page"><NavIcon name="medical-notes" />Medical Notes</Link>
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
        <label>Medical Note</label>
        <textarea name="body" value={form.body} onChange={handleChange} required />
        <button type="submit">{editingId ? "Update Note" : "Add Note"}</button>
        {isSplitView ? <button type="button" onClick={() => router.push(basePath)}>Back to Medical Notes</button> : null}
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Medical Notes 🐾</h2>
          <input
            type="search"
            placeholder="Search..."
            aria-label="Search list"
            value={searchTerm}
            onChange={(e) => { const v = e.target.value; setSearchTerm(v); loadNotes(v); }}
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
            {isSplitView ? "+ Register Note" : showRegisterForm ? "Hide form" : "+ Register Note"}
          </button>
        </div>
        {notes.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No medical notes yet.</p>
        ) : null}
      <div className="crud-list">
      {notes.map((n) => (
        <div key={n.id} className="crud-record-card">
          <strong>{n.patient_name || `Visit ${n.visit}`}</strong>
          <p>{n.note || n.body}</p>
          <button type="button" className="action-btn" onClick={() => startEdit(n)}>Edit</button>
          <button type="button" className="action-btn" onClick={() => handleDelete(n.id)}>Delete</button>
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







