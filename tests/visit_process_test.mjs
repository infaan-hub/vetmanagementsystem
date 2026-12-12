import puppeteer from "puppeteer-core";

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
try {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m && process.env[m[1].trim()] === undefined) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
} catch {}
// Doctor self-registration is locked to admins, so seed staff users directly.
async function ensureStaffUser(username, email, fullName) {
  const prisma = new PrismaClient();
  try {
    const password = await bcrypt.hash("TestPass123!", 10);
    const user = await prisma.user.upsert({
      where: { username },
      create: { username, email, password, fullName, isStaff: true, isActive: true },
      update: { password, isStaff: true, isActive: true },
    });
    await prisma.doctorProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, specialization: "Test" },
      update: {},
    });
  } finally {
    await prisma.$disconnect();
  }
}
const BASE = process.argv[2] || "http://localhost:3100";
const exe = process.env.CHROME_PATH || (process.platform === "win32" ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : "/usr/bin/google-chrome");
let pass = 0, fail = 0;
const check = (n, c, e = "") => { c ? (pass++, console.log("PASS", n)) : (fail++, console.log("FAIL", n, e)); };

async function call(method, path, { token, body } = {}) {
  const h = {}; if (token) h.Authorization = `Bearer ${token}`;
  let p; if (body !== undefined) { h["Content-Type"] = "application/json"; p = JSON.stringify(body); }
  const r = await fetch(BASE + path, { method, headers: h, body: p });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {}
  return { status: r.status, data: d, text: t };
}

// --- setup data: doctor + customer + patient + 2 appointments ---
await ensureStaffUser("smoketest_visitdoc", "smoketest_visitdoc@test.local", "Visit Doc");
await call("POST", "/api/register/", { body: { username: "smoketest_visitcust", email: "smoketest_visitcust@test.local", password: "TestPass123!", full_name: "Visit Cust" } });
const docLogin = await call("POST", "/api/doctor/login/", { body: { username: "smoketest_visitdoc", password: "TestPass123!" } });
const custLogin = await call("POST", "/api/login/", { body: { username: "smoketest_visitcust", password: "TestPass123!" } });
check("doctor+customer login", docLogin.status === 200 && custLogin.status === 200, `${docLogin.status}/${custLogin.status}`);
const doc = docLogin.data.access, cust = custLogin.data.access;
const clientsRes = await call("GET", "/api/customers/", { token: cust });
const customerId = clientsRes.data[0].id;
const patRes = await call("POST", "/api/patients/", { token: cust, body: { name: "VisitPet", species: "Dog", gender: "Male", customer: customerId, patient_id: "P-VISIT1" } });
check("patient created", patRes.status === 201, patRes.text);
const patientId = patRes.data.id;
const appt1 = await call("POST", "/api/appointments/", { token: cust, body: { customer: customerId, patient: patientId, date: "2026-12-20T10:00:00", reason: "Checkup" } });
const appt2 = await call("POST", "/api/appointments/", { token: cust, body: { customer: customerId, patient: patientId, date: "2026-12-27T10:00:00", reason: "Follow-up" } });
check("appointments created", appt1.status === 201 && appt2.status === 201, `${appt1.status}/${appt2.status}`);

const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 200)));
for (let i = 0; i < 40; i++) { try { const r = await fetch(BASE + "/doctor/visits/"); if (r.status === 200) break; } catch {} await new Promise(r => setTimeout(r, 2000)); }

await page.goto(BASE + "/login/", { waitUntil: "domcontentloaded" });
await page.evaluate((l) => {
  document.cookie = "access_token=" + encodeURIComponent(l.access) + "; path=/"; document.cookie = "refresh_token=" + encodeURIComponent(l.refresh) + "; path=/";
  localStorage.setItem("role", "doctor"); localStorage.setItem("username", l.user.username); localStorage.setItem("email", l.user.email);
}, docLogin.data);
await page.goto(BASE + "/doctor/visits/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim().includes("Register Visit")), { timeout: 20000 });
const visitListState = await page.evaluate(() => ({
  body: document.body.textContent || "",
  hasSearch: !!document.querySelector('input[placeholder="Search visits..."]'),
  hasForm: !!document.querySelector('.crud-content form'),
}));
check("visits list: heading/search/register shown, no form until Register tapped", visitListState.body.includes("Visits 🐾") && visitListState.hasSearch && !visitListState.hasForm, JSON.stringify(visitListState).slice(0, 300));
for (let i = 0; i < 20; i++) {
  await page.evaluate(() => { [...document.querySelectorAll("button")].find(b => b.textContent.trim().includes("Register Visit"))?.click(); });
  try {
    await page.waitForFunction(() => location.pathname.includes("/doctor/visits/form") && !!document.querySelector('select[name="patient"]'), { timeout: 1000 });
    break;
  } catch {}
}
check("register tap: visit form opens at /doctor/visits/form/", page.url().includes("/doctor/visits/form"));
await page.waitForFunction(() => document.querySelectorAll('select[name="patient"] option').length > 1, { timeout: 20000 });
await new Promise(r => setTimeout(r, 600));

const formText = () => page.evaluate(() => document.querySelector(".crud-content form")?.textContent || "");
const clickBtn = (txt) => page.evaluate((t) => { [...document.querySelectorAll("button")].find(b => b.textContent.trim().includes(t))?.click(); }, txt);
const setDateTime = (sel, val) => page.evaluate((s, v) => {
  const el = document.querySelector(s);
  if (!el) return;
  if (el._valueTracker) el._valueTracker.setValue(el.value);
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}, sel, val);

// ---------- STEP 1 ----------
let ft = await formText();
check("step1: Visit Details heading, no step indicator", ft.includes("Visit Details") && !/Step \d of \d/.test(ft), ft.slice(0, 120));
check("step1: patient/type/source fields present", await page.evaluate(() => !!document.querySelector('select[name="patient"]') && !!document.querySelector('select[name="visit_type"]') && !!document.querySelector('select[name="visit_source"]')));
check("step1: removed fields absent (reason/consent/notes/location status/priority)", !/Reason for Visit|Consent Given|Consent At|Location Status/.test(ft) && !(await page.$('select[name="priority"]')), ft.slice(0, 300));
check("step1: linked appointment hidden before source=Appointment", !(await page.$('select[name="appointment"]')));

// Walk-in path first
await page.select('select[name="patient"]', String(patientId));
await page.select('select[name="visit_type"]', "Follow-up");
await page.select('select[name="visit_source"]', "Walk-in");
await page.waitForFunction(() => location.pathname.includes("/doctor/visits/priority") && !!document.querySelector('select[name="priority"]'), { timeout: 15000 });
check("auto-goes to /doctor/visits/priority/ without Continue tap (walk-in)", true);
check("no Continue buttons on step1/step2", !(await page.evaluate(() => [...document.querySelectorAll(".crud-content form button")].some(b => /Continue/.test(b.textContent)))));
ft = await formText();
check("step2: priority/date/started/ended present, step1 fields gone", ft.includes("Priority & Schedule") && !(await page.$('select[name="patient"]')) && !!(await page.$('select[name="priority"]')) && !!(await page.$('input[name="visit_date"]')) && !!(await page.$('input[name="started_at"]')) && !!(await page.$('input[name="ended_at"]')));

// ended < started validation
await page.select('select[name="priority"]', "Urgent");
await setDateTime('input[name="visit_date"]', "2026-12-11T09:00");
await setDateTime('input[name="started_at"]', "2026-12-11T09:00");
await setDateTime('input[name="ended_at"]', "2026-12-11T08:00");
await new Promise(r => setTimeout(r, 700));
check("step2: ended<started blocked with message", page.url().includes("/priority") && (await page.evaluate(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Ended at must be after started at")))), page.url());
await setDateTime('input[name="ended_at"]', "2026-12-11T10:00");
await page.waitForFunction(() => location.pathname.includes("/doctor/visit/allocation") && !!document.querySelector('select[name="discharge_outcome"]'), { timeout: 15000 });
check("auto-goes to allocation when ended fixed (no Continue tap)", true);

// Back twice: allocation -> priority -> step1, values retained
await clickBtn("Back");
await page.waitForFunction(() => location.pathname.includes("/priority") && document.querySelector('select[name="priority"]')?.value === "Urgent", { timeout: 15000 });
await clickBtn("Back");
await page.waitForFunction((pid) => location.pathname.includes("/doctor/visits/form") && document.querySelector('select[name="patient"]')?.value === pid, { timeout: 60000 }, String(patientId));
const retained = await page.evaluate(() => ({
  patient: document.querySelector('select[name="patient"]')?.value,
  source: document.querySelector('select[name="visit_source"]')?.value,
  type: document.querySelector('select[name="visit_type"]')?.value,
}));
check("back: step1 values retained", retained.patient === String(patientId) && retained.source === "Walk-in" && retained.type === "Follow-up", JSON.stringify(retained));

// Appointment source -> linked appointment required + filtered
await page.select('select[name="visit_source"]', "Appointment");
await page.waitForFunction(() => document.querySelectorAll('select[name="appointment"] option').length === 3, { timeout: 15000 }).catch(() => {});
const linkedCount = await page.$$eval('select[name="appointment"] option', os => os.length - 1).catch(() => -1);
check("appointment source: linked appointment select shows patient's 2 appointments", linkedCount === 2, String(linkedCount));
await new Promise(r => setTimeout(r, 700));
check("appointment source without linked appt: stays on step1 (no auto-advance)", !page.url().includes("/priority"), page.url());
await page.select('select[name="appointment"]', String(appt1.data.id));
await page.waitForFunction(() => location.pathname.includes("/priority") && !!document.querySelector('select[name="priority"]'), { timeout: 15000 });
const retained2 = await page.evaluate(() => ({
  priority: document.querySelector('select[name="priority"]')?.value,
  vd: document.querySelector('input[name="visit_date"]')?.value,
  st: document.querySelector('input[name="started_at"]')?.value,
}));
check("step2 retained after returning", retained2.priority === "Urgent" && retained2.vd === "2026-12-11T09:00" && retained2.st === "2026-12-11T09:00", JSON.stringify(retained2));
await setDateTime('input[name="ended_at"]', "2026-12-11T10:30");
await page.waitForFunction(() => location.pathname.includes("/doctor/visit/allocation") && !!document.querySelector('select[name="discharge_outcome"]'), { timeout: 15000 });
check("auto-goes to /doctor/visit/allocation/", true);

// ---------- STEP 3 ----------
ft = await formText();
check("step3: room + Location (not Location Status) + outcome", /Room/.test(ft) && /Location/.test(ft) && !ft.includes("Location Status") && !!(await page.$('select[name="discharge_outcome"]')) && !!(await page.$('input[name="location"]')), ft.slice(0, 300));
check("step3: discharge instructions hidden until Admitted/Completed", !(await page.$('textarea[name="discharge_instructions"]')));
await page.type('input[name="room"]', "Room 2");
await page.type('input[name="location"]', "Consultation Ward");
await page.select('select[name="discharge_outcome"]', "Completed");
await page.waitForSelector('textarea[name="discharge_instructions"]', { timeout: 10000 });
check("completed: Discharge Instructions + Next Appointment datetime shown", !!(await page.$('input[name="next_appointment_at"]')));
await page.type('textarea[name="discharge_instructions"]', "Give medication twice daily");
await setDateTime('input[name="next_appointment_at"]', "2026-12-27T10:00");
await new Promise(r => setTimeout(r, 400));
check("next appointment datetime set before save", (await page.evaluate(() => document.querySelector('input[name="next_appointment_at"]')?.value)) === "2026-12-27T10:00", await page.evaluate(() => document.querySelector('input[name="next_appointment_at"]')?.value || ""));
await clickBtn("Save Visit");
await page.waitForFunction(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Visit added")), { timeout: 20000 }).catch(() => {});
check("save: back to /doctor/visits/ with 'Visit added'", page.url().includes("/doctor/visits") && !page.url().includes("/allocation") && (await page.evaluate(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Visit added")))), page.url());
check("save: list page shows cards, form stays closed", !(await page.$('.crud-content form')) && !!(await page.$('.crud-list')));
await page.waitForFunction(() => (document.querySelector(".crud-list")?.textContent || "").includes("VisitPet"), { timeout: 20000 }).catch(() => {});
const listText = await page.evaluate(() => document.querySelector(".crud-list")?.textContent || "");
check("list card shows new fields", listText.includes("VisitPet") && listText.includes("Follow-up") && listText.includes("Urgent") && listText.includes("Appointment") && listText.includes("Room 2") && listText.includes("Consultation Ward") && listText.includes("Outcome: Completed"), listText.slice(0, 400));

// API shape
const visitsRes = await call("GET", "/api/visits/", { token: doc });
const visit = (visitsRes.data || []).find(v => v.patient === patientId);
check("api: visit saved with process fields", !!visit && visit.visit_source === "Appointment" && visit.appointment === appt1.data.id && visit.priority === "Urgent" && visit.room === "Room 2" && visit.location === "Consultation Ward" && visit.discharge_outcome === "Completed" && visit.discharge_instructions?.includes("twice daily") && !!visit.next_appointment && String(visit.next_appointment_date || "").startsWith("2026-12-27"), JSON.stringify(visit).slice(0, 400));
const appsRes = await call("GET", "/api/appointments/", { token: doc });
const createdNext = (appsRes.data || []).find(a => a.id === visit?.next_appointment);
check("api: follow-up appointment created from next appointment datetime", !!createdNext && String(createdNext.date || "").startsWith("2026-12-27") && createdNext.reason === "Follow-up appointment", JSON.stringify(createdNext).slice(0, 300));
check("api: removed keys absent", !!visit && !("reason_for_visit" in visit) && !("consent_given" in visit) && !("consent_at" in visit) && !("notes" in visit) && !("location_status" in visit) && ("location" in visit), visit ? Object.keys(visit).join(",") : "no visit");

// API validations
const bad1 = await call("POST", "/api/visits/", { token: doc, body: { patient: patientId, visit_type: "Consultation", visit_source: "Appointment", visit_date: "2026-12-11T09:00:00", priority: "Normal" } });
check("api: source=Appointment without linked -> 400", bad1.status === 400 && /Linked appointment/.test(bad1.text), bad1.text);
const bad2 = await call("POST", "/api/visits/", { token: doc, body: { patient: patientId, visit_type: "Consultation", visit_source: "Walk-in", visit_date: "2026-12-11T09:00:00", started_at: "2026-12-11T10:00:00", ended_at: "2026-12-11T09:00:00" } });
check("api: ended<started -> 400", bad2.status === 400, bad2.text);

// Edit flow: loads into process, change source to Walk-in clears linked
await page.evaluate((pid) => {
  const card = [...document.querySelectorAll(".crud-record-card")].find(c => c.textContent.includes("VisitPet"));
  [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Edit")?.click();
}, patientId);
await page.waitForFunction((aid) => document.querySelector('select[name="visit_source"]')?.value === "Appointment" && document.querySelector('select[name="appointment"]')?.value === aid, { timeout: 15000 }, String(appt1.data.id)).catch(() => {});
const editState = await page.evaluate(() => ({
  source: document.querySelector('select[name="visit_source"]')?.value,
  appt: document.querySelector('select[name="appointment"]')?.value,
}));
check("edit: loads source+linked appointment", editState.source === "Appointment" && editState.appt === String(appt1.data.id), JSON.stringify(editState));
await page.select('select[name="visit_source"]', "Walk-in");
await new Promise(r => setTimeout(r, 400));
await page.waitForFunction(() => location.pathname.includes("/priority"), { timeout: 15000 });
check("edit: switching to Walk-in auto-advances to priority (linked cleared)", !(await page.$('select[name="appointment"]')));
await setDateTime('input[name="ended_at"]', "2026-12-11T11:00");
await page.waitForFunction(() => location.pathname.includes("/allocation"), { timeout: 15000 });
const allocState = await page.evaluate(() => ({
  outcome: document.querySelector('select[name="discharge_outcome"]')?.value,
  room: document.querySelector('input[name="room"]')?.value,
  loc: document.querySelector('input[name="location"]')?.value,
  hasInstr: !!document.querySelector('textarea[name="discharge_instructions"]'),
}));
check("edit: allocation retained (Completed + instructions shown)", allocState.outcome === "Completed" && allocState.room === "Room 2" && allocState.loc === "Consultation Ward" && allocState.hasInstr, JSON.stringify(allocState));
await page.select('select[name="discharge_outcome"]', "Admitted");
await new Promise(r => setTimeout(r, 400));
check("edit: Admitted also shows discharge fields", !!(await page.$('textarea[name="discharge_instructions"]')));
await clickBtn("Update Visit");
await page.waitForFunction(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Visit updated")), { timeout: 60000 }).catch(() => {});
const afterEdit = await call("GET", `/api/visits/${visit.id}/`, { token: doc });
check("api edit: appointment cleared, outcome Admitted, next kept", afterEdit.data.appointment === null && afterEdit.data.discharge_outcome === "Admitted" && afterEdit.data.next_appointment === visit.next_appointment && afterEdit.data.visit_source === "Walk-in", JSON.stringify(afterEdit.data).slice(0, 300));

console.log(`\nVISIT PROCESS RESULT: ${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
