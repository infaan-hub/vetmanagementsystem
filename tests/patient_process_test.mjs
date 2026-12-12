import puppeteer from "puppeteer-core";

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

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
import fs from "node:fs";
const BASE = process.argv[2] || "http://localhost:3100";
const exe = process.env.CHROME_PATH || (process.platform === "win32" ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : "/usr/bin/google-chrome");
const PNG = "C:\\Users\\Hp\\AppData\\Local\\Temp\\opencode\\repro\\test.png";
fs.writeFileSync(PNG, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));

let pass = 0, fail = 0;
const check = (n, c, e = "") => { c ? (pass++, console.log("PASS", n)) : (fail++, console.log("FAIL", n, e)); };
async function call(method, path, { token, body } = {}) {
  const h = {}; if (token) h.Authorization = `Bearer ${token}`;
  let p; if (body !== undefined) { h["Content-Type"] = "application/json"; p = JSON.stringify(body); }
  const r = await fetch(BASE + path, { method, headers: h, body: p });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {}
  return { status: r.status, data: d, text: t };
}

await call("POST", "/api/register/", { body: { username: "smoketest_patientcust", email: "smoketest_patientcust@test.local", password: "TestPass123!", full_name: "Patient Cust" } });
const loginRes = await call("POST", "/api/login/", { body: { username: "smoketest_patientcust", password: "TestPass123!" } });
check("customer login", loginRes.status === 200, loginRes.text);
const custClientsRes = await call("GET", "/api/customers/", { token: loginRes.data.access });
const customerClientId = custClientsRes.data?.[0]?.id;
const cust = loginRes.data.access;

const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 200)));
for (let i = 0; i < 40; i++) { try { const r = await fetch(BASE + "/patients/"); if (r.status === 200) break; } catch {} await new Promise(r => setTimeout(r, 2000)); }

await page.goto(BASE + "/login/", { waitUntil: "domcontentloaded" });
await page.evaluate((l) => {
  document.cookie = "access_token=" + encodeURIComponent(l.access) + "; path=/"; document.cookie = "refresh_token=" + encodeURIComponent(l.refresh) + "; path=/";
  localStorage.setItem("role", "customer"); localStorage.setItem("username", l.user.username); localStorage.setItem("email", l.user.email);
}, loginRes.data);
await page.goto(BASE + "/patients/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim().includes("Register Patient")), { timeout: 20000 });
check("list page: heading/search/export shown, no form until Register tapped", !(await page.$('input[name="name"]')) && (await page.evaluate(() => document.querySelector(".crud-panel")?.textContent || "")).includes("Export CSV"));
for (let i = 0; i < 20; i++) {
  await page.evaluate(() => { [...document.querySelectorAll("button")].find(b => b.textContent.trim().includes("Register Patient"))?.click(); });
  try {
    await page.waitForFunction(() => location.pathname.includes("/patients/form") && !!document.querySelector('input[name="name"]'), { timeout: 1000 });
    break;
  } catch {}
}
check("register tap: form opens at /patients/form/", page.url().includes("/patients/form"));
await new Promise(r => setTimeout(r, 800));

const formText = () => page.evaluate(() => document.querySelector(".crud-content form")?.textContent || "");
const clickBtn = (txt) => page.evaluate((t) => { [...document.querySelectorAll(".crud-content form button")].find(b => b.textContent.trim().includes(t))?.click(); }, txt);

const uploadPhoto = async () => { const fi = await page.$('input[name="photo"]'); await fi.uploadFile(PNG); };

// ---------- STEP 1 ----------
let ft = await formText();
check("step1: name/species/breed/color/photo present", !!(await page.$('input[name="name"]')) && !!(await page.$('input[name="species"]')) && !!(await page.$('input[name="breed"]')) && !!(await page.$('input[name="color"]')) && !!(await page.$('input[name="photo"]')), ft.slice(0, 200));
check("step1: gender/dob/weight/add-button absent", !(await page.$('select[name="gender"]')) && !(await page.$('input[name="date_of_birth"]')) && !(await page.$('input[name="weight_kg"]')) && !ft.includes("Add Patient"));
check("step1: no Step indicator text", !/Step \d/.test(ft), ft.slice(0, 200));

await page.type('input[name="name"]', "ProcessPet");
await page.type('input[name="species"]', "Dog");
await page.type('input[name="breed"]', "Labrador");
await page.type('input[name="color"]', "Brown");
await new Promise(r => setTimeout(r, 1500));
check("no auto-advance before photo filled + no Continue button", page.url().includes("/patients") && !page.url().includes("/physically") && !(await page.evaluate(() => [...document.querySelectorAll(".crud-content form button")].some(b => b.textContent.trim().includes("Continue")))), page.url());
await uploadPhoto();
await page.waitForSelector('.crud-content form img.patient-photo', { timeout: 15000 }).catch(() => {});
check("step1: photo preview after upload", !!(await page.$('.crud-content form img.patient-photo')));

await page.waitForFunction(() => location.pathname.includes("/patients/physically") && !!document.querySelector('select[name="gender"]'), { timeout: 15000 });
check("auto-goes to /patients/physically/ without tapping Continue", true);

// ---------- STEP 2 ----------
ft = await formText();
const genderOptions = await page.$$eval('select[name="gender"] option', os => os.map(o => o.textContent.trim())).catch(() => []);
check("step2: Gender Male/Female select + DOB + Weight + Add Patient", genderOptions.includes("Male") && genderOptions.includes("Female") && !!(await page.$('input[name="date_of_birth"]')) && !!(await page.$('input[name="weight_kg"]')) && ft.includes("Add Patient"), JSON.stringify(genderOptions));
const addBtnDisabled = await page.evaluate(() => { const b = [...document.querySelectorAll(".crud-content form button")].find(x => x.textContent.includes("Add Patient")); return b ? b.disabled : null; });
check("step2: Add Patient button is enabled (not silently disabled)", addBtnDisabled === false, String(addBtnDisabled));
check("step2: step1 fields gone, no Step indicator", !(await page.$('input[name="name"]')) && !/Step \d/.test(ft), ft.slice(0, 200));

// Back retains + photo restored
await clickBtn("Back");
await page.waitForFunction(() => location.pathname.includes("/patients/form") && document.querySelector('input[name="name"]')?.value === "ProcessPet", { timeout: 15000 });
check("back: step1 values retained", true);
await page.waitForSelector('.crud-content form img.patient-photo', { timeout: 15000 }).catch(() => {});
check("back: photo preview restored from draft", !!(await page.$('.crud-content form img.patient-photo')));

// Re-selecting the photo auto-advances again (no Continue tap), fill physical details
await uploadPhoto();
await page.waitForFunction(() => location.pathname.includes("/patients/physically") && !!document.querySelector('select[name="gender"]'), { timeout: 15000 });
await page.select('select[name="gender"]', "Female");
await page.evaluate(() => {
  const el = document.querySelector('input[name="date_of_birth"]');
  if (el._valueTracker) el._valueTracker.setValue(el.value);
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(el, "2022-03-04");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.type('input[name="weight_kg"]', "12.5");
await page.waitForFunction(() => { const b = [...document.querySelectorAll(".crud-content form button")].find(x => x.textContent.includes("Add Patient")); return b && !b.disabled; }, { timeout: 20000 }).catch(() => {});
await clickBtn("Add Patient");
await page.waitForFunction(() => (location.pathname === "/patients/" || location.pathname === "/patients") && [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Patient added")), { timeout: 60000 }).catch(() => {});
check("add patient: back to /patients/ with confirmation", page.url().includes("/patients") && !page.url().includes("/physically") && (await page.evaluate(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Patient added")))), page.url());
await page.waitForFunction(() => (document.querySelector(".crud-list")?.textContent || "").includes("ProcessPet"), { timeout: 20000 }).catch(() => {});
check("list shows new patient", (await page.evaluate(() => document.querySelector(".crud-list")?.textContent || "")).includes("ProcessPet"));

const pats = await call("GET", "/api/patients/", { token: cust });
const created = (pats.data || []).find(p => p.name === "ProcessPet");
const createdDetail = created ? (await call("GET", `/api/patients/${created.id}/`, { token: cust })).data : null;
check("api: patient saved with both steps' fields + photo", !!created && created.gender === "Female" && created.breed === "Labrador" && created.color === "Brown" && created.date_of_birth === "2022-03-04" && String(created.weight_kg) === "12.50" && String(createdDetail?.photo_data || "").startsWith("data:image/"), (JSON.stringify(created) || "undefined").slice(0, 400));

// Direct guard: physically without draft redirects to /patients/
await page.evaluate(() => sessionStorage.removeItem("patientProcessDraft"));
await page.goto(BASE + "/patients/physically/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => location.pathname.includes("/patients/form") && !!document.querySelector('input[name="name"]'), { timeout: 20000 }).catch(() => {});
check("guard: /patients/physically/ without draft redirects to /patients/form/", page.url().includes("/patients/form"), page.url());

// Edit flow
await page.goto(BASE + "/patients/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => (document.querySelector(".crud-list")?.textContent || "").includes("ProcessPet"), { timeout: 20000 });
await page.evaluate(() => {
  const card = [...document.querySelectorAll(".crud-record-card")].find(c => c.textContent.includes("ProcessPet"));
  [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Edit")?.click();
});
await page.waitForFunction(() => document.querySelector('input[name="name"]')?.value === "ProcessPet", { timeout: 15000 }).catch(() => {});
check("edit: complete patient stays on first page until photo re-selected", !page.url().includes("/physically"), page.url());
await uploadPhoto();
await page.waitForFunction(() => location.pathname.includes("/physically") && document.querySelector('select[name="gender"]')?.value === "Female", { timeout: 15000 }).catch(() => {});
await page.select('select[name="gender"]', "Male");
await page.waitForFunction(() => { const b = [...document.querySelectorAll(".crud-content form button")].find(x => x.textContent.includes("Update Patient")); return b && !b.disabled; }, { timeout: 20000 }).catch(() => {});
await clickBtn("Update Patient");
await page.waitForFunction(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Patient updated")), { timeout: 20000 }).catch(() => {});
const pats2 = await call("GET", "/api/patients/", { token: cust });
const edited = (pats2.data || []).find(p => p.name === "ProcessPet");
check("edit: gender updated to Male via process", edited?.gender === "Male", JSON.stringify(edited).slice(0, 250));

// ---------- Doctor creates patient for a customer (403 regression) ----------
await ensureStaffUser("smoketest_patientdoc", "smoketest_patientdoc@test.local", "Patient Doc");
const docLogin = await call("POST", "/api/doctor/login/", { body: { username: "smoketest_patientdoc", password: "TestPass123!" } });
const docTok = docLogin.data.access;
const docCreate = await call("POST", "/api/patients/", { token: docTok, body: { name: "DoctorPet", species: "Cat", breed: "Siamese", color: "White", gender: "Female", customer: customerClientId } });
check("api: doctor can create patient for selected customer (no 403)", docCreate.status === 201 && docCreate.data.customer === customerClientId, docCreate.text);
const docNoClient = await call("POST", "/api/patients/", { token: docTok, body: { name: "NoClient", species: "Cat", gender: "Male", customer: "" } });
check("api: doctor without customer -> 400 (not 403)", docNoClient.status === 400, docNoClient.text);

await page.goto(BASE + "/login/", { waitUntil: "domcontentloaded" });
await page.evaluate((l) => {
  document.cookie = "access_token=" + encodeURIComponent(l.access) + "; path=/"; document.cookie = "refresh_token=" + encodeURIComponent(l.refresh) + "; path=/";
  localStorage.setItem("role", "doctor"); localStorage.setItem("username", l.user.username); localStorage.setItem("email", l.user.email);
  sessionStorage.removeItem("patientProcessDraft");
}, docLogin.data);
await page.goto(BASE + "/patients/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim().includes("Register Patient")), { timeout: 20000 });
for (let i = 0; i < 20; i++) {
  await page.evaluate(() => { [...document.querySelectorAll("button")].find(b => b.textContent.trim().includes("Register Patient"))?.click(); });
  try {
    await page.waitForFunction(() => location.pathname.includes("/patients/form") && !!document.querySelector('input[name="name"]'), { timeout: 1000 });
    break;
  } catch {}
}
await page.type('input[name="name"]', "DoctorPetUI");
await page.type('input[name="species"]', "Dog");
await page.type('input[name="breed"]', "Poodle");
await page.type('input[name="color"]', "Grey");
await uploadPhoto();
await page.waitForFunction(() => location.pathname.includes("/patients/physically") && !!document.querySelector('select[name="customer"]'), { timeout: 15000 });
check("doctor UI: auto-advance + customer select shown", true);
await page.waitForFunction((cid) => [...document.querySelectorAll('select[name="customer"] option')].some(o => o.value === cid), { timeout: 20000 }, String(customerClientId)).catch(() => {});
await page.select('select[name="customer"]', String(customerClientId));
await page.select('select[name="gender"]', "Male");
await clickBtn("Add Patient");
await page.waitForFunction(() => (location.pathname === "/patients/" || location.pathname === "/patients") && [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Patient added")), { timeout: 60000 }).catch(() => {});
check("doctor UI: Add Patient works (no 403)", page.url().includes("/patients") && !page.url().includes("/physically") && (await page.evaluate(() => [...document.querySelectorAll(".status-msg")].some(e => (e.textContent || "").includes("Patient added")))), page.url());
const docPats = await call("GET", "/api/patients/", { token: docTok });
const docUI = (docPats.data || []).find(p => p.name === "DoctorPetUI");
check("doctor UI: patient created for selected customer", !!docUI && docUI.customer === customerClientId, (JSON.stringify(docUI) || "undefined").slice(0, 250));

// ---------- Mobile patient cards: exactly 2 in a row ----------
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await page.goto(BASE + "/patients/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.querySelectorAll(".patient-card").length >= 3, { timeout: 20000 });
await new Promise(r => setTimeout(r, 600));
const mobileBoxes = await page.evaluate(() => {
  const list = document.querySelector(".patient-list");
  const cards = [...document.querySelectorAll(".patient-card")].slice(0, 3);
  const rects = cards.map(c => { const r = c.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width) }; });
  return { listWidth: Math.round(list.getBoundingClientRect().width), cols: getComputedStyle(list).gridTemplateColumns, rects };
});
check("mobile list: patient cards are 2 in a row", mobileBoxes.rects.length === 3 && Math.abs(mobileBoxes.rects[0].top - mobileBoxes.rects[1].top) <= 2 && mobileBoxes.rects[1].left > mobileBoxes.rects[0].left && mobileBoxes.rects[2].top > mobileBoxes.rects[0].top + 10 && mobileBoxes.rects[0].width <= mobileBoxes.listWidth / 2 + 2, JSON.stringify(mobileBoxes));

console.log(`\nPATIENT PROCESS RESULT: ${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
