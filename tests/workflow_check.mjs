// Workflow check: doctor day queue, appointment->visit one-click, allocation
// checkout receipt, appointment lifecycle, document expiry, invoice PDF,
// admin gating + reset token, notification bell.
// Usage: node tests/workflow_check.mjs [baseUrl] (server must be running)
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

const BASE = process.argv[2] || "http://localhost:3100";
const exe = process.env.CHROME_PATH || (process.platform === "win32" ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : "/usr/bin/google-chrome");
let pass = 0, fail = 0;
const check = (n, c, e = "") => { c ? (pass++, console.log("PASS", n)) : (fail++, console.log("FAIL", n, e)); };

async function call(method, path, { token, body, form } = {}) {
  const h = {}; if (token) h.Authorization = `Bearer ${token}`;
  let p;
  if (form) p = form;
  else if (body !== undefined) { h["Content-Type"] = "application/json"; p = JSON.stringify(body); }
  const r = await fetch(BASE + path, { method, headers: h, body: p });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {}
  return { status: r.status, data: d, text: t };
}

async function ensureStaffUser(username, email, fullName) {
  let lastErr;
  for (let attempt = 1; attempt <= 6; attempt++) {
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
      return user;
    } catch (e) {
      lastErr = e;
      console.log(`ensureStaffUser attempt ${attempt} failed (DB unreachable?), retrying...`);
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    } finally {
      await prisma.$disconnect().catch(() => {});
    }
  }
  throw lastErr;
}

for (let i = 0; i < 40; i++) { try { const r = await fetch(BASE + "/doctor/visits/"); if (r.status === 200) break; } catch {} await new Promise(r => setTimeout(r, 2000)); }

await ensureStaffUser("smoketest_wfdoc", "smoketest_wfdoc@test.local", "Workflow Doc");
await call("POST", "/api/register/", { body: { username: "smoketest_wfcust", email: "smoketest_wfcust@test.local", password: "TestPass123!", full_name: "Workflow Cust" } });
const docLogin = await call("POST", "/api/doctor/login/", { body: { username: "smoketest_wfdoc", password: "TestPass123!" } });
const custLogin = await call("POST", "/api/login/", { body: { username: "smoketest_wfcust", password: "TestPass123!" } });
check("doctor+customer login", docLogin.status === 200 && custLogin.status === 200, `${docLogin.status}/${custLogin.status}`);
const doc = docLogin.data.access, cust = custLogin.data.access;
const clientsRes = await call("GET", "/api/customers/", { token: cust });
const customerId = clientsRes.data[0].id;
const patRes = await call("POST", "/api/patients/", { token: cust, body: { name: "WorkflowPet", species: "Dog", gender: "Male", customer: customerId, patient_id: "P-WORKFLOW1" } });
const patientId = patRes.data.id;
const apptRes = await call("POST", "/api/appointments/", { token: cust, body: { customer: customerId, patient: patientId, date: "2026-12-20T10:00:00", reason: "Checkup" } });
const apptId = apptRes.data.id;
const appt2Res = await call("POST", "/api/appointments/", { token: cust, body: { customer: customerId, patient: patientId, date: "2026-12-21T10:00:00", reason: "Booster" } });
const appt2Id = appt2Res.data.id;
check("patient+appointment setup", patRes.status === 201 && apptRes.status === 201, `${patRes.status}/${apptRes.status}`);

// Today's visit for the queue (doctor API create, walk-in)
const nowIso = new Date().toISOString();
const visitRes = await call("POST", "/api/visits/", { token: doc, body: { patient: patientId, visit_type: "Consultation", visit_source: "Walk-in", priority: "Urgent", visit_date: nowIso, started_at: nowIso } });
check("today visit created via API", visitRes.status === 201, visitRes.text);

const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 200)));
async function seed(loginData, role) {
  await page.goto(BASE + "/login/", { waitUntil: "domcontentloaded" });
  await page.evaluate((l) => {
    document.cookie = "access_token=" + encodeURIComponent(l.access) + "; path=/";
    document.cookie = "refresh_token=" + encodeURIComponent(l.refresh) + "; path=/";
  }, loginData);
  await page.evaluate((r) => {
    localStorage.setItem("role", r);
  }, role);
  await page.evaluate((l) => {
    localStorage.setItem("username", l.user.username);
    if (l.user.email) localStorage.setItem("email", l.user.email);
  }, loginData);
}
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

// 1) Doctor day queue
await seed(docLogin.data, "doctor");
await page.goto(BASE + "/doctor-dashboard/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => (document.body.textContent || "").includes("Today's queue"), { timeout: 20000 }).catch(() => {});
await page.waitForFunction(() => (document.body.textContent || "").includes("WorkflowPet"), { timeout: 20000 }).catch(async () => {
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (document.body.textContent || "").includes("WorkflowPet"), { timeout: 20000 });
});
const queueText = await page.evaluate(() => document.body.textContent || "");
check("doctor dashboard: Today's queue shows today's visit with priority/status chip", queueText.includes("Today's queue") && queueText.includes("WorkflowPet") && queueText.includes("Urgent") && queueText.includes("Checked-in"), queueText.slice(0, 200));

// 2) Start Visit from Doctor Overview appointments
await page.goto(BASE + "/doctor/overview/", { waitUntil: "domcontentloaded" });
await page.evaluate(() => { [...document.querySelectorAll("button")].find(b => b.textContent.trim().includes("Appointments"))?.click(); });
await page.waitForFunction(() => [...document.querySelectorAll("a")].some(a => (a.getAttribute("href") || "").includes("appointment=")), { timeout: 20000 }).catch(() => {});
const startHref = await page.evaluate((aid) => [...document.querySelectorAll("a")].find(a => (a.getAttribute("href") || "").includes(`appointment=${aid}`))?.getAttribute("href"), apptId);
check("overview: Start Visit link present", !!startHref && startHref.includes(`/doctor/visits/form/?appointment=${apptId}`), String(startHref));
await page.evaluate((href) => { [...document.querySelectorAll("a")].find(a => a.getAttribute("href") === href)?.click(); }, startHref);
await page.waitForFunction(() => location.pathname.includes("/doctor/visits/priority"), { timeout: 20000 }).catch(() => {});
check("start visit: lands on priority page prefilled", page.url().includes("/doctor/visits/priority"), page.url());
await page.waitForFunction((pid) => { try { const d = JSON.parse(sessionStorage.getItem("visitProcessDraft") || "null"); return d?.form?.patient === pid; } catch { return false; } }, { timeout: 30000 }, String(patientId)).catch(() => {});

// 3) Allocation checkout: priority -> allocation -> receipt amount -> save
await page.waitForSelector('select[name="priority"]', { timeout: 20000 });
await new Promise(r => setTimeout(r, 800));
await page.select('select[name="priority"]', "Urgent").catch(() => {});
await setDateTime('input[name="visit_date"]', "2026-12-11T09:00");
await setDateTime('input[name="started_at"]', "2026-12-11T09:00");
await setDateTime('input[name="ended_at"]', "2026-12-11T10:00");
await page.waitForFunction(() => location.pathname.includes("/doctor/visit/allocation") && !!document.querySelector('input[name="room"]'), { timeout: 60000 });
await page.type('input[name="room"]', "Room 9");
await page.type('input[name="location"]', "Ward A");
await page.select('select[name="discharge_outcome"]', "Completed");
await page.waitForSelector('textarea[name="discharge_instructions"]', { timeout: 10000 }).catch(() => {});
await page.type('textarea[name="discharge_instructions"]', "Rest and fluids");
await setDateTime('input[name="next_appointment_at"]', "2026-12-28T10:00");
await page.type('input[name="receipt_amount"]', "250");
await clickBtn("Save Visit");
await page.waitForFunction(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Visit added")), { timeout: 60000 }).catch(() => {});
check("checkout: visit saved from allocation", (await page.evaluate(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Visit added")))), page.url());
const receiptsRes = await call("GET", "/api/receipts/?limit=200", { token: doc });
check("checkout: receipt created (250, Paid/Pending)", receiptsRes.status === 200 && (receiptsRes.data || []).some(r => String(r.amount).startsWith("250") && r.status === "Pending"), JSON.stringify(receiptsRes.data).slice(0, 300));
const notifsCust = await call("GET", "/api/notifications/", { token: cust });
check("notification: follow-up scheduled delivered to customer", (notifsCust.data || []).some(n => n.type === "follow_up_scheduled"), JSON.stringify(notifsCust.data).slice(0, 300));
check("notification: visit completed delivered to customer", (notifsCust.data || []).some(n => n.type === "visit_update"), JSON.stringify(notifsCust.data).slice(0, 300));

// 4) Customer appointment lifecycle: cancel via UI
await seed(custLogin.data, "customer");
await page.goto(BASE + "/appointments/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => (document.body.textContent || "").includes("WorkflowPet"), { timeout: 20000 });
await page.evaluate(() => {
  const card = [...document.querySelectorAll("article")].find(c => c.textContent.includes("2026-12-21"));
  [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Cancel")?.click();
});
await page.waitForSelector('[role="alertdialog"]', { timeout: 10000 }).catch(() => {});
await page.evaluate(() => { [...document.querySelectorAll('[role="alertdialog"] button')].find(b => b.textContent.trim().includes("Cancel appointment"))?.click(); });
await page.waitForFunction(() => [...document.querySelectorAll(".status")].some(e => (e.textContent || "").includes("cancelled")), { timeout: 20000 }).catch(() => {});
const apptAfter = await call("GET", `/api/appointments/${appt2Id}/`, { token: cust });
check("appointment lifecycle: cancelled via UI", apptAfter.data?.status === "Cancelled", JSON.stringify(apptAfter.data).slice(0, 200));

// 5) Document expiry badge
const fd = new FormData();
fd.append("patient", String(patientId));
fd.append("title", "Vaccination");
fd.append("description", "Rabies booster");
fd.append("expiry_date", "2020-01-01");
fd.append("file", new File(["vaccine cert"], "rabies.txt", { type: "text/plain" }));
const docRes = await call("POST", "/api/documents/", { token: doc, form: fd });
check("document with expiry created (Vaccination type)", docRes.status === 201 && docRes.data.document_type === "Vaccination" && docRes.data.is_expired === true, docRes.text);
await seed(docLogin.data, "doctor");
await page.goto(BASE + "/doctor/documents/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => (document.body.textContent || "").includes("(Expired)"), { timeout: 20000 }).catch(() => {});
check("documents UI: Expired badge shown", (await page.evaluate(() => document.body.textContent || "")).includes("(Expired)"));

// 6) Invoice PDF button present + click without error
await page.goto(BASE + "/doctor/receipts/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim() === "Invoice"), { timeout: 20000 }).catch(() => {});
await clickBtn("Invoice");
await page.waitForFunction(() => [...document.querySelectorAll(".status")].some(e => (e.textContent || "").includes("Invoice downloaded")), { timeout: 30000 }).catch(() => {});
check("receipts UI: Invoice button generates PDF", (await page.evaluate(() => [...document.querySelectorAll(".status")].some(e => (e.textContent || "").includes("Invoice downloaded")))));

// 7) Bell shows follow-up notification for the customer
await seed(custLogin.data, "customer");
await page.goto(BASE + "/customer-dashboard/", { waitUntil: "domcontentloaded" });
await page.waitForSelector('button[aria-label="Notifications"]', { timeout: 20000 });
await page.click('button[aria-label="Notifications"]');
await page.waitForFunction(() => (document.body.textContent || "").includes("Follow-up scheduled"), { timeout: 20000 }).catch(() => {});
check("bell: customer sees follow-up notification", (await page.evaluate(() => document.body.textContent || "")).includes("Follow-up scheduled"));

// 8) Doctor Register gated for non-admin; admin reset token works
await page.goto(BASE + "/doctor/register/", { waitUntil: "domcontentloaded" });
await new Promise(r => setTimeout(r, 2000));
check("doctor register page gated (redirects non-admin)", !page.url().includes("/doctor/register"), page.url());
const adminLogin = await call("POST", "/api/admin/login/", { body: { username: process.env.ADMIN_USERNAME || "admin", password: process.env.ADMIN_PASSWORD || "admin@504" } });
check("admin login (for reset token check)", adminLogin.status === 200, String(adminLogin.status));
if (adminLogin.status === 200) {
  await seed(adminLogin.data, "admin");
  await page.goto(BASE + "/admin/users/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (document.body.textContent || "").includes("smoketest_wfcust"), { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => {
    const card = [...document.querySelectorAll(".crud-record-card")].find(c => c.textContent.includes("smoketest_wfcust"));
    [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Reset Token")?.click();
  });
  await page.waitForFunction(() => (document.body.textContent || "").includes("Password reset token for"), { timeout: 20000 }).catch(() => {});
  check("admin users: reset token modal shows token", (await page.evaluate(() => document.body.textContent || "")).includes("Password reset token for smoketest_wfcust"));
}

console.log(`\nWORKFLOW RESULT: ${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
