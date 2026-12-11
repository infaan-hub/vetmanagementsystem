"use client";

﻿import React, { useEffect, useState } from "react";
import API from "@/lib/api";
import { crudThemeStyles } from "@/styles/crudThemeStyles";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";

export default function Visits() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const [patients, setPatients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [form, setForm] = useState({
    patient: "",
    visit_type: "Consultation",
    reason_for_visit: "",
    priority: "Normal",
    appointment: "",
    visit_date: "",
    started_at: "",
    ended_at: "",
    visit_source: "",
    room: "",
    location_status: "",
    discharge_outcome: "",
    discharge_instructions: "",
    next_appointment: "",
    consent_given: false,
    consent_at: "",
    notes: "",
  });
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    loadPatients();
    loadAppointments();
    loadVisits();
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

  async function loadAppointments() {
    try {
      const res = await API.get("/appointments/");
      setAppointments(toList(res.data));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadVisits() {
    try {
      const res = await API.get("/visits/");
      setVisits(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load visits");
    }
  }

  function clearForm() {
    setEditingId(null);
    setForm({
      patient: "",
      visit_type: "Consultation",
      reason_for_visit: "",
      priority: "Normal",
      appointment: "",
      visit_date: "",
      started_at: "",
      ended_at: "",
      visit_source: "",
      room: "",
      location_status: "",
      discharge_outcome: "",
      discharge_instructions: "",
      next_appointment: "",
      consent_given: false,
      consent_at: "",
      notes: "",
    });
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  function startEdit(v) {
    setShowRegisterForm(true);
    setEditingId(v.id);
    setForm({
      patient: String(v.patient?.id ?? v.patient ?? ""),
      visit_type: v.visit_type || "Consultation",
      reason_for_visit: v.reason_for_visit || "",
      priority: v.priority || "Normal",
      appointment: String(v.appointment?.id ?? v.appointment ?? ""),
      visit_date: v.visit_date ? String(v.visit_date).slice(0, 16) : "",
      started_at: v.started_at ? String(v.started_at).slice(0, 16) : "",
      ended_at: v.ended_at ? String(v.ended_at).slice(0, 16) : "",
      visit_source: v.visit_source || "",
      room: v.room || "",
      location_status: v.location_status || "",
      discharge_outcome: v.discharge_outcome || "",
      discharge_instructions: v.discharge_instructions || "",
      next_appointment: String(v.next_appointment?.id ?? v.next_appointment ?? ""),
      consent_given: !!v.consent_given,
      consent_at: v.consent_at ? String(v.consent_at).slice(0, 16) : "",
      notes: v.notes || v.reason || "",
    });
    setStatus("Editing visit");
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this visit?")) return;
    try {
      await API.delete(`/visits/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Visit deleted");
      await loadVisits();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete visit");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.patient || !form.visit_date) {
      setStatus("Patient and visit date are required");
      return;
    }

    const payload = {
      patient: form.patient,
      visit_type: form.visit_type,
      reason_for_visit: form.reason_for_visit || null,
      priority: form.priority,
      appointment: form.appointment || null,
      visit_date: form.visit_date,
      started_at: form.started_at || null,
      ended_at: form.ended_at || null,
      visit_source: form.visit_source || null,
      room: form.room || null,
      location_status: form.location_status || "",
      discharge_outcome: form.discharge_outcome || null,
      discharge_instructions: form.discharge_instructions || null,
      next_appointment: form.next_appointment || null,
      consent_given: form.consent_given,
      consent_at: form.consent_at || null,
      notes: form.notes || "",
    };

    try {
      if (editingId) {
        await API.patch(`/visits/${editingId}/`, payload);
        setStatus("Visit updated");
      } else {
        await API.post("/visits/", payload);
        setStatus("Visit added");
      }
      clearForm();
      await loadVisits();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save visit");
    }
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <div className="crud-shell">
      {isAdmin ? (
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/visits" />
      ) : (
      <aside className="crud-sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="crud-nav" aria-label="Doctor panel">
          <Link href="/doctor-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
          <Link href="/doctor/overview"><NavIcon name="overview" />Overview</Link>
          <Link href="/patients"><NavIcon name="patients" />Patients</Link>
          <Link href="/appointments"><NavIcon name="appointments" />Appointments</Link>
          <Link href="/doctor/customer"><NavIcon name="clients" />Customers</Link>
          <Link href="/doctor/visits" className="active" aria-current="page"><NavIcon name="visits" />Visits</Link>
          <Link href="/doctor/treatments"><NavIcon name="treatments" />Treatments</Link>
          <Link href="/doctor/allergies"><NavIcon name="allergies" />Allergies</Link>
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
      {showRegisterForm && (
      <form onSubmit={handleSubmit}>
        <label>Patient</label>
        <select name="patient" value={form.patient} onChange={handleChange} required>
          <option value="">Select patient</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>{p.name || p.id}</option>
          ))}
        </select>
        <label>Visit Type</label>
        <select name="visit_type" value={form.visit_type} onChange={handleChange}>
          <option>Consultation</option>
          <option>Vaccination</option>
          <option>Surgery</option>
          <option>Dental</option>
          <option>Check-up</option>
          <option>Emergency</option>
          <option>Follow-up</option>
        </select>
        <label>Reason for Visit</label>
        <textarea name="reason_for_visit" value={form.reason_for_visit} onChange={handleChange} placeholder="Chief complaint / purpose" />
        <label>Priority</label>
        <select name="priority" value={form.priority} onChange={handleChange}>
          <option>Normal</option>
          <option>Urgent</option>
          <option>Emergency</option>
        </select>
        <label>Linked Appointment</label>
        <select name="appointment" value={form.appointment} onChange={handleChange}>
          <option value="">No linked appointment</option>
          {appointments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.patient_name || `Patient ${a.patient}`} — {a.date || ""}
            </option>
          ))}
        </select>
        <label>Visit Date and Time</label>
        <input type="datetime-local" name="visit_date" value={form.visit_date} onChange={handleChange} required />
        <label>Started At</label>
        <input type="datetime-local" name="started_at" value={form.started_at} onChange={handleChange} />
        <label>Ended At</label>
        <input type="datetime-local" name="ended_at" value={form.ended_at} onChange={handleChange} />
        <label>Visit Source</label>
        <select name="visit_source" value={form.visit_source} onChange={handleChange}>
          <option value="">Select source (optional)</option>
          <option>Walk-in</option>
          <option>Appointment</option>
          <option>Emergency</option>
          <option>Referral</option>
          <option>Telehealth</option>
        </select>
        <label>Room</label>
        <input name="room" value={form.room} onChange={handleChange} placeholder="Exam 1, Surgery, ICU…" />
        <label>Location Status</label>
        <input name="location_status" value={form.location_status} onChange={handleChange} />
        <label>Discharge Outcome</label>
        <select name="discharge_outcome" value={form.discharge_outcome} onChange={handleChange}>
          <option value="">Not discharged</option>
          <option>Completed</option>
          <option>Admitted</option>
          <option>Referred</option>
          <option>Deceased</option>
        </select>
        <label>Discharge Instructions</label>
        <textarea name="discharge_instructions" value={form.discharge_instructions} onChange={handleChange} placeholder="Owner instructions" />
        <label>Next Appointment</label>
        <select name="next_appointment" value={form.next_appointment} onChange={handleChange}>
          <option value="">None</option>
          {appointments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.patient_name || `Patient ${a.patient}`} — {a.date || ""}
            </option>
          ))}
        </select>
        <label>Consent Given</label>
        <input
          type="checkbox"
          name="consent_given"
          checked={form.consent_given}
          onChange={(e) => setForm((s) => ({ ...s, consent_given: e.target.checked }))}
          style={{ width: "auto" }}
        />
        <label>Consent At</label>
        <input type="datetime-local" name="consent_at" value={form.consent_at} onChange={handleChange} />
        <label>Notes</label>
        <textarea name="notes" value={form.notes} onChange={handleChange} />
        <button type="submit">{editingId ? "Update Visit" : "Add Visit"}</button>
        {editingId ? <button type="button" onClick={clearForm}>Cancel</button> : null}
      </form>
      )}
      <p className="status-msg">{status}</p>
      <section
        style={{
          background: "rgba(255,255,255,.72)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          borderRadius: 18,
          padding: 18,
          boxShadow: "0 18px 40px rgba(0,0,0,.18)",
          marginTop: 14,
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Visits 🐾</h2>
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
            {showRegisterForm ? "Hide form" : "+ Register Visit"}
          </button>
        </div>
        {visits.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No visits yet.</p>
        ) : null}
      <div className="crud-list">
        {visits.map((v) => (
          <div key={v.id} className="crud-record-card">
            <strong>{v.patient_name || `Patient ${v.patient}`}</strong>
            <div>{v.visit_date}</div>
            <div>{v.visit_type || "Consultation"} · {v.priority || "Normal"}</div>
            {v.reason_for_visit ? <div>{v.reason_for_visit}</div> : null}
            {v.discharge_outcome ? <div>Outcome: {v.discharge_outcome}</div> : null}
            <div>
              <button type="button" className="action-btn" onClick={() => startEdit(v)}>Edit</button>
              <button type="button" className="action-btn" onClick={() => handleDelete(v.id)}>Delete</button>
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







