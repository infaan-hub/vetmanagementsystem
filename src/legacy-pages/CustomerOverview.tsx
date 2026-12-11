"use client";

import React, { useEffect, useState } from "react";
import API from "@/lib/api";
import { generatePatientReportPdf, loadPatientReportData } from "@/utils/patientReportPdf";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";

export default function CustomerOverview() {
  const [data, setData] = useState<any>({
    allergies: [],
    visits: [],
    vitals: [],
    medical_notes: [],
    medications: [],
    documents: [],
    treatments: [],
  });
  const [activeTab, setActiveTab] = useState("allergies");
  const [menuOpen, setMenuOpen] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function toList(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.results)) return payload.results;
    return [];
  }

  useEffect(() => {
    async function fetchAll() {
      setLoading(true);
      setError("");
      try {
        const endpoints = {
          allergies: "/vitals/",
          visits: "/visits/",
          vitals: "/vitals/",
          medical_notes: "/medical-notes/",
          medications: "/medications/",
          documents: "/documents/?include_file=1",
          treatments: "/treatments/",
        };

        const keys = Object.keys(endpoints);
        const [patientsRes, ...responses] = await Promise.allSettled([
          API.get("/patients/"),
          ...keys.map((k) => API.get(endpoints[k])),
        ]);

        if (patientsRes.status === "fulfilled") {
          const patientList = toList(patientsRes.value.data);
          setPatients(patientList);
          if (patientList.length === 1) {
            setSelectedPatientId(String(patientList[0].id ?? patientList[0].patient_id));
          }
        } else {
          setPatients([]);
        }

        const next = { ...data };
        keys.forEach((k, idx) => {
          if (responses[idx].status === "fulfilled") {
            next[k] = toList(responses[idx].value.data);
          } else {
            next[k] = [];
          }
        });

        setData(next);
      } catch (err) {
        console.error(err);
        setError("Failed to load overview data.");
      } finally {
        setLoading(false);
      }
    }

    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const username = localStorage.getItem("username") || "Customer";
  const email = localStorage.getItem("email") || "Not available";

  async function handleDownloadPdf() {
    if (!selectedPatientId) {
      setError("Select patient first");
      return;
    }
    setPdfLoading(true);
    setError("");
    try {
      const { patient, customer, sections } = await loadPatientReportData(API, selectedPatientId);
      await generatePatientReportPdf({ patient, customer, sections });
    } catch (err) {
      console.error(err);
      setError("Failed to download PDF report");
    } finally {
      setPdfLoading(false);
    }
  }

  return (
    <div className="layout">
      <style>{`
:root{
  --primary:#000;
}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{
  font-family:"Segoe UI",Tahoma,Verdana,sans-serif;
  background-image:url("/assets/bg.jpg");
  background-size:cover;
  background-position:center;
  color:#111;
}
      `}</style>

      <aside className="sidebar">
        <SidebarBrand />
        <h2>VMS Customer Panel</h2>
        <nav className="nav" aria-label="Customer panel">
          <Link href="/customer-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
          <Link href="/overview" className="active" aria-current="page"><NavIcon name="overview" />Overview</Link>
          <Link href="/appointments"><NavIcon name="appointments" />Appointments</Link>
          <Link href="/patients"><NavIcon name="patients" />Patients</Link>
        </nav>
        <div className="sidebar-profile">
          <p className="sidebar-profile-name">{username}</p>
          <p className="sidebar-profile-email">{email}</p>
          <a className="logout-btn" href="/logout?role=customer">Logout</a>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          
          <p className="page-desc">A clear snapshot of patient care for every customer.</p>
          <div className="profile">
            <button className="profile-btn" id="profileBtn" onClick={() => setMenuOpen((v) => !v)}>
              {username}
            </button>
            <div className={`profile-menu ${menuOpen ? "show" : ""}`} id="profileMenu">
              <p>
                <strong>Name</strong>
                <br />
                {username}
              </p>
              <p>
                <strong>Email</strong>
                <br />
                {email}
              </p>
              <a href="/logout?role=customer">Logout</a>
            </div>
          </div>
        </div>

        <section className="content">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
            <select value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)}>
              <option value="">Select patient for PDF</option>
              {patients.map((p) => (
                <option key={p.id ?? p.patient_id} value={p.id ?? p.patient_id}>
                  {p.name || p.patient_id || p.id}
                </option>
              ))}
            </select>
            <button type="button" className="section-tab active" onClick={handleDownloadPdf} disabled={pdfLoading}>
              {pdfLoading ? "Generating PDF..." : "Download Full PDF"}
            </button>
          </div>

          <div className="section-tabs">
            <button className={`section-tab ${activeTab === "allergies" ? "active" : ""}`} onClick={() => setActiveTab("allergies")}>
              Allergies
            </button>
            <button className={`section-tab ${activeTab === "visits" ? "active" : ""}`} onClick={() => setActiveTab("visits")}>
              Visits
            </button>
            <button className={`section-tab ${activeTab === "vitals" ? "active" : ""}`} onClick={() => setActiveTab("vitals")}>
              Vitals
            </button>
            <button className={`section-tab ${activeTab === "medical_notes" ? "active" : ""}`} onClick={() => setActiveTab("medical_notes")}>
              Medical Notes
            </button>
            <button className={`section-tab ${activeTab === "medications" ? "active" : ""}`} onClick={() => setActiveTab("medications")}>
              Medications
            </button>
            <button className={`section-tab ${activeTab === "documents" ? "active" : ""}`} onClick={() => setActiveTab("documents")}>
              Documents
            </button>
            <button className={`section-tab ${activeTab === "treatments" ? "active" : ""}`} onClick={() => setActiveTab("treatments")}>
              Treatments
            </button>
          </div>

          {loading ? <p>Loading overview...</p> : null}
          {error ? <p style={{ color: "crimson", fontWeight: 700 }}>{error}</p> : null}

          {activeTab === "allergies" ? (
            <div className="overview-section" id="allergies-tab">
              <h2>Allergies 🐾</h2>
              <table className="overview-table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Severity</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {data.allergies.filter((a) => a.allergy_description || a.allergy).length ? (
                    data.allergies.filter((a) => a.allergy_description || a.allergy).map((allergy, idx) => (
                      <tr key={allergy.id ?? `allergy-${idx}`}>
                        <td>{allergy.patient_name || allergy.patient?.name || allergy.patient || "-"}</td>
                        <td>{allergy.allergy_severity || allergy.severity_level || "-"}</td>
                        <td>{allergy.allergy_description || allergy.allergy || allergy.description || "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3}>No allergies found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "visits" ? (
            <div className="overview-section" id="visits-tab">
              <h2>Visits 🐾</h2>
              <table className="overview-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Doctor</th>
                    <th>Discharge</th>
                  </tr>
                </thead>
                <tbody>
                  {data.visits.length ? (
                    data.visits.map((visit, idx) => (
                      <tr key={visit.id ?? `visit-${idx}`}>
                        <td>{visit.visit_date ? new Date(visit.visit_date).toLocaleString() : "-"}</td>
                        <td>{visit.veterinarian_name || visit.veterinarian?.full_name || visit.veterinarian || "-"}</td>
                        <td>{visit.discharge_instructions || visit.discharge_outcome || "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3}>No visits found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "vitals" ? (
            <div className="overview-section" id="vitals-tab">
              <h2>Vitals 🐾</h2>
              <table className="overview-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Weight (lbs)</th>
                    <th>Temperature</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {data.vitals.length ? (
                    data.vitals.map((vital, idx) => (
                      <tr key={vital.id ?? `vital-${idx}`}>
                        <td>{vital.recorded_at ? new Date(vital.recorded_at).toLocaleString() : "-"}</td>
                        <td>{vital.weight_lbs ?? "-"}</td>
                        <td>{vital.temperature ?? "-"}</td>
                        <td>{vital.notes || "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4}>No vitals found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "medical_notes" ? (
            <div className="overview-section" id="medical_notes-tab">
              <h2>Medical Notes 🐾</h2>
              <table className="overview-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Doctor</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {data.medical_notes.length ? (
                    data.medical_notes.map((note, idx) => (
                      <tr key={note.id ?? `note-${idx}`}>
                        <td>{note.created_at ? new Date(note.created_at).toLocaleString() : "-"}</td>
                        <td>{note.veterinarian_name || note.veterinarian || "-"}</td>
                        <td>{note.note || "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3}>No medical notes found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "medications" ? (
            <div className="overview-section" id="medications-tab">
              <h2>Medications 🐾</h2>
              <table className="overview-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Dosage</th>
                    <th>Frequency</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {data.medications.length ? (
                    data.medications.map((med, idx) => (
                      <tr key={med.id ?? `med-${idx}`}>
                        <td>{med.name || "-"}</td>
                        <td>{med.dosage || "-"}</td>
                        <td>{med.frequency || "-"}</td>
                        <td>{med.duration || "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4}>No medications found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "documents" ? (
            <div className="overview-section" id="documents-tab">
              <h2>Documents 🐾</h2>
              <table className="overview-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Issued Date</th>
                    <th>Expiry</th>
                    <th>File</th>
                  </tr>
                </thead>
                <tbody>
                  {data.documents.length ? (
                    data.documents.map((doc, idx) => (
                      <tr key={doc.id ?? `doc-${idx}`}>
                        <td>{doc.document_type || doc.title || "-"}</td>
                        <td>{doc.issued_date || "-"}</td>
                        <td style={{ color: doc.is_expired ? "#b3261e" : doc.days_until_expiry !== null && doc.days_until_expiry !== undefined && doc.days_until_expiry <= 30 ? "#b25f00" : "inherit", fontWeight: doc.is_expired ? 700 : 400 }}>
                          {doc.expiry_date ? `${doc.expiry_date}${doc.is_expired ? " (Expired)" : doc.days_until_expiry !== null && doc.days_until_expiry !== undefined && doc.days_until_expiry <= 30 ? ` (Due in ${doc.days_until_expiry} days)` : ""}` : "-"}
                        </td>
                        <td>{doc.file ? <a href={doc.file} target="_blank" rel="noreferrer">View</a> : "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4}>No documents found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "treatments" ? (
            <div className="overview-section" id="treatments-tab">
              <h2>Treatments 🐾</h2>
              <table className="overview-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Doctor</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {data.treatments.length ? (
                    data.treatments.map((treatment, idx) => (
                      <tr key={treatment.id ?? `treat-${idx}`}>
                        <td>{treatment.date || treatment.follow_up_date || "-"}</td>
                        <td>{treatment.veterinarian || "-"}</td>
                        <td>{treatment.description || treatment.treatment_description || "-"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3}>No treatments found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
