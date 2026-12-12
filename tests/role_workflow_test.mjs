// Role architecture check: doctor (staff) manages clinic operations for all
// customers, customers manage only their own patients/appointments and read
// their own clinical records, and only admins (superusers) manage users.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
try {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m && process.env[m[1].trim()] === undefined) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
} catch {}

async function ensureStaffUser(username, email, fullName) {
  const prisma = new PrismaClient();
  try {
    const password = await bcrypt.hash("TestPass123!", 10);
    const user = await prisma.user.upsert({
      where: { username },
      create: { username, email, password, fullName, isStaff: true, isActive: true },
      update: { password, isStaff: true, isActive: true },
    });
    await prisma.doctorProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, specialization: "Test" }, update: {} });
  } finally { await prisma.$disconnect(); }
}

const BASE = process.argv[2] || "http://localhost:3100";
let pass = 0, fail = 0;
const check = (n, c, e = "") => { c ? (pass++, console.log("PASS", n)) : (fail++, console.log("FAIL", n, e)); };

async function call(method, path, { token, body } = {}) {
  const h = {}; if (token) h.Authorization = `Bearer ${token}`;
  let p; if (body !== undefined) { h["Content-Type"] = "application/json"; p = JSON.stringify(body); }
  const r = await fetch(BASE + path, { method, headers: h, body: p });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {}
  return { status: r.status, data: d, text: t };
}

await ensureStaffUser("smoketest_roledoc", "smoketest_roledoc@test.local", "Role Doc");
for (const u of ["smoketest_rolecust1", "smoketest_rolecust2"]) {
  await call("POST", "/api/register/", { body: { username: u, email: `${u}@test.local`, password: "TestPass123!", full_name: u } });
}
const docLogin = await call("POST", "/api/doctor/login/", { body: { username: "smoketest_roledoc", password: "TestPass123!" } });
const c1Login = await call("POST", "/api/login/", { body: { username: "smoketest_rolecust1", password: "TestPass123!" } });
const c2Login = await call("POST", "/api/login/", { body: { username: "smoketest_rolecust2", password: "TestPass123!" } });
const adminLogin = await call("POST", "/api/admin/login/", { body: { username: process.env.ADMIN_USERNAME || "admin", password: process.env.ADMIN_PASSWORD || "admin@504" } });
check("logins: doctor + 2 customers + admin", docLogin.status === 200 && c1Login.status === 200 && c2Login.status === 200 && adminLogin.status === 200, `${docLogin.status}/${c1Login.status}/${c2Login.status}/${adminLogin.status}`);
const doc = docLogin.data?.access, c1 = c1Login.data?.access, c2 = c2Login.data?.access, adm = adminLogin.data?.access;
const cid1 = (await call("GET", "/api/customers/", { token: c1 })).data?.[0]?.id;
const cid2 = (await call("GET", "/api/customers/", { token: c2 })).data?.[0]?.id;
check("customer ids resolved", !!cid1 && !!cid2 && cid1 !== cid2, `${cid1}/${cid2}`);

// ---------- Patients: shared, customers scoped to their own ----------
const p1Res = await call("POST", "/api/patients/", { token: c1, body: { name: "RolePet1", species: "Dog", gender: "Male", customer: cid1, patient_id: "P-ROLE1" } });
const p2Res = await call("POST", "/api/patients/", { token: c2, body: { name: "RolePet2", species: "Cat", gender: "Female", customer: cid2, patient_id: "P-ROLE2" } });
check("patients: each customer creates own", p1Res.status === 201 && p2Res.status === 201, `${p1Res.status}/${p2Res.status}`);
const patient1 = p1Res.data?.id, patient2 = p2Res.data?.id;
const docPatient = await call("POST", "/api/patients/", { token: doc, body: { name: "RolePet3", species: "Dog", gender: "Male", customer: cid2, patient_id: "P-ROLE3" } });
check("patients: doctor creates for any customer", docPatient.status === 201 && docPatient.data?.customer === cid2, docPatient.text);
check("patients: customer reads own, not other's", (await call("GET", `/api/patients/${patient1}/`, { token: c1 })).status === 200 && (await call("GET", `/api/patients/${patient1}/`, { token: c2 })).status === 404);
check("patients: customer cannot patch other's", (await call("PATCH", `/api/patients/${patient1}/`, { token: c2, body: { name: "Hijacked" } })).status === 404);
const c1Patients = await call("GET", "/api/patients/", { token: c1 });
check("patients: customer list scoped to own", (c1Patients.data || []).some(p => p.id === patient1) && !(c1Patients.data || []).some(p => p.id === patient2));

// ---------- Appointments: doctor + customer write, customers own-only ----------
const docAppt = await call("POST", "/api/appointments/", { token: doc, body: { customer: cid1, patient: patient1, date: "2026-12-20T10:00:00", reason: "DoctorBooked" } });
check("appointments: doctor creates for customer (confirmed Scheduled)", docAppt.status === 201 && docAppt.data?.status === "Scheduled", docAppt.text);
const custApptRes = await call("POST", "/api/appointments/", { token: c1, body: { customer: cid1, patient: patient1, date: "2026-12-21T10:00:00", reason: "CustBooked", status: "Scheduled" } });
check("appointments: customer request starts Pending (even if status sent)", custApptRes.status === 201 && custApptRes.data?.status === "Pending", custApptRes.text);
const apptId = custApptRes.data?.id;
check("appointments: doctor reads customer's (Start Visit prefill)", (await call("GET", `/api/appointments/${apptId}/`, { token: doc })).status === 200);
check("appointments: customer cannot self-accept (403)", (await call("PATCH", `/api/appointments/${apptId}/`, { token: c1, body: { status: "Scheduled" } })).status === 403);
const docEdit = await call("PATCH", `/api/appointments/${apptId}/`, { token: doc, body: { reason: "Rescheduled", date: "2026-12-23T10:00:00" } });
check("appointments: doctor edits pending request", docEdit.status === 200 && docEdit.data?.reason === "Rescheduled" && docEdit.data?.status === "Pending", docEdit.text);
let acceptedAppt = null;
if (adm) {
  const admEdit = await call("PATCH", `/api/appointments/${apptId}/`, { token: adm, body: { status: "Scheduled" } });
  acceptedAppt = admEdit.data;
  check("appointments: admin/doctor accepts pending -> Scheduled", admEdit.status === 200 && admEdit.data?.status === "Scheduled", admEdit.text);
}
const custView = await call("GET", `/api/appointments/${apptId}/`, { token: c1 });
check("appointments: customer sees queue position + meeting date after accept", custView.status === 200 && custView.data?.status === "Scheduled" && Number(custView.data?.queue_position) >= 1 && String(custView.data?.date || "").startsWith("2026-12-23"), custView.text);
check("appointments: customer cannot complete own appointment (403)", (await call("PATCH", `/api/appointments/${apptId}/`, { token: c1, body: { status: "Completed" } })).status === 403);
check("appointments: other customer cannot read", (await call("GET", `/api/appointments/${apptId}/`, { token: c2 })).status === 404);
check("appointments: other customer cannot patch", (await call("PATCH", `/api/appointments/${apptId}/`, { token: c2, body: { status: "Cancelled" } })).status === 404);
check("appointments: other customer cannot delete", (await call("DELETE", `/api/appointments/${apptId}/`, { token: c2 })).status === 404);
check("appointments: customer cannot book for other's patient", (await call("POST", "/api/appointments/", { token: c1, body: { customer: cid2, patient: patient2, date: "2026-12-22T10:00:00", reason: "WrongOwner" } })).status === 400);
const c2Appts = await call("GET", "/api/appointments/", { token: c2 });
check("appointments: customer list scoped to own", !(c2Appts.data || []).some(a => a.id === apptId));
const custCancel = await call("PATCH", `/api/appointments/${apptId}/`, { token: c1, body: { status: "Cancelled" } });
check("appointments: customer cancels own accepted appointment", custCancel.status === 200 && custCancel.data?.status === "Cancelled", custCancel.text);
const ownDel = await call("POST", "/api/appointments/", { token: c1, body: { customer: cid1, patient: patient1, date: "2026-12-24T10:00:00", reason: "ToDelete", status: "Scheduled" } });
check("appointments: customer deletes own (request was Pending)", ownDel.status === 201 && ownDel.data?.status === "Pending" && (await call("DELETE", `/api/appointments/${ownDel.data.id}/`, { token: c1 })).status === 204, ownDel.text);
check("appointments: doctor deletes customer's", (await call("DELETE", `/api/appointments/${docAppt.data?.id}/`, { token: doc })).status === 204);

// ---------- Clinical resources: doctor writes, customer reads own ----------
const visitBody = { patient: patient1, visit_type: "Consultation", priority: "Normal", visit_date: "2026-12-15T10:00:00", started_at: "2026-12-15T10:00:00", ended_at: "2026-12-15T10:30:00", visit_source: "Walk-in" };
check("visits: customer cannot create (403)", (await call("POST", "/api/visits/", { token: c1, body: visitBody })).status === 403);
const visitRes = await call("POST", "/api/visits/", { token: doc, body: visitBody });
check("visits: doctor creates", visitRes.status === 201, visitRes.text);
const visitId = visitRes.data?.id;
check("visits: customer reads own, not other's", (await call("GET", `/api/visits/${visitId}/`, { token: c1 })).status === 200 && (await call("GET", `/api/visits/${visitId}/`, { token: c2 })).status === 404);

check("receipts: customer cannot create (403)", (await call("POST", "/api/receipts/", { token: c1, body: { customer: cid1, amount: "10", date: "2026-12-15", status: "Pending" } })).status === 403);
const receiptRes = await call("POST", "/api/receipts/", { token: doc, body: { customer: cid1, amount: "10", date: "2026-12-15", status: "Pending" } });
check("receipts: doctor creates, owner customer reads own", receiptRes.status === 201 && (await call("GET", `/api/receipts/${receiptRes.data?.id}/`, { token: c1 })).status === 200 && (await call("GET", `/api/receipts/${receiptRes.data?.id}/`, { token: c2 })).status === 404, receiptRes.text);

check("treatments: customer cannot create (403)", (await call("POST", "/api/treatments/", { token: c1, body: { patient: patient1, visit: visitId, name: "Nope" } })).status === 403);
check("treatments: doctor creates", (await call("POST", "/api/treatments/", { token: doc, body: { patient: patient1, visit: visitId, name: "RoleTreatment", date: "2026-12-15" } })).status === 201);
check("vitals: customer cannot create (403)", (await call("POST", "/api/vitals/", { token: c1, body: { patient: patient1, recorded_at: "2026-12-15T10:00:00" } })).status === 403);
check("vitals: doctor creates", (await call("POST", "/api/vitals/", { token: doc, body: { patient: patient1, recorded_at: "2026-12-15T10:00:00", temperature: "38.5" } })).status === 201);
check("medical-notes: customer cannot create (403)", (await call("POST", "/api/medical-notes/", { token: c1, body: { visit: visitId, note: "Nope" } })).status === 403);
check("medical-notes: doctor creates", (await call("POST", "/api/medical-notes/", { token: doc, body: { visit: visitId, note: "Role note" } })).status === 201);
check("medications: customer cannot create (403)", (await call("POST", "/api/medications/", { token: c1, body: { visit: visitId, name: "Nope" } })).status === 403);
check("medications: doctor creates", (await call("POST", "/api/medications/", { token: doc, body: { visit: visitId, name: "RoleMed", dosage: "5mg" } })).status === 201);
check("documents: customer cannot create (403)", (await call("POST", "/api/documents/", { token: c1, body: { patient: patient1, title: "Nope" } })).status === 403);

// ---------- Customers directory + admin-only user management ----------
check("customers: doctor lists all, customer lists only self", (await call("GET", "/api/customers/", { token: doc })).data?.some(x => x.id === cid2) && !(await call("GET", "/api/customers/", { token: c1 })).data?.some(x => x.id === cid2));
check("customers: customer cannot read other's profile", (await call("GET", `/api/customers/${cid2}/`, { token: c1 })).status === 404);
check("admin users: doctor and customer forbidden, admin allowed", (await call("GET", "/api/admin/users/", { token: doc })).status === 403 && (await call("GET", "/api/admin/users/", { token: c1 })).status === 403 && (adm ? (await call("GET", "/api/admin/users/", { token: adm })).status === 200 : false));
const docDash = await call("GET", "/api/dashboard/", { token: doc });
const custDash = await call("GET", "/api/dashboard/", { token: c1 });
check("dashboard: role-shaped payloads", docDash.status === 200 && docDash.data?.dashboard_for === "doctor" && custDash.status === 200 && custDash.data?.dashboard_for === "customer", `${docDash.status}/${custDash.status}`);

console.log(`\nROLE WORKFLOW RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
