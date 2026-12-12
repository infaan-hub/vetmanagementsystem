"use client";

import React, { useEffect, useState } from "react";
import { confirmDialog } from "@/lib/confirm";
import API from "@/lib/api";
import { generateReceiptPdf } from "@/utils/receiptPdf";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";
import { usePathname, useRouter } from "next/navigation";

export default function Receipts() {
  const isAdmin = typeof window !== "undefined" && getRole() === "admin";
  const router = useRouter();
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const basePath = isAdminRoute ? "/admin/receipts" : "/doctor/receipts";
  const formPath = `${basePath}/form`;
  const normalizedPath = (pathname || "").replace(/\/+$/, "");
  const isFormRoute = normalizedPath.endsWith("/form");
  // Split view: doctor list and registration form live on separate routes.
  // Admin routes keep the previous inline form behavior.
  const isSplitView = !isAdminRoute && Boolean(pathname?.startsWith("/doctor/"));
  const showList = !isSplitView || !isFormRoute;
  const EDIT_KEY = "receiptEditDraft";
  const FLASH_KEY = "receiptFlash";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({
    amount: "",
    date: "",
    status: "Pending",
    customer: "",
  });

  useEffect(() => {
    loadReceipts();
    loadCustomers();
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

  async function loadReceipts(termArg: string | null = null, statusArg: string | null = null) {
    try {
      const params = new URLSearchParams({ limit: "200" });
      const q = (termArg ?? searchTerm).trim();
      if (q) params.set("search", q);
      const st = (statusArg ?? statusFilter).trim();
      if (st) params.set("status", st);
      const res = await API.get(`/receipts/?${params.toString()}`);
      setReceipts(toList(res.data));
    } catch (err) {
      console.error(err);
      setStatus("Could not load receipts");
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

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  function clearForm() {
    try { sessionStorage.removeItem(EDIT_KEY); } catch (_err) {}
    setEditingId(null);
    setForm({ amount: "", date: "", status: "Pending", customer: "" });
  }


  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(basePath);
  }
  function startEdit(r) {
    const nextForm = {
      amount: r.amount || "",
      date: r.date || "",
      status: r.status || "Pending",
      customer: String(r.customer?.id ?? r.customer ?? ""),
    };
    setShowRegisterForm(true);
    setEditingId(r.id);
    setForm(nextForm);
    setStatus("Editing receipt");
    if (isSplitView) {
      try { sessionStorage.setItem(EDIT_KEY, JSON.stringify({ editingId: r.id, form: nextForm })); } catch (_err) {}
      router.push(formPath);
    }
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this receipt?")) return;
    try {
      await API.delete(`/receipts/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Receipt deleted");
      await loadReceipts();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete receipt");
    }
  }

  async function handleInvoice(r) {
    try {
      const customer = customers.find((c) => String(c.id) === String(r.customer?.id ?? r.customer));
      await generateReceiptPdf(r, customer || { full_name: r.customer_name });
      setStatus("Invoice downloaded");
    } catch (err) {
      console.error(err);
      setStatus("Failed to generate invoice");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.amount || !form.date || !form.customer) {
      setStatus("Amount, date and customer are required");
      return;
    }
    const payload = {
      amount: form.amount,
      date: form.date,
      status: form.status,
      customer: form.customer,
    };
    try {
      if (editingId) {
        await API.patch(`/receipts/${editingId}/`, payload);
      } else {
        await API.post("/receipts/", payload);
      }
      const msg = editingId ? "Receipt updated" : "Receipt added";
      clearForm();
      if (isSplitView) {
        try { sessionStorage.setItem(FLASH_KEY, msg); } catch (_err) {}
        router.push(basePath);
        return;
      }
      setStatus(msg);
      await loadReceipts();
    } catch (err) {
      console.error(err);
      setStatus("Failed to save receipt");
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
        <AdminSidebar variant="sidebar" activeHref="/admin/receipts" />
      ) : (
      <aside className="sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="nav" aria-label="Doctor panel">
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
          <Link href="/doctor/documents"><NavIcon name="documents" />Documents</Link>
          <Link href="/doctor/receipts" className="active" aria-current="page"><NavIcon name="receipts" />Receipts</Link>
        </nav>
        <div className="sidebar-profile">
          <a className="logout-btn" href="/logout?role=doctor">Logout</a>
        </div>
      </aside>
      )}

      <main className="main">
        {(isSplitView ? isFormRoute : showRegisterForm) && (
<section className="form-card">
          <form onSubmit={handleSubmit}>
            <div className="grid">
              <div>
                <label>Amount</label>
                <input type="number" step="0.01" name="amount" value={form.amount} onChange={handleChange} required />
              </div>
              <div>
                <label>Date</label>
                <input type="date" name="date" value={form.date} onChange={handleChange} required />
              </div>
              <div>
                <label>Status</label>
                <select name="status" value={form.status} onChange={handleChange}>
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div className="full">
                <label>Customer</label>
                <select name="customer" value={form.customer} onChange={handleChange} required>
                  <option value="">Select customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.full_name || c.username || c.id}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="actions">
              <button type="submit" className="action-btn">
                {editingId ? "Update Receipt" : "Add Receipt"}
              </button>
              {isSplitView ? <button type="button" className="action-btn" onClick={() => router.push(basePath)}>Back to Receipts</button> : null}
              {editingId ? <button type="button" className="action-btn" onClick={cancelEdit}>Cancel</button> : null}
            </div>
          </form>
          </section>
        )}
        <p className="status">{status}</p>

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
          <h2 style={{ margin: 0, fontSize: 20 }}>Receipts 🐾</h2>
          <input
            type="search"
            placeholder="Search receipts..."
            aria-label="Search receipts"
            value={searchTerm}
            onChange={(e) => {
              const v = e.target.value;
              setSearchTerm(v);
              loadReceipts(v, statusFilter);
            }}
            style={{ width: "auto", flex: "1 1 160px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
          />
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              const v = e.target.value;
              setStatusFilter(v);
              loadReceipts(searchTerm, v);
            }}
            style={{ width: "auto", padding: "8px 12px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111", fontWeight: 700 }}
          >
            <option value="">All statuses</option>
            <option>Pending</option>
            <option>Paid</option>
            <option>Cancelled</option>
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
            {isSplitView ? "+ Register Receipt" : showRegisterForm ? "Hide form" : "+ Register Receipt"}
          </button>
        </div>
        {receipts.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>No receipts yet.</p>
        ) : null}
          <div className="list">
          {receipts.map((r) => (
            <article key={r.id} className="record-card">
              <strong>Receipt {r.id}</strong>
              <div>Amount: {r.amount}</div>
              <div>Date: {r.date}</div>
              <div>Status: {r.status}</div>
              <div className="actions">
                <button type="button" className="action-btn" onClick={() => startEdit(r)}>Edit</button>
                <button type="button" className="action-btn" onClick={() => handleInvoice(r)}>Invoice</button>
                <button type="button" className="action-btn" onClick={() => handleDelete(r.id)}>Delete</button>
              </div>
            </article>
          ))}
          </div>
        </section>
      ) : null}
      </main>
    </div>
  );
}
