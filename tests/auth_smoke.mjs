// API-level auth smoke test: httpOnly cookies, profile, password change,
// forgot/reset flow, refresh rotation, doctor-registration lock.
// Usage: node tests/auth_smoke.mjs [baseUrl]   (server must be running;
// start it with PASSWORD_RESET_RETURN_TOKEN=true to exercise the reset flow)
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

function loadDotEnv() {
  try {
    for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (m && process.env[m[1].trim()] === undefined) {
        process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
      }
    }
  } catch {}
}
loadDotEnv();

const BASE = process.argv[2] || "http://localhost:3100";
const suffix = String(Date.now()).slice(-6);
const username = `authsmoke_${suffix}`;
const email = `authsmoke_${suffix}@test.local`;
const PW1 = "PassOne123!";
const PW2 = "PassTwo123!";
const PW3 = "PassThree123!";

let pass = 0, fail = 0;
const check = (n, c, e = "") => { c ? (pass++, console.log("PASS", n)) : (fail++, console.log("FAIL", n, e)); };

async function call(method, path, { body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, data, setCookies, cookieHeader };
}

const reg = await call("POST", "/api/register/", { body: { username, email, password: PW1, full_name: "Auth Smoke" } });
check("register customer 201", reg.status === 201, reg.data?.detail || String(reg.status));

const login = await call("POST", "/api/login/", { body: { username, password: PW1 } });
const cookie1 = login.cookieHeader;
check("login 200 + httpOnly access/refresh cookies", login.status === 200 &&
  login.setCookies.some((c) => c.startsWith("access_token=") && c.includes("HttpOnly")) &&
  login.setCookies.some((c) => c.startsWith("refresh_token=") && c.includes("HttpOnly")),
  login.setCookies.join(" | ").slice(0, 200));

const prof = await call("GET", "/api/profile/", { cookie: cookie1 });
check("GET /api/profile/ with cookie", prof.status === 200 && prof.data.email === email, JSON.stringify(prof.data).slice(0, 200));

const patched = await call("PATCH", "/api/profile/", { cookie: cookie1, body: { phone: "+255 700 000 001" } });
check("PATCH /api/profile/ phone", patched.status === 200 && patched.data.phone === "+255 700 000 001", JSON.stringify(patched.data).slice(0, 200));

const docReg = await call("POST", "/api/doctor/register/", { body: { username: `authsmoke_doc_${suffix}`, email: `authsmoke_doc_${suffix}@test.local`, password: PW1 } });
check("doctor self-registration locked (403)", docReg.status === 403 && /administrator/.test(docReg.data?.detail || ""), docReg.data?.detail || String(docReg.status));

const badChange = await call("POST", "/api/password/change/", { cookie: cookie1, body: { current_password: "WrongPass123!", new_password: PW2 } });
check("change password wrong current -> 400", badChange.status === 400, badChange.data?.detail || String(badChange.status));

const changed = await call("POST", "/api/password/change/", { cookie: cookie1, body: { current_password: PW1, new_password: PW2 } });
check("change password 200 + fresh cookies", changed.status === 200 && changed.setCookies.some((c) => c.startsWith("access_token=")), changed.data?.detail || String(changed.status));

const oldLogin = await call("POST", "/api/login/", { body: { username, password: PW1 } });
check("old password no longer works (401)", oldLogin.status === 401, String(oldLogin.status));
const login2 = await call("POST", "/api/login/", { body: { username, password: PW2 } });
check("login with new password 200", login2.status === 200, String(login2.status));
const cookie2 = login2.cookieHeader;
const refreshValue = (cookie2.match(/refresh_token=([^;]+)/) || [])[1] || "";

const refreshed = await call("POST", "/api/token/refresh/", { cookie: cookie2, body: {} });
const newRefreshValue = (refreshed.cookieHeader.match(/refresh_token=([^;]+)/) || [])[1] || "";
check("refresh rotation issues new refresh cookie", refreshed.status === 200 && !!newRefreshValue && newRefreshValue !== refreshValue, String(refreshed.status));

const replay = await call("POST", "/api/token/refresh/", { cookie: cookie2, body: {} });
check("replayed (revoked) refresh token rejected 401", replay.status === 401, String(replay.status));

const forgot = await call("POST", "/api/password/reset-request/", { body: { email } });
check("forgot request generic 200", forgot.status === 200 && /If an account/.test(forgot.data?.detail || ""), forgot.data?.detail || String(forgot.status));
if (forgot.data?.resetToken) {
  const reset = await call("POST", "/api/password/reset/", { body: { token: forgot.data.resetToken, new_password: PW3 } });
  check("password reset with token 200", reset.status === 200, reset.data?.detail || String(reset.status));
  const login3 = await call("POST", "/api/login/", { body: { username, password: PW3 } });
  check("login with reset password 200", login3.status === 200, String(login3.status));
} else {
  console.log("SKIP reset-token flow (server did not return a token; set PASSWORD_RESET_RETURN_TOKEN=true or request as admin)");
}

// Cleanup test user (cascade removes profile/tokens)
const prisma = new PrismaClient();
try {
  const del = await prisma.user.deleteMany({ where: { username: { startsWith: "authsmoke_" } } });
  console.log("cleaned authsmoke users:", del.count);
} finally {
  await prisma.$disconnect();
}

console.log(`\nAUTH SMOKE RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
