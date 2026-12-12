// Verifies the doctor CRUD pages split their list and registration form:
// list + search + register button stay on the page; the form lives at */form/.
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

const PAGES = [
  { path: "/appointments/", heading: "Appointments 🐾", search: "Search appointments...", register: "+ Register Appointment", back: "Back to Appointments", listSel: ".list" },
  { path: "/doctor/visits/", heading: "Visits 🐾", search: "Search visits...", register: "+ Register Visit", back: "Back to Visits", listSel: ".crud-list" },
  { path: "/doctor/treatments/", heading: "Treatments 🐾", search: "Search...", register: "+ Register Treatment", back: "Back to Treatments", listSel: ".crud-list" },
  { path: "/doctor/vitals/", heading: "Vitals 🐾", search: "Search...", register: "+ Register Vitals", back: "Back to Vitals", listSel: ".crud-list" },
  { path: "/doctor/medical-notes/", heading: "Medical Notes 🐾", search: "Search...", register: "+ Register Note", back: "Back to Medical Notes", listSel: ".crud-list" },
  { path: "/doctor/medications/", heading: "Medications 🐾", search: "Search...", register: "+ Register Medication", back: "Back to Medications", listSel: ".crud-list" },
  { path: "/doctor/documents/", heading: "Documents 🐾", search: "Search documents...", register: "+ Register Document", back: "Back to Documents", listSel: ".crud-list" },
  { path: "/doctor/receipts/", heading: "Receipts 🐾", search: "Search receipts...", register: "+ Register Receipt", back: "Back to Receipts", listSel: ".list" },
];

await ensureStaffUser("smoketest_doctorsplit", "smoketest_doctorsplit@test.local", "Split Doctor");
const docLogin = await call("POST", "/api/doctor/login/", { body: { username: "smoketest_doctorsplit", password: "TestPass123!" } });
check("doctor login", docLogin.status === 200, String(docLogin.status));
const doc = docLogin.data.access;

// Seed one row of each kind needed to verify Edit opens the form with values.
await call("POST", "/api/register/", { body: { username: "smoketest_splitcust", email: "smoketest_splitcust@test.local", password: "TestPass123!", full_name: "Split Cust" } });
const custLogin = await call("POST", "/api/login/", { body: { username: "smoketest_splitcust", password: "TestPass123!" } });
const cust = custLogin.data.access;
const clientsRes = await call("GET", "/api/customers/", { token: cust });
const customerId = clientsRes.data?.[0]?.id;
const patRes = await call("POST", "/api/patients/", { token: doc, body: { name: "SplitPet", species: "Dog", gender: "Male", customer: customerId, patient_id: "P-SPLIT1" } });
const patientId = patRes.data?.id;
const visitRes = await call("POST", "/api/visits/", { token: doc, body: { patient: patientId, visit_type: "Consultation", priority: "Normal", visit_date: "2026-12-15T10:00:00", started_at: "2026-12-15T10:00:00", ended_at: "2026-12-15T10:30:00", visit_source: "Walk-in" } });
const treatmentRes = await call("POST", "/api/treatments/", { token: doc, body: { patient: patientId, visit: visitRes.data?.id, name: "SplitTreatment", date: "2026-12-15", description: "SplitDesc" } });
const apptRes = await call("POST", "/api/appointments/", { token: cust, body: { customer: customerId, patient: patientId, date: "2026-12-16T10:00:00", reason: "SplitCheckup" } });
check("edit seed data", patRes.status === 201 && visitRes.status === 201 && treatmentRes.status === 201 && apptRes.status === 201, `${patRes.status}/${visitRes.status}/${treatmentRes.status}/${apptRes.status}`);

const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 200)));
for (let i = 0; i < 40; i++) { try { const r = await fetch(BASE + "/doctor/treatments/"); if (r.status === 200) break; } catch {} await new Promise(r => setTimeout(r, 2000)); }

await page.goto(BASE + "/login/", { waitUntil: "domcontentloaded" });
await page.evaluate((l) => {
  document.cookie = "access_token=" + encodeURIComponent(l.access) + "; path=/"; document.cookie = "refresh_token=" + encodeURIComponent(l.refresh) + "; path=/";
  localStorage.setItem("role", "doctor"); localStorage.setItem("username", l.user.username); localStorage.setItem("email", l.user.email);
}, docLogin.data);

for (const cfg of PAGES) {
  await page.goto(BASE + cfg.path, { waitUntil: "domcontentloaded" });
  await page.waitForFunction((h) => (document.body.textContent || "").includes(h), { timeout: 20000 }, cfg.heading);
  await new Promise(r => setTimeout(r, 500));

  const listState = await page.evaluate((s) => {
    const body = document.body.textContent || "";
    return {
      hasHeading: body.includes(s.heading),
      hasSearch: [...document.querySelectorAll('input[type="search"]')].some(i => (i.getAttribute("placeholder") || "").includes(s.search)),
      hasCardArea: !!document.querySelector(s.listSel),
      hasForm: !!document.querySelector("main form"),
      hasRegister: [...document.querySelectorAll("button")].some(b => b.textContent.trim().includes(s.register)),
    };
  }, { ...cfg, search: cfg.search.replace("...", "") });
  check(`${cfg.path} list: heading/search/cards + Register, no form`, listState.hasHeading && listState.hasSearch && listState.hasCardArea && listState.hasRegister && !listState.hasForm, JSON.stringify(listState));

  let opened = false;
  for (let i = 0; i < 25; i++) {
    await page.evaluate((label) => { [...document.querySelectorAll("button")].find(b => b.textContent.trim().includes(label))?.click(); }, cfg.register.replace("+ ", ""));
    try {
      await page.waitForFunction(() => location.pathname.includes("/form") && !!document.querySelector("main form"), { timeout: 1000 });
      opened = true;
      break;
    } catch {}
  }
  const formState = await page.evaluate((s) => {
    const body = document.body.textContent || "";
    return {
      url: location.pathname,
      hasForm: !!document.querySelector("main form"),
      hasBack: [...document.querySelectorAll("button")].some(b => b.textContent.trim() === s.back),
      repeatsHeading: body.includes(s.heading),
      hasSearch: !!document.querySelector('input[type="search"]'),
    };
  }, cfg);
  check(`${cfg.path} -> ${cfg.path.replace(/\/$/, "")}/form/ shows only the form`, opened && formState.hasForm && formState.hasBack && formState.url.includes("/form") && !formState.repeatsHeading && !formState.hasSearch, JSON.stringify(formState));
}

// Edit on a list card opens the form route with the record restored, and
// Update returns to the list with the confirmation.
await page.goto(BASE + "/doctor/treatments/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => [...document.querySelectorAll(".crud-record-card")].some(c => c.textContent.includes("SplitTreatment")), { timeout: 20000 });
await page.evaluate(() => {
  const card = [...document.querySelectorAll(".crud-record-card")].find(c => c.textContent.includes("SplitTreatment"));
  [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Edit")?.click();
});
// Reload-retry: a transient DB pooler failure can strand the patients-list
// request on mount; the edit draft persists in sessionStorage across reloads.
for (let i = 0; i < 6; i++) {
  try {
    await page.waitForFunction((ids) => location.pathname.includes("/doctor/treatments/form") && document.querySelector('input[name="name"]')?.value === "SplitTreatment" && document.querySelector('select[name="patient"]')?.value === ids.patient && document.querySelector('select[name="visit"]')?.value === ids.visit, { timeout: 10000 }, { patient: String(patientId), visit: String(visitRes.data.id) });
    break;
  } catch { await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {}); }
}
const editState = await page.evaluate(() => ({ url: location.pathname, name: document.querySelector('input[name="name"]')?.value, desc: document.querySelector('textarea[name="description"]')?.value, patient: document.querySelector('select[name="patient"]')?.value, visit: document.querySelector('select[name="visit"]')?.value, patientOptions: document.querySelectorAll('select[name="patient"] option').length, draftPatient: (() => { try { return JSON.parse(sessionStorage.getItem("treatmentEditDraft") || "null")?.form?.patient; } catch { return null; } })() }));
check("treatments edit: card opens form route with values restored", editState.url.includes("/doctor/treatments/form") && editState.name === "SplitTreatment" && editState.desc === "SplitDesc" && editState.patient === String(patientId) && editState.visit === String(visitRes.data.id), JSON.stringify(editState));
await page.evaluate(() => { [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "Update Treatment")?.click(); });
await page.waitForFunction(() => !location.pathname.includes("/form") && [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Treatment updated")), { timeout: 60000 }).catch(() => {});
const updateState = await page.evaluate(() => ({ url: location.pathname, confirmed: [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Treatment updated")), form: !!document.querySelector("main form") }));
check("treatments update: returns to list with confirmation, form closed", updateState.url.includes("/doctor/treatments") && updateState.confirmed && !updateState.form, JSON.stringify(updateState));

await page.goto(BASE + "/appointments/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => [...document.querySelectorAll("article")].some(c => c.textContent.includes("SplitCheckup")), { timeout: 20000 });
await page.evaluate(() => {
  const card = [...document.querySelectorAll("article")].find(c => c.textContent.includes("SplitCheckup"));
  [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Edit")?.click();
});
await page.waitForFunction((cid) => location.pathname.includes("/appointments/form") && document.querySelector('select[name="customer"]')?.value === cid, { timeout: 20000 }, String(customerId)).catch(() => {});
const apptEdit = await page.evaluate(() => ({ url: location.pathname, customer: document.querySelector('select[name="customer"]')?.value, reason: document.querySelector('textarea[name="reason"]')?.value }));
check("appointments edit: card opens /appointments/form/ with values restored", apptEdit.url.includes("/appointments/form") && apptEdit.customer === String(customerId) && apptEdit.reason === "SplitCheckup", JSON.stringify(apptEdit));

// Doctor appointment queue: customer request arrives Pending, doctor accepts,
// and the customer then sees Scheduled + queue position + meeting time.
await page.goto(BASE + "/doctor/appointment/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => (document.body.textContent || "").includes("Appointment Queue") && [...document.querySelectorAll(".crud-record-card")].some(c => c.textContent.includes("SplitCheckup")), { timeout: 20000 });
const queueBefore = await page.evaluate(() => (document.body.textContent || "").includes("Pending appointments"));
check("doctor queue: page shows pending customer appointment", queueBefore);
await page.evaluate(() => {
  const card = [...document.querySelectorAll(".crud-record-card")].find(c => c.textContent.includes("SplitCheckup"));
  [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Accept")?.click();
});
await page.waitForFunction(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Appointment accepted")), { timeout: 20000 }).catch(() => {});
const acceptedByCust = await call("GET", `/api/appointments/${apptRes.data.id}/`, { token: cust });
check("doctor queue: accept makes appointment Scheduled with queue position for customer", acceptedByCust.status === 200 && acceptedByCust.data?.status === "Scheduled" && Number(acceptedByCust.data?.queue_position) >= 1, acceptedByCust.text);
await page.waitForFunction(() => ![...document.querySelectorAll(".crud-record-card")].some(c => c.textContent.includes("SplitCheckup") && c.textContent.includes("Request #")), { timeout: 15000 }).catch(() => {});
check("doctor queue: accepted appointment leaves pending list", !(await page.evaluate(() => [...document.querySelectorAll(".crud-record-card")].some(c => c.textContent.includes("SplitCheckup") && c.textContent.includes("Request #")))));

// Mobile appointment cards: exactly 2 in a row at phone width.
for (const [i, day] of ["2026-12-20", "2026-12-21", "2026-12-22"].entries()) {
  await call("POST", "/api/appointments/", { token: cust, body: { customer: customerId, patient: patientId, date: `${day}T10:00:00`, reason: `MobileAppt${i + 1}` } });
}
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await page.goto(BASE + "/appointments/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.querySelectorAll(".appointment-card").length >= 3, { timeout: 20000 }).catch(() => {});
await new Promise(r => setTimeout(r, 600));
const apptMobileBoxes = await page.evaluate(() => {
  const list = document.querySelector(".appointment-list");
  const cards = [...document.querySelectorAll(".appointment-card")].slice(0, 3);
  const rects = cards.map(c => { const r = c.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width) }; });
  return { listWidth: list ? Math.round(list.getBoundingClientRect().width) : 0, cols: list ? getComputedStyle(list).gridTemplateColumns : "", rects };
});
check("mobile appointments: cards are 2 in a row", apptMobileBoxes.rects.length === 3 && Math.abs(apptMobileBoxes.rects[0].top - apptMobileBoxes.rects[1].top) <= 2 && apptMobileBoxes.rects[1].left > apptMobileBoxes.rects[0].left && apptMobileBoxes.rects[2].top > apptMobileBoxes.rects[0].top + 10 && apptMobileBoxes.rects[0].width <= apptMobileBoxes.listWidth / 2 + 2, JSON.stringify(apptMobileBoxes));

// Mobile customer cards (/doctor/customer/): exactly 2 in a row at phone width.
for (const u of ["smoketest_mobilcust1", "smoketest_mobilcust2"]) {
  await call("POST", "/api/register/", { body: { username: u, email: `${u}@test.local`, password: "TestPass123!", full_name: u } });
}
await page.goto(BASE + "/doctor/customer/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.querySelectorAll(".customer-card").length >= 3, { timeout: 20000 }).catch(() => {});
await new Promise(r => setTimeout(r, 600));
const custMobileBoxes = await page.evaluate(() => {
  const grid = document.querySelector(".customers-grid");
  const cards = [...document.querySelectorAll(".customer-card")].slice(0, 3);
  const rects = cards.map(c => { const r = c.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width) }; });
  return { listWidth: grid ? Math.round(grid.getBoundingClientRect().width) : 0, cols: grid ? getComputedStyle(grid).gridTemplateColumns : "", rects };
});
check("mobile customers: cards are 2 in a row", custMobileBoxes.rects.length === 3 && Math.abs(custMobileBoxes.rects[0].top - custMobileBoxes.rects[1].top) <= 2 && custMobileBoxes.rects[1].left > custMobileBoxes.rects[0].left && custMobileBoxes.rects[2].top > custMobileBoxes.rects[0].top + 10 && custMobileBoxes.rects[0].width <= custMobileBoxes.listWidth / 2 + 2, JSON.stringify(custMobileBoxes));

console.log(`\nDOCTOR SPLIT RESULT: ${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
