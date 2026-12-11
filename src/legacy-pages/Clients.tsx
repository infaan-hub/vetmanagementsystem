"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";

const NAV_ITEMS = [
  { label: "Dashboard", icon: "dashboard", href: "/doctor-dashboard" },
  { label: "Overview", icon: "overview", href: "/doctor/overview" },
  { label: "Patients", icon: "patients", href: "/patients" },
  { label: "Appointments", icon: "appointments", href: "/appointments" },
  { label: "Customers", icon: "clients", href: "/doctor/customer" },
  { label: "Visits", icon: "visits", href: "/doctor/visits" },
  { label: "Treatments", icon: "treatments", href: "/doctor/treatments" },
  { label: "Allergies", icon: "allergies", href: "/doctor/allergies" },
  { label: "Vitals", icon: "vitals", href: "/doctor/vitals" },
  { label: "Medical Notes", icon: "medical-notes", href: "/doctor/medical-notes" },
  { label: "Medications", icon: "medications", href: "/doctor/medications" },
  { label: "Documents", icon: "documents", href: "/doctor/documents" },
  { label: "Receipts", icon: "receipts", href: "/doctor/receipts" },
];

type Customer = {
  id: number;
  full_name: string;
  phone: string;
  username?: string;
  email?: string;
  user?: number;
};

type CustomerDetails = {
  patients: number | null;
  appointments: number | null;
  receipts: number | null;
  patientNames: string[];
};

function toList(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function belongsToCustomer(row: any, customerId: number): boolean {
  const raw = row?.client?.id ?? row?.client ?? row?.clientId ?? row?.client_id;
  return String(raw ?? "") === String(customerId);
}

export default function Clients() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  const [details, setDetails] = useState<CustomerDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await API.get("/clients/");
        setCustomers(toList(res.data));
      } catch (err) {
        console.error(err);
        setStatus("Could not load customers");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  async function handleView(customer: Customer) {
    setSelected(customer);
    setDetails(null);
    setDetailsLoading(true);
    try {
      const [oneRes, patientsRes, appointmentsRes, receiptsRes] = await Promise.allSettled([
        API.get(`/clients/${customer.id}/`),
        API.get("/patients/"),
        API.get("/appointments/"),
        API.get("/receipts/"),
      ]);
      if (oneRes.status === "fulfilled" && oneRes.value.data) {
        setSelected({ ...customer, ...oneRes.value.data });
      }
      const countOrNull = (
        result: PromiseSettledResult<any>,
        predicate: (row: any) => boolean
      ): number | null => {
        if (result.status !== "fulfilled") return null;
        return toList(result.value.data).filter(predicate).length;
      };
      const patientRows =
        patientsRes.status === "fulfilled"
          ? toList(patientsRes.value.data).filter((p) => belongsToCustomer(p, customer.id))
          : [];
      setDetails({
        patients: countOrNull(patientsRes, (p) => belongsToCustomer(p, customer.id)),
        appointments: countOrNull(appointmentsRes, (a) => belongsToCustomer(a, customer.id)),
        receipts: countOrNull(receiptsRes, (r) => belongsToCustomer(r, customer.id)),
        patientNames: patientRows.map((p) => p.name || `Patient ${p.id}`),
      });
    } finally {
      setDetailsLoading(false);
    }
  }

  return (
    <div className="layout">
      <style>{`
        .layout{display:flex;gap:20px;padding:24px;min-height:100vh;background:url("https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg") center/cover}
        .sidebar{display:flex;flex-direction:column;width:260px;background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:20px}
        .nav a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;text-decoration:none;color:#111;font-weight:700;margin-bottom:8px}
        .nav a.active,.nav a:hover{background:#000;color:#fff}
        .main{flex:1;min-width:0}
        .card{background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:18px;box-shadow:0 18px 40px rgba(0,0,0,.18)}
        .customers-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
        .customer-card{background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:16px;padding:14px;box-shadow:0 10px 24px rgba(0,0,0,.1)}
        .view-btn{width:auto;margin-top:10px;padding:7px 14px;border-radius:999px;background:#fff;border:1px solid rgba(0,0,0,.2);color:#111;font-weight:700;cursor:pointer}
        .view-btn:hover{background:#111;color:#fff}
        .details-row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid rgba(0,0,0,.08);font-size:14px}
        .details-row:first-of-type{border-top:none}
      `}</style>

      <aside className="sidebar">
        <SidebarBrand />
        <h2>VMS Doctor Panel</h2>
        <nav className="nav" aria-label="Doctor panel">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={item.href === "/doctor/customer" ? "active" : undefined}
              aria-current={item.href === "/doctor/customer" ? "page" : undefined}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-profile">
          <a className="logout-btn" href="/logout?role=doctor">Logout</a>
        </div>
      </aside>

      <main className="main">
        <p style={{ margin: "0 0 8px", fontWeight: 700 }}>{status}</p>

        {selected && (
          <section
            className="card"
            style={{ marginBottom: 14 }}
            aria-label={`Customer details for ${selected.full_name || selected.username || "customer"}`}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
                marginBottom: 8,
              }}
            >
              <h2 style={{ margin: 0, fontSize: 20 }}>Customer Details</h2>
              <button
                type="button"
                className="view-btn"
                style={{ marginTop: 0 }}
                onClick={() => {
                  setSelected(null);
                  setDetails(null);
                }}
              >
                Close
              </button>
            </div>
            {detailsLoading ? (
              <p style={{ margin: 0, color: "#555" }}>Loading customer details…</p>
            ) : (
              <>
                <div className="details-row">
                  <span>Full name</span>
                  <strong>{selected.full_name || "—"}</strong>
                </div>
                <div className="details-row">
                  <span>Username</span>
                  <strong>{selected.username || "—"}</strong>
                </div>
                <div className="details-row">
                  <span>Email</span>
                  <strong>{selected.email || "—"}</strong>
                </div>
                <div className="details-row">
                  <span>Phone</span>
                  <strong>{selected.phone || "—"}</strong>
                </div>
                <div className="details-row">
                  <span>Patients</span>
                  <strong>{details?.patients ?? "—"}</strong>
                </div>
                <div className="details-row">
                  <span>Appointments</span>
                  <strong>{details?.appointments ?? "—"}</strong>
                </div>
                <div className="details-row">
                  <span>Receipts</span>
                  <strong>{details?.receipts ?? "—"}</strong>
                </div>
                {details && details.patientNames.length > 0 ? (
                  <div className="details-row">
                    <span>Patient names</span>
                    <strong style={{ textAlign: "right" }}>{details.patientNames.join(", ")}</strong>
                  </div>
                ) : null}
              </>
            )}
          </section>
        )}

        <section
          className="card"
          aria-label="All customers"
        >
          <h2 style={{ margin: "0 0 12px", fontSize: 20 }}>Customers 🐾</h2>
          {loading ? (
            <p style={{ margin: 0, color: "#555" }}>Loading customers…</p>
          ) : customers.length === 0 ? (
            <p style={{ margin: 0, color: "#555" }}>No customers yet.</p>
          ) : null}
          <div className="customers-grid">
            {customers.map((c) => (
              <div key={c.id} className="customer-card">
                <strong>{c.full_name || c.username || `Customer ${c.id}`}</strong>
                <div>{c.phone || "No phone recorded"}</div>
                {c.email ? <div>{c.email}</div> : null}
                <button
                  type="button"
                  className="view-btn"
                  onClick={() => handleView(c)}
                  aria-expanded={selected?.id === c.id}
                >
                  View
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
