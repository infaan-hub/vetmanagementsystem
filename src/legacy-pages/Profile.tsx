"use client";

import React, { useEffect, useState } from "react";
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
  maxWidth: "460px",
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

export default function Profile() {
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", address: "" });
  const [info, setInfo] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const role = typeof window !== "undefined" ? getRole() : null;
  const dashboardPath =
    role === "admin" ? "/admin/dashboard" : role === "doctor" ? "/doctor-dashboard" : "/customer-dashboard";

  useEffect(() => {
    (async () => {
      try {
        const res = await API.get("/profile/");
        const d = res.data || {};
        setInfo(d);
        setForm({
          full_name: d.full_name || "",
          email: d.email || "",
          phone: d.phone || "",
          address: d.address || "",
        });
      } catch (err: any) {
        setError(true);
        setMessage(err?.response?.data?.detail || "Could not load your profile.");
      }
    })();
  }, []);

  function handleChange(e: any) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  async function handleSubmit(e: any) {
    e.preventDefault();
    setError(false);
    setMessage("");
    setLoading(true);
    try {
      const res = await API.patch("/profile/", form);
      setInfo(res.data);
      if (res.data?.email) localStorage.setItem("email", res.data.email);
      setMessage("Profile updated successfully.");
    } catch (err: any) {
      setError(true);
      setMessage(err?.response?.data?.detail || "Could not update your profile.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={outerStyle}>
      <div style={cardStyle}>
        <h1 style={{ margin: "0 0 16px", fontSize: "28px" }}>My Profile🐾</h1>

        {info && (
          <p style={{ margin: "0 0 16px", color: "#333", fontSize: "14px" }}>
            Username: <strong>{info.username}</strong> · Role: <strong>{info.role}</strong>
            {info.client_id ? (
              <>
                {" "}· Customer ID: <strong>{info.client_id}</strong>
              </>
            ) : null}
          </p>
        )}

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
          <label htmlFor="profile-name">Full Name</label>
          <input id="profile-name" name="full_name" value={form.full_name} onChange={handleChange} required autoComplete="name" style={inputStyle} />
          <label htmlFor="profile-email">Email</label>
          <input id="profile-email" name="email" type="email" value={form.email} onChange={handleChange} required autoComplete="email" style={inputStyle} />
          <label htmlFor="profile-phone">Phone</label>
          <input id="profile-phone" name="phone" value={form.phone} onChange={handleChange} autoComplete="tel" style={inputStyle} />
          <label htmlFor="profile-address">Address</label>
          <textarea id="profile-address" name="address" value={form.address} onChange={handleChange} rows={3} style={inputStyle} />
          <button type="submit" disabled={loading} style={buttonStyle}>
            {loading ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <p style={{ marginTop: "14px" }}>
          <a href={dashboardPath} style={{ color: "#0b5cff", textDecoration: "underline" }}>
            Back to Dashboard
          </a>
          {" · "}
          <a href="/change-password" style={{ color: "#0b5cff", textDecoration: "underline" }}>
            Change Password
          </a>
        </p>
      </div>
    </div>
  );
}
