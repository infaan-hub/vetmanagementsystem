"use client";

import React, { useState } from "react";
import API from "@/lib/api";
import { getRole } from "@/utils/auth";

const outerStyle: React.CSSProperties = {
  fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
  minHeight: "100vh",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  padding: "40px 16px",
  backgroundImage:
    "url('https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundRepeat: "repeat",
  color: "#111",
  boxSizing: "border-box",
};

const cardStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.72)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  boxShadow: "0 18px 40px rgba(0,0,0,0.18)",
  borderRadius: "18px",
  padding: "40px 30px",
  maxWidth: "400px",
  width: "100%",
  textAlign: "center",
};

const inputStyle: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: "12px",
  border: "1px solid rgba(0,0,0,0.12)",
  fontSize: "16px",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
};

const buttonStyle: React.CSSProperties = {
  padding: "10px 18px",
  borderRadius: "999px",
  border: "none",
  background: "rgba(0,0,0,0.85)",
  color: "#fff",
  fontWeight: 700,
  cursor: "pointer",
};

export default function ChangePassword() {
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const role = typeof window !== "undefined" ? getRole() : null;
  const dashboardPath =
    role === "admin" ? "/admin/dashboard" : role === "doctor" ? "/doctor-dashboard" : "/customer-dashboard";

  function handleChange(e: any) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  async function handleSubmit(e: any) {
    e.preventDefault();
    setError(false);
    setMessage("");
    if (form.new_password !== form.confirm_password) {
      setError(true);
      setMessage("New passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await API.post("/password/change/", {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      setMessage(res.data?.detail || "Password changed successfully.");
      setForm({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err: any) {
      setError(true);
      setMessage(err?.response?.data?.detail || "Could not change your password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={outerStyle}>
      <div style={cardStyle}>
        <h1 style={{ margin: "0 0 16px", fontSize: "28px" }}>Change Password🐾</h1>

        {message && (
          <div
            style={{ color: error ? "red" : "#137333", marginBottom: "10px", fontWeight: 600, textAlign: "center" }}
            role="status"
            aria-live="polite"
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px", textAlign: "left" }}>
          <label htmlFor="current-password">Current Password</label>
          <input
            id="current-password"
            name="current_password"
            type="password"
            value={form.current_password}
            onChange={handleChange}
            required
            autoComplete="current-password"
            style={inputStyle}
          />
          <label htmlFor="new-password">New Password</label>
          <input
            id="new-password"
            name="new_password"
            type="password"
            value={form.new_password}
            onChange={handleChange}
            required
            minLength={8}
            autoComplete="new-password"
            style={inputStyle}
          />
          <label htmlFor="confirm-password">Confirm New Password</label>
          <input
            id="confirm-password"
            name="confirm_password"
            type="password"
            value={form.confirm_password}
            onChange={handleChange}
            required
            minLength={8}
            autoComplete="new-password"
            style={inputStyle}
          />
          <button type="submit" disabled={loading} style={buttonStyle}>
            {loading ? "Changing..." : "Change Password"}
          </button>
        </form>

        <p style={{ marginTop: "14px" }}>
          <a href={dashboardPath} style={{ color: "#0b5cff", textDecoration: "underline" }}>
            Back to Dashboard
          </a>
          {" · "}
          <a href="/forgot-password" style={{ color: "#0b5cff", textDecoration: "underline" }}>
            Forgot your password?
          </a>
        </p>
      </div>
    </div>
  );
}
