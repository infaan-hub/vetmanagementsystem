"use client";

﻿import React, { useEffect, useRef, useState } from "react";
import API from "@/lib/api";
import { confirmDialog } from "@/lib/confirm";
import { crudThemeStyles } from "@/styles/crudThemeStyles";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";
import { usePathname, useRouter } from "next/navigation";

export default function Visits() {
  const router = useRouter();
  const pathname = usePathname();
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const baseVisitsPath = isAdminRoute ? "/admin/visits" : "/doctor/visits";
  const priorityPath = `${baseVisitsPath}/priority`;
  const allocationPath = isAdminRoute ? "/admin/visit/allocation" : "/doctor/visit/allocation";
  const step = pathname?.includes("/allocation") ? 3 : pathname?.includes("/priority") ? 2 : 1;
  const normalizedPath = (pathname || "").replace(/\/+$/, "");
  const isFormRoute = normalizedPath.endsWith("/form");
  // Doctor routes split the visit list and step-1 form. Admin keeps the
  // existing always-visible process form.
  const isSplitView = !isAdminRoute && Boolean(pathname?.startsWith("/doctor/"));
  const formPath = `${baseVisitsPath}/form`;
  const isProcess = Boolean(pathname?.startsWith("/doctor/") || pathname?.startsWith("/admin/"));
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const [patients, setPatients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [form, setForm] = useState(() => {
    const defaults = {
      patient: "",
      visit_type: "Consultation",
      visit_source: "",
      appointment: "",
      priority: "Normal",
      visit_date: "",
      started_at: "",
      ended_at: "",
      room: "",
      location: "",
      discharge_outcome: "",
      discharge_instructions: "",
      next_appointment: "",
      next_appointment_at: "",
      receipt_amount: "",
      receipt_status: "Pending",
    };
    // Restore the process draft synchronously on first render so step 2/3
    // pages are correct immediately (no mount-effect merge race).
    try {
      const raw = sessionStorage.getItem("visitProcessDraft");
      if (raw) {
        const d = JSON.parse(raw);
        if (d?.form) return { ...defaults, ...d.form };
      }
    } catch (_err) {}
    return defaults;
  });
  const formRef = useRef(form);
  useEffect(() => {
    formRef.current = form;
  }, [form]);
  const [editingId, setEditingId] = useState<any>(() => {
    try {
      const raw = sessionStorage.getItem("visitProcessDraft");
      if (raw) {
        const d = JSON.parse(raw);
        if (d?.editingId) return d.editingId;
      }
    } catch (_err) {}
    return null;
  });
  const [status, setStatus] = useState("");
  const [visitSearch, setVisitSearch] = useState("");
  const effectiveShowForm = isSplitView ? isFormRoute || step > 1 : isProcess ? true : showRegisterForm;

  const DRAFT_KEY = "visitProcessDraft";
  const FLASH_KEY = "visitProcessFlash";

  function persistDraft(nextForm = form, nextEditingId = editingId) {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ form: nextForm, editingId: nextEditingId }));
    } catch (_err) {}
  }

  function clearDraft() {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch (_err) {}
  }

  function validateStep1(f = form) {
    if (!f.patient) return "Patient is required";
    if (!f.visit_type) return "Visit type is required";
    if (!f.visit_source) return "Visit source is required";
    if (f.visit_source === "Appointment" && !f.appointment) return "Linked appointment is required";
    return "";
  }

  function validateStep2(f = form) {
    if (!f.priority) return "Priority is required";
    if (!f.visit_date) return "Visit date and time is required";
    if (!f.started_at) return "Started at is required";
    if (!f.ended_at) return "Ended at is required";
    if (new Date(f.ended_at) < new Date(f.started_at)) return "Ended at must be after started at";
    return "";
  }

  // Auto-advance: completing the current page's fields moves straight to
  // the next page without a Continue tap.
  function advanceToPriority(nextForm = form) {
    if (step !== 1) return;
    if (validateStep1(nextForm) !== "") return;
    setStatus("");
    persistDraft(nextForm, editingId);
    router.push(priorityPath);
  }

  function advanceToAllocation(nextForm = form) {
    if (step !== 2) return;
    if (validateStep1(nextForm) !== "") return;
    const err = validateStep2(nextForm);
    if (err) {
      if (nextForm.priority && nextForm.visit_date && nextForm.started_at && nextForm.ended_at) setStatus(err);
      return;
    }
    setStatus("");
    persistDraft(nextForm, editingId);
    router.push(allocationPath);
  }

  function goBack(path) {
    persistDraft(form, editingId);
    router.push(path);
  }

  useEffect(() => {
    loadPatients();
    loadAppointments();
    loadVisits();

    let draft: any = null;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) draft = JSON.parse(raw);
    } catch (_err) {}
    if (draft?.form) {
      setForm((s) => ({ ...s, ...draft.form }));
      if (draft.editingId) setEditingId(draft.editingId);
    }
    try {
      const flash = sessionStorage.getItem(FLASH_KEY);
      if (flash) {
        setStatus(flash);
        sessionStorage.removeItem(FLASH_KEY);
      }
    } catch (_err) {}

    // One-click start from an appointment: prefill patient + source +
    // linked appointment from ?appointment=<id> and jump to Priority.
    try {
      const apptIdParam = new URLSearchParams(window.location.search).get("appointment");
      if (apptIdParam && step === 1 && isSplitView && !isFormRoute) {
        router.replace(`${formPath}?appointment=${encodeURIComponent(apptIdParam)}`);
      } else if (apptIdParam && step === 1) {
        void API.get(`/appointments/${apptIdParam}/`)
          .then((res) => {
            const a = res.data;
            if (!a?.patient) return;
            const prefill = {
              patient: String(a.patient?.id ?? a.patient ?? ""),
              visit_source: "Appointment",
              appointment: String(a.id ?? apptIdParam),
            };
            const next = { ...formRef.current, ...prefill };
            setForm(next);
            persistDraft(next, editingId);
            setStatus("Appointment loaded — set priority and schedule");
            router.push(priorityPath);
          })
          .catch(() => {});
      }
    } catch (_err) {}

    const f = draft?.form;
    const step1Ok = !!(f?.patient && f?.visit_type && f?.visit_source && (f.visit_source !== "Appointment" || f.appointment));
    const step2Ok = !!(step1Ok && f?.priority && f?.visit_date && f?.started_at);
    if (step === 2 && !step1Ok) router.replace(isSplitView ? formPath : baseVisitsPath);
    else if (step === 3 && !step2Ok) router.replace(step1Ok ? priorityPath : isSplitView ? formPath : baseVisitsPath);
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

  async function loadAppointments() {
    try {
      const res = await API.get("/appointments/");
      setAppointments(toList(res.data));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadVisits(searchTerm: string | null = null) {
    try {
      const q = (searchTerm ?? visitSearch).trim();
      const res = await API.get(q ? `/visits/?limit=200&search=${encodeURIComponent(q)}` : "/visits/?limit=200");
      setVisits(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load visits");
    }
  }

  function clearForm() {
    clearDraft();
    setEditingId(null);
    setForm({
      patient: "",
      visit_type: "Consultation",
      visit_source: "",
      appointment: "",
      priority: "Normal",
      visit_date: "",
      started_at: "",
      ended_at: "",
      room: "",
      location: "",
      discharge_outcome: "",
      discharge_instructions: "",
      next_appointment: "",
      next_appointment_at: "",
      receipt_amount: "",
      receipt_status: "Pending",
    });
  }


  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(baseVisitsPath);
  }
  function nowLocalInput() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    const next = { ...form, [name]: value };
    if (name === "patient") {
      next.appointment = "";
      next.next_appointment = "";
      next.next_appointment_at = "";
    }
    if (name === "visit_source" && value !== "Appointment") {
      next.appointment = "";
    }
    // Convenience: once a start time is set, prefill Ended At in the form
    // state with the current time (still editable). The prefill is NOT part
    // of the auto-advance check below, so setting Start alone never jumps
    // to Allocation — advancing happens on the next field change.
    const stateNext = { ...next };
    if (name === "started_at" && value && !stateNext.ended_at) {
      const now = nowLocalInput();
      stateNext.ended_at = now >= value ? now : value;
    }
    setForm(stateNext);
    if (step === 1) advanceToPriority(next);
    else if (step === 2) advanceToAllocation(next);
  }

  function startEdit(v) {
    setShowRegisterForm(true);
    const nextForm = {
      patient: String(v.patient?.id ?? v.patient ?? ""),
      visit_type: v.visit_type || "Consultation",
      visit_source: v.visit_source || (v.appointment ? "Appointment" : ""),
      appointment: String(v.appointment?.id ?? v.appointment ?? ""),
      priority: v.priority || "Normal",
      visit_date: v.visit_date ? String(v.visit_date).slice(0, 16) : "",
      started_at: v.started_at ? String(v.started_at).slice(0, 16) : "",
      ended_at: v.ended_at ? String(v.ended_at).slice(0, 16) : "",
      room: v.room || "",
      location: v.location || v.location_status || "",
      discharge_outcome: v.discharge_outcome || "",
      discharge_instructions: v.discharge_instructions || "",
      next_appointment: String(v.next_appointment?.id ?? v.next_appointment ?? ""),
      next_appointment_at: v.next_appointment_date ? String(v.next_appointment_date).slice(0, 16) : "",
      receipt_amount: "",
      receipt_status: "Pending",
    };
    setEditingId(v.id);
    setForm(nextForm);
    persistDraft(nextForm, v.id);
    setStatus("Editing visit");
    if (isSplitView) router.push(formPath);
    else if (step !== 1) router.push(baseVisitsPath);
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this visit?")) return;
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
    const err1 = validateStep1();
    if (err1) {
      setStatus(err1);
      if (step !== 1) router.push(isSplitView ? formPath : baseVisitsPath);
      return;
    }
    const err2 = validateStep2();
    if (err2) {
      setStatus(err2);
      if (step !== 2) router.push(priorityPath);
      return;
    }

    const showDischarge = form.discharge_outcome === "Admitted" || form.discharge_outcome === "Completed";
    const payload = {
      patient: form.patient,
      visit_type: form.visit_type,
      priority: form.priority,
      appointment: form.visit_source === "Appointment" ? form.appointment || null : null,
      visit_date: form.visit_date,
      started_at: form.started_at || null,
      ended_at: form.ended_at || null,
      visit_source: form.visit_source || null,
      room: form.room || null,
      location: form.location || null,
      discharge_outcome: form.discharge_outcome || null,
      discharge_instructions: showDischarge ? form.discharge_instructions || null : null,
      next_appointment_at: showDischarge ? form.next_appointment_at || null : null,
    };

    try {
      const wasEditing = !!editingId;
      if (editingId) {
        await API.patch(`/visits/${editingId}/`, payload);
      } else {
        await API.post("/visits/", payload);
      }
      if ((form as any).receipt_amount) {
        try {
          let pat = patients.find((x) => String(x.id) === String(form.patient));
          if (!pat) {
            const detail = await API.get(`/patients/${form.patient}/`);
            pat = detail.data;
          }
          const customerId = pat?.customer?.id ?? pat?.customer;
          if (!customerId) throw new Error("Patient customer not found");
          await API.post("/receipts/", {
            customer: customerId,
            amount: (form as any).receipt_amount,
            date: String(form.visit_date || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
            status: (form as any).receipt_status || "Pending",
          });
        } catch (rerr: any) {
          console.error(rerr);
          setStatus(`Visit saved, but receipt could not be created: ${rerr?.response?.data?.detail || "please add it from Receipts"}`);
          return;
        }
      }
      const msg = wasEditing ? "Visit updated" : "Visit added";
      clearDraft();
      try {
        sessionStorage.setItem(FLASH_KEY, msg);
      } catch (_err) {}
      clearForm();
      if (isProcess) {
        router.push(baseVisitsPath);
      } else {
        setStatus(msg);
        await loadVisits();
      }
    } catch (err) {
      console.error(err);
      setStatus(err?.response?.data?.detail || "Failed to save visit");
    }
  }

  const patientAppointments = appointments.filter(
    (a) => String(a.patient?.id ?? a.patient ?? "") === String(form.patient || "")
  );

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
          <Link href="/doctor/customer"><NavIcon name="customers" />Customers</Link>
          <Link href="/doctor/visits" className="active" aria-current="page"><NavIcon name="visits" />Visits</Link>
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
      {effectiveShowForm && (
      <form onSubmit={step === 3 ? handleSubmit : (e) => e.preventDefault()}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{step === 1 ? "Visit Details" : step === 2 ? "Priority & Schedule" : "Allocation & Discharge"}</h2>

        {step === 1 ? (
        <>
        <label>Patient</label>
        <select name="patient" value={form.patient} onChange={handleChange} required>
          <option value="">Select patient</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>{p.name || p.id}</option>
          ))}
        </select>
        <label>Visit Type</label>
        <select name="visit_type" value={form.visit_type} onChange={handleChange} required>
          <option>Consultation</option>
          <option>Vaccination</option>
          <option>Surgery</option>
          <option>Dental</option>
          <option>Check-up</option>
          <option>Emergency</option>
          <option>Follow-up</option>
        </select>
        <label>Visit Source</label>
        <select name="visit_source" value={form.visit_source} onChange={handleChange} required>
          <option value="">Select visit source</option>
          <option>Appointment</option>
          <option>Walk-in</option>
          <option>Referral</option>
          <option>Emergency</option>
          <option>Telehealth</option>
        </select>
        {form.visit_source === "Appointment" ? (
        <>
        <label>Linked Appointment</label>
        <select name="appointment" value={form.appointment} onChange={handleChange} required>
          <option value="">Select linked appointment</option>
          {patientAppointments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.patient_name || `Patient ${a.patient}`} — {a.date || ""}
            </option>
          ))}
        </select>
        {form.patient && patientAppointments.length === 0 ? <p className="status-msg" style={{ margin: 0 }}>No appointments found for this patient.</p> : null}
        </>
        ) : null}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {isSplitView ? <button type="button" onClick={() => router.push(baseVisitsPath)}>Back to Visits</button> : null}
          {editingId ? <button type="button" onClick={cancelEdit}>Cancel</button> : null}
        </div>
        </>
        ) : null}

        {step === 2 ? (
        <>
        <label>Priority</label>
        <select name="priority" value={form.priority} onChange={handleChange} required>
          <option>Normal</option>
          <option>Urgent</option>
          <option>Emergency</option>
        </select>
        <label>Visit Date and Time</label>
        <input type="datetime-local" name="visit_date" value={form.visit_date} onChange={handleChange} required />
        <label>Started At</label>
        <input type="datetime-local" name="started_at" value={form.started_at} onChange={handleChange} required />
        <label>Ended At</label>
        <input type="datetime-local" name="ended_at" value={form.ended_at} onChange={handleChange} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" onClick={() => goBack(isSplitView ? formPath : baseVisitsPath)}>Back</button>
        </div>
        </>
        ) : null}

        {step === 3 ? (
        <>
        <label>Room</label>
        <input name="room" value={form.room} onChange={handleChange} placeholder="Exam 1, Surgery, ICU…" />
        <label>Location</label>
        <input name="location" value={form.location} onChange={handleChange} placeholder="Clinic, ward, theatre…" />
        <label>Discharge Outcome</label>
        <select name="discharge_outcome" value={form.discharge_outcome} onChange={handleChange}>
          <option value="">Not discharged</option>
          <option>Completed</option>
          <option>Admitted</option>
          <option>Referred</option>
          <option>Deceased</option>
        </select>
        {form.discharge_outcome === "Admitted" || form.discharge_outcome === "Completed" ? (
        <>
        <label>Discharge Instructions</label>
        <textarea name="discharge_instructions" value={form.discharge_instructions} onChange={handleChange} placeholder="Owner instructions" />
        <label>Next Appointment</label>
        <input type="datetime-local" name="next_appointment_at" value={form.next_appointment_at} onChange={handleChange} />
        </>
        ) : null}
        <label>Receipt Amount (optional)</label>
        <input type="number" step="0.01" name="receipt_amount" value={(form as any).receipt_amount || ""} onChange={handleChange} placeholder="Leave blank for no receipt" />
        <label>Receipt Status</label>
        <select name="receipt_status" value={(form as any).receipt_status || "Pending"} onChange={handleChange}>
          <option>Pending</option>
          <option>Paid</option>
          <option>Cancelled</option>
        </select>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" onClick={() => goBack(priorityPath)}>Back</button>
          <button type="submit">{editingId ? "Update Visit" : "Save Visit"}</button>
          {editingId ? <button type="button" onClick={cancelEdit}>Cancel</button> : null}
        </div>
        </>
        ) : null}
      </form>
      )}
      <p className={status ? (/could not|failed|required|not found|already|invalid|must|only images|no appointments|logged customer/i.test(status) ? "status-msg error" : "status-msg success") : "status-msg"}>{status}</p>
      {(step === 1 && (!isSplitView || !isFormRoute)) ? (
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Visits 🐾</h2>
          <input
            type="search"
            placeholder="Search visits..."
            aria-label="Search visits"
            value={visitSearch}
            onChange={(e) => {
              const v = e.target.value;
              setVisitSearch(v);
              loadVisits(v);
            }}
            style={{ width: "auto", flex: "1 1 180px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
          />
{(isSplitView || !isProcess) ? (
          <button
            type="button"
            onClick={() => { if (isSplitView) { clearDraft(); router.push(formPath); } else setShowRegisterForm((v) => !v); }}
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
            {isSplitView ? "+ Register Visit" : showRegisterForm ? "Hide form" : "+ Register Visit"}
          </button>
          ) : null}
        </div>
        {visits.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No visits yet.</p>
        ) : null}
      <div className="crud-list">
        {visits.map((v) => (
          <div key={v.id} className="crud-record-card">
            <strong>{v.patient_name || `Patient ${v.patient}`}</strong>
            <div>{v.visit_date ? String(v.visit_date).replace("T", " ").slice(0, 16) : ""}</div>
            <div>{v.visit_type || "Consultation"} · {v.priority || "Normal"}{v.visit_source ? ` · ${v.visit_source}` : ""}</div>
            {v.started_at || v.ended_at ? (<div>Started: {v.started_at ? String(v.started_at).replace("T", " ").slice(0, 16) : "-"} · Ended: {v.ended_at ? String(v.ended_at).replace("T", " ").slice(0, 16) : "-"}</div>) : null}
            {v.room || v.location ? (<div>{[v.room ? `Room: ${v.room}` : "", v.location ? `Location: ${v.location}` : ""].filter(Boolean).join(" · ")}</div>) : null}
            {v.discharge_outcome ? <div>Outcome: {v.discharge_outcome}</div> : null}
            {v.next_appointment || v.next_appointment_date ? (<div>Next appointment: {v.next_appointment_date ? String(v.next_appointment_date).replace("T", " ").slice(0, 16) : appointments.find((a) => String(a.id) === String(v.next_appointment))?.date || v.next_appointment}</div>) : null}
            <div>
              <button type="button" className="action-btn" onClick={() => startEdit(v)}>Edit</button>
              <button type="button" className="action-btn" onClick={() => handleDelete(v.id)}>Delete</button>
            </div>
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







