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
  { label: "Customers", icon: "customers", href: "/doctor/customer" },
  { label: "Visits", icon: "visits", href: "/doctor/visits" },
  { label: "Treatments", icon: "treatments", href: "/doctor/treatments" },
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
  const raw = row?.customer?.id ?? row?.customer ?? row?.customerId ?? row?.customer_id;
  return String(raw ?? "") === String(customerId);
}

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  const [details, setDetails] = useState<CustomerDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await API.get("/customers/");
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
        API.get(`/customers/${customer.id}/`),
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
        .layout{display:flex;gap:20px;padding:20px;min-height:100vh;background:url("/assets/bg.jpg") center/cover}
        .sidebar{box-sizing:border-box;display:flex;flex-direction:column;width:260px;background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:20px;position:sticky;top:20px;height:calc(100dvh - 40px);overflow-y:auto}
        .nav a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;text-decoration:none;color:#111;font-weight:700;margin-bottom:8px}
        .nav a.active,.nav a:hover{background:#000;color:#fff}
        .main{flex:1;min-width:0}
        .card{background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border-radius:18px;padding:18px;box-shadow:0 18px 40px rgba(0,0,0,.18)}
        .customers-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
        .customer-card{min-width:0;display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(17,17,17,.09);border-radius:18px;background:linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,255,255,.78));box-shadow:0 12px 30px rgba(17,17,17,.13)}
        .customer-card__head{display:flex;align-items:center;gap:10px;padding:12px;background:rgba(17,17,17,.05);border-bottom:1px solid rgba(17,17,17,.07)}
        .customer-card__avatar{flex:none;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#111;color:#fff;font-weight:800;font-size:15px}
        .customer-card__title{min-width:0}
        .customer-card__name{display:block;font-size:16px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .customer-card__sub{display:block;color:#666;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .customer-card__body{flex:1;display:flex;flex-direction:column;gap:5px;padding:12px}
        .customer-card__line{color:#333;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .customer-card__missing{color:#888;font-style:italic}
        .view-btn{width:100%;min-height:38px;margin-top:auto;padding:8px 6px;border-radius:999px;background:#111;border:1px solid #111;color:#fff;font-size:13px;font-weight:700;cursor:pointer}
        .view-btn:hover{background:#000;color:#fff}
        @media (max-width: 900px){
          .layout{flex-direction:column;padding:14px;gap:12px}
          .sidebar{width:100%;height:auto;position:static}
        }
        @media (max-width: 640px){
          .layout{padding:10px}
          .card{padding:12px}
          .customers-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
          .customer-card{border-radius:16px}
          .customer-card__head{padding:10px}
          .customer-card__avatar{width:36px;height:36px;font-size:13px}
          .customer-card__body{padding:10px;gap:4px}
          .customer-card__name{font-size:14px}
          .customer-card__sub{font-size:11px}
          .customer-card__line{font-size:12px}
          .view-btn{min-height:36px;font-size:12px;padding:7px 4px}
        }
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
            {customers.map((c) => {
              const displayName = c.full_name || c.username || `Customer ${c.id}`;
              const initials = displayName.trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("").toUpperCase() || "C";
              const subLabel = c.full_name && c.username ? `@${c.username}` : c.email || "";
              return (
              <div key={c.id} className="customer-card">
                <div className="customer-card__head">
                  <span className="customer-card__avatar" aria-hidden="true">{initials}</span>
                  <div className="customer-card__title">
                    <strong className="customer-card__name">{displayName}</strong>
                    {subLabel ? <span className="customer-card__sub">{subLabel}</span> : null}
                  </div>
                </div>
                <div className="customer-card__body">
                  {c.phone ? <div className="customer-card__line">{c.phone}</div> : <div className="customer-card__line customer-card__missing">No phone recorded</div>}
                  {c.email ? <div className="customer-card__line" title={c.email}>{c.email}</div> : null}
                  <button
                    type="button"
                    className="view-btn"
                    onClick={() => handleView(c)}
                    aria-expanded={selected?.id === c.id}
                  >
                    View
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
