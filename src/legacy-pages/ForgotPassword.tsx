"use client";

import React, { useState } from "react";
import API from "@/lib/api";
import Link from "next/link";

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

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleRequest(e: any) {
    e.preventDefault();
    setError(false);
    setMessage("");
    setLoading(true);
    try {
      const res = await API.post("/password/reset-request/", { email });
      setMessage(res.data?.detail || "If an account with that email exists, a password reset token has been created.");
      if (res.data?.resetToken) setToken(res.data.resetToken);
    } catch (err: any) {
      setError(true);
      setMessage(err?.response?.data?.detail || "Could not process your request. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: any) {
    e.preventDefault();
    setError(false);
    setMessage("");
    if (newPassword !== confirmPassword) {
      setError(true);
      setMessage("New passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await API.post("/password/reset/", { token, new_password: newPassword });
      setMessage(res.data?.detail || "Password changed. Please log in.");
      setToken("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(true);
      setMessage(err?.response?.data?.detail || "Could not reset your password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={outerStyle}>
      <div style={cardStyle}>
        <h1 style={{ margin: "0 0 16px", fontSize: "28px" }}>Forgot Password🐾</h1>
        <p style={{ margin: "0 0 24px", color: "#222" }}>
          Enter your account email to create a password reset token.
        </p>

        {message && (
          <div
            style={{
              color: error ? "red" : "#137333",
              marginBottom: "10px",
              fontWeight: 600,
              textAlign: "center",
            }}
            role="status"
            aria-live="polite"
          >
            {message}
          </div>
        )}

        <form onSubmit={handleRequest} style={{ display: "flex", flexDirection: "column", gap: "14px", textAlign: "left" }}>
          <label htmlFor="reset-email">Email</label>
          <input
            id="reset-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            style={inputStyle}
          />
          <button type="submit" disabled={loading} style={buttonStyle}>
            {loading ? "Processing..." : "Request Reset Token"}
          </button>
        </form>

        {token && (
          <form onSubmit={handleReset} style={{ display: "flex", flexDirection: "column", gap: "14px", textAlign: "left", marginTop: 18 }}>
            <label htmlFor="reset-token">Reset Token</label>
            <input id="reset-token" name="token" value={token} readOnly style={inputStyle} />
            <label htmlFor="reset-new">New Password</label>
            <input
              id="reset-new"
              name="new_password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              style={inputStyle}
            />
            <label htmlFor="reset-confirm">Confirm New Password</label>
            <input
              id="reset-confirm"
              name="confirm_password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              style={inputStyle}
            />
            <button type="submit" disabled={loading} style={buttonStyle}>
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        )}

        <p style={{ marginTop: "14px" }}>
          <Link href="/login" style={{ color: "#0b5cff", textDecoration: "underline" }}>
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
