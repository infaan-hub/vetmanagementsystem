"use client";

import React, { useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import { useRouter } from "next/navigation";
import { setRole } from "@/utils/auth";

export default function DoctorLogin() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await API.post("/doctor/login/", form);

      localStorage.setItem("access_token", res.data.access);
      localStorage.setItem("refresh_token", res.data.refresh);
      localStorage.setItem("username", form.username);
      if (res.data?.user?.email) localStorage.setItem("email", res.data.user.email);

      setRole("doctor");
      router.push("/doctor-dashboard");
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-root">
      <style>{`
:root{
  /* Dark card matching the Contact Us card on /home/contact */
  --card-bg: linear-gradient(165deg, rgba(18,18,18,0.9), rgba(44,44,44,0.82));
  --card-shadow: 0 14px 34px rgba(0,0,0,0.14);
}

html, body { height: 100%; margin: 0; }
body {
  font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
  display: flex;
  align-items: center;
  justify-content: center;
  background-image: url("https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg");
  background-size: cover;
  background-position: center;
  background-repeat: repeat;
}

.login-root{
  position: relative;
  min-height:100vh;
  width:100%;
  display:flex;
  align-items:center;
  justify-content:center;
  padding:48px 12px 24px;
  box-sizing: border-box;
}

.home-link {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 1;
  color: #111;
  font-weight: 700;
  text-decoration: underline;
  background: rgba(255,255,255,0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  padding: 6px 12px;
  border-radius: 999px;
}

.card {
  width: min(92vw, 340px);
  padding: 18px;
  border-radius: 18px;
  background: var(--card-bg);
  border: 1px solid rgba(255,255,255,0.2);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: var(--card-shadow);
  text-align: center;
  color: #fff;
}

h1 { margin: 0 0 10px; font-size: 22px; }
form { display: flex; flex-direction: column; gap: 10px; text-align: left; }
label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .8px; }
input { padding: 8px 10px; background: rgba(255,255,255,0.1); border-radius: 12px; border: 1px solid rgba(255,255,255,0.25); color: #fff; font-size: 14px; }
input:focus-visible, button:focus-visible { outline: 3px solid #0b5cff; outline-offset: 2px; }
button { padding: 8px 16px; border-radius: 999px; border: none; background: rgba(255,255,255,0.92); color: #111; font-weight: 700; cursor: pointer; transition: transform .18s ease, background .18s ease, color .18s ease; }
button:hover { transform: translateY(-3px); background: rgba(255,255,255,0.92); color: #111; }
button:disabled { opacity: .75; cursor: default; transform: none; }
p.error { color: #ff9a94; margin: 0 0 10px; font-weight: 600; }
.switch-login { text-align: center; margin-top: 12px; }
.switch-login a { color: #fff; text-decoration: underline; font-weight: 700; }

/* Phones: make the doctor login card section smaller. */
@media (max-width: 480px) {
  .login-root .card { width: min(92vw, 300px); padding: 16px 14px; border-radius: 14px; }
  .login-root h1 { font-size: 19px; line-height: 1.25; margin: 0 0 8px; }
  .login-root form { gap: 8px; font-size: 14px; }
  .login-root input { padding: 7px 9px; border-radius: 10px; }
  .login-root button { padding: 7px 14px; }
  .login-root .switch-login { margin-top: 10px; font-size: 14px; }
}
      `}</style>

      <Link href="/home" className="home-link">{"< Home"}</Link>

      <div className="card">
        <h1>Veterinary Management System Doctor🩺🐾 Login</h1>
        {error ? <p className="error">{error}</p> : null}
        <form onSubmit={handleSubmit}>
          <label>Username:</label>
          <input type="text" name="username" autoComplete="username" value={form.username} onChange={handleChange} required />

          <label>Password:</label>
          <input type="password" name="password" autoComplete="current-password" value={form.password} onChange={handleChange} required />

          <button type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>
        <div className="switch-login">
          <p>
            Customer? <a href="/login">Login here</a>
          </p>
          <p>
            Doctor not registered? <a href="/doctor/register">Register here</a>
          </p>
        </div>
      </div>
    </div>
  );
}
