"use client";

﻿import React, { useEffect, useRef, useState } from "react";
import API from "@/lib/api";
import { confirmDialog } from "@/lib/confirm";
import { crudThemeStyles } from "@/styles/crudThemeStyles";
import { generatePatientReportPdf, loadPatientReportData } from "@/utils/patientReportPdf";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";
import { usePathname, useRouter } from "next/navigation";

export default function Documents() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const router = useRouter();
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const basePath = isAdminRoute ? "/admin/documents" : "/doctor/documents";
  const formPath = `${basePath}/form`;
  const normalizedPath = (pathname || "").replace(/\/+$/, "");
  const isFormRoute = normalizedPath.endsWith("/form");
  // Split view: doctor list and registration form live on separate routes.
  // Admin routes keep the previous inline form behavior.
  const isSplitView = !isAdminRoute && Boolean(pathname?.startsWith("/doctor/"));
  const showList = !isSplitView || !isFormRoute;
  const EDIT_KEY = "documentEditDraft";
  const FLASH_KEY = "documentFlash";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const fileRef = useRef<any>(null);
  const [patients, setPatients] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [reportPatientId, setReportPatientId] = useState("");
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [form, setForm] = useState({
    patient: "",
    title: "",
    file: null,
    description: "",
    expiry_date: "",
  });

  useEffect(() => {
    loadPatients();
    loadCustomers();
    loadDocuments();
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

  async function loadPatients() {
    try {
      const res = await API.get("/patients/");
      setPatients(toList(res.data));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadCustomers() {
    try {
      const res = await API.get("/customers/");
      setCustomers(toList(res.data));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadDocuments(termArg: string | null = null, typeArg: string | null = null) {
    try {
      const params = new URLSearchParams({ include_file: "1", limit: "200" });
      const q = (termArg ?? searchTerm).trim();
      if (q) params.set("search", q);
      const ty = (typeArg ?? typeFilter).trim();
      if (ty) params.set("document_type", ty);
      const res = await API.get(`/documents/?${params.toString()}`);
      setDocuments(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load documents");
    }
  }

  function handleChange(e) {
    const { name, value, files } = e.target;
    if (name === "file") {
      setForm((s) => ({ ...s, file: files?.[0] || null }));
      return;
    }
    setForm((s) => ({ ...s, [name]: value }));
  }

  function clearForm() {
    try { sessionStorage.removeItem(EDIT_KEY); } catch (_err) {}
    setEditingId(null);
    setForm({ patient: "", title: "", file: null, description: "", expiry_date: "" });
    if (fileRef.current) fileRef.current.value = "";
  }


  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(basePath);
  }
  function startEdit(d) {
    const nextForm = {
      patient: String(d.patient?.id ?? d.patient ?? ""),
      title: d.title || "",
      file: null,
      description: d.description || "",
      expiry_date: d.expiry_date || "",
    };
    setShowRegisterForm(true);
    setEditingId(d.id);
    setForm(nextForm);
    if (fileRef.current) fileRef.current.value = "";
    if (isSplitView) {
      try { sessionStorage.setItem(EDIT_KEY, JSON.stringify({ editingId: d.id, form: nextForm })); } catch (_err) {}
      router.push(formPath);
    }
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this document?")) return;
    try {
      await API.delete(`/documents/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Document deleted");
      await loadDocuments();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete document");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.patient || !form.title) {
      setStatus("Patient and title are required");
      return;
    }

    const fd = new FormData();
    fd.append("patient", form.patient);
    fd.append("title", form.title);
    fd.append("description", form.description || "");
    fd.append("expiry_date", (form as any).expiry_date || "");
    if (form.file) fd.append("file", form.file);

    try {
      if (editingId) {
        await API.patch(`/documents/${editingId}/`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        if (!form.file) {
          setStatus("File is required for new document");
          return;
        }
        await API.post("/documents/", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }
      const msg = editingId ? "Document updated" : "Document added";
      clearForm();
      if (isSplitView) {
        try { sessionStorage.setItem(FLASH_KEY, msg); } catch (_err) {}
        router.push(basePath);
        return;
      }
      setStatus(msg);
      await loadDocuments();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save document");
    }
  }

  async function handleGeneratePdf() {
    if (!reportPatientId) {
      setStatus("Select patient for report");
      return;
    }
    setGeneratingPdf(true);
    setStatus("");
    try {
      const { patient, customer, sections } = await loadPatientReportData(API, reportPatientId);
      await generatePatientReportPdf({ patient, customer, sections });
      setStatus("PDF report downloaded");
    } catch (err) {
      console.error(err);
      setStatus("Failed to generate PDF report");
    } finally {
      setGeneratingPdf(false);
    }
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <div className="crud-shell">
      {isAdmin ? (
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/documents" />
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
          <Link href="/doctor/medical-notes"><NavIcon name="medical-notes" />Medical Notes</Link>
          <Link href="/doctor/medications"><NavIcon name="medications" />Medications</Link>
          <Link href="/doctor/documents" className="active" aria-current="page"><NavIcon name="documents" />Documents</Link>
          <Link href="/doctor/receipts"><NavIcon name="receipts" />Receipts</Link>
        </nav>
        <div className="sidebar-profile">
          <a className="logout-btn" href="/logout?role=doctor">Logout</a>
        </div>
      </aside>
      )}
      <main className="crud-main">
      <div className="crud-content">
      {showList ? (
      <div className="crud-record-card">
        <h3>Generate Full Patient PDF Report 🐾</h3>
        <label>Patient For Report</label>
        <select value={reportPatientId} onChange={(e) => setReportPatientId(e.target.value)}>
          <option value="">Select patient</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name || p.patient_id || p.id}
            </option>
          ))}
        </select>
        <button type="button" onClick={handleGeneratePdf} disabled={generatingPdf}>
          {generatingPdf ? "Generating..." : "Download Full PDF"}
        </button>
      </div>
      ) : null}
      {(isSplitView ? isFormRoute : showRegisterForm) && (
      <form onSubmit={handleSubmit}>
        <label>Patient</label>
        <select name="patient" value={form.patient} onChange={handleChange} required>
          <option value="">Select patient</option>
          {patients.map((p) => <option key={p.id} value={p.id}>{p.name || p.id}</option>)}
        </select>
        <label>Title</label>
        <input name="title" value={form.title} onChange={handleChange} placeholder="Title" required list="document-types" />
        <datalist id="document-types">
          <option value="Rabies Certificate" />
          <option value="Spay/Neuter Certificate" />
          <option value="Vaccination" />
          <option value="Referral" />
          <option value="Other" />
        </datalist>
        <label>File</label>
        <input ref={fileRef} type="file" name="file" onChange={handleChange} />
        <label>Description</label>
        <textarea name="description" value={form.description} onChange={handleChange} placeholder="Description" />
        <label>Expiry Date</label>
        <input type="date" name="expiry_date" value={(form as any).expiry_date || ""} onChange={handleChange} />
        <button type="submit">{editingId ? "Update Document" : "Add Document"}</button>
        {isSplitView ? <button type="button" onClick={() => router.push(basePath)}>Back to Documents</button> : null}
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Documents 🐾</h2>
          <input
            type="search"
            placeholder="Search documents..."
            aria-label="Search documents"
            value={searchTerm}
            onChange={(e) => {
              const v = e.target.value;
              setSearchTerm(v);
              loadDocuments(v, typeFilter);
            }}
            style={{ width: "auto", flex: "1 1 160px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
          />
          <select
            aria-label="Filter by document type"
            value={typeFilter}
            onChange={(e) => {
              const v = e.target.value;
              setTypeFilter(v);
              loadDocuments(searchTerm, v);
            }}
            style={{ width: "auto", padding: "8px 12px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111", fontWeight: 700 }}
          >
            <option value="">All types</option>
            <option>Rabies Certificate</option>
            <option>Spay/Neuter Certificate</option>
            <option>Vaccination</option>
            <option>Referral</option>
            <option>Other</option>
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
            {isSplitView ? "+ Register Document" : showRegisterForm ? "Hide form" : "+ Register Document"}
          </button>
        </div>
        {documents.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No documents yet.</p>
        ) : null}
      <div className="crud-list">
      {documents.map((d) => (
        <div key={d.id} className="crud-record-card">
          <strong>{d.title || "Document"}</strong>
          <div>
            {d.patient_name || d.patient}{" "}
            {(() => {
              const pid = String(d.patient?.id ?? d.patient ?? "");
              const p = patients.find((x) => String(x.id ?? x.patient_id) === pid);
              const cid = p?.customer?.id ?? p?.customer_id ?? p?.customer;
              const c = customers.find((x) => String(x.id ?? x.customer_id) === String(cid));
              return c ? `| Customer: ${c.full_name || c.username || c.id}` : "";
            })()}
          </div>
          {d.expiry_date ? (
            <div style={{ color: d.is_expired ? "#b3261e" : d.days_until_expiry !== null && d.days_until_expiry !== undefined && d.days_until_expiry <= 30 ? "#b25f00" : "inherit", fontWeight: d.is_expired ? 700 : 400 }}>
              Expires: {d.expiry_date}
              {d.is_expired ? " (Expired)" : d.days_until_expiry !== null && d.days_until_expiry !== undefined && d.days_until_expiry <= 30 ? ` (Due in ${d.days_until_expiry} days)` : ""}
            </div>
          ) : null}
          {d.file ? <a href={d.file} target="_blank" rel="noreferrer">View</a> : null}
          <div>
            <button type="button" className="action-btn" onClick={() => startEdit(d)}>Edit</button>
            <button type="button" className="action-btn" onClick={() => handleDelete(d.id)}>Delete</button>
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






