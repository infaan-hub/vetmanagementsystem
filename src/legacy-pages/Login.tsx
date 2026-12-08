"use client";

import React, { useState } from "react";
import Link from "next/link";
import API, { setTokens } from "@/lib/api";
import { useRouter } from "next/navigation";
import { setRole } from "@/utils/auth";

export default function CustomerLogin() {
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
      let res;
      // Try normal login first
      try {
        res = await API.post("/login/", form);
      } catch (err) {
        if (err.response?.status === 403) {
          // fallback to doctor login
          res = await API.post("/doctor/login/", form);
        } else {
          throw err;
        }
      }

      if (!res.data?.access || !res.data?.refresh) {
        throw new Error("Token response is missing access/refresh fields.");
      }

      setTokens(res.data.access, res.data.refresh);

      // Determine role
      const role = res.data.user?.role || (res.data.user?.is_staff ? "doctor" : "customer");
      setRole(role);
      localStorage.setItem("username", res.data.user?.username || form.username);
      if (res.data.user?.email) {
        localStorage.setItem("email", res.data.user.email);
      }

      // Redirect based on role
      if (role === "doctor") router.push("/doctor-dashboard");
      else router.push("/customer-dashboard");
    } catch (err) {
      console.error("Login error:", err);
      setError(err.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="login-page"
      style={{
        fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
        minHeight: "100vh",
        position: "relative",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "48px 16px 24px",
        backgroundImage:
          "url('https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "repeat",
        WebkitFontSmoothing: "antialiased",
        MozOsxFontSmoothing: "grayscale",
        color: "#111",
        boxSizing: "border-box"
      }}
    >
      <Link
        href="/home"
        style={{
          position: "absolute",
          top: "16px",
          left: "16px",
          zIndex: 1,
          color: "#111",
          fontWeight: 700,
          textDecoration: "underline",
          background: "rgba(255,255,255,0.72)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          padding: "6px 12px",
          borderRadius: "999px"
        }}
      >
        {"< Home"}
      </Link>
      <div
        className="login-card"
        style={{
          /* Dark card matching the Contact Us card on /home/contact */
          background: "linear-gradient(165deg, rgba(18,18,18,0.9), rgba(44,44,44,0.82))",
          color: "#fff",
          border: "1px solid rgba(255,255,255,0.2)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          boxShadow: "0 14px 34px rgba(0,0,0,0.14)",
          borderRadius: "18px",
          padding: "18px",
          maxWidth: "340px",
          width: "100%",
          boxSizing: "border-box",
          textAlign: "center",
        }}
      >
        <h1 className="login-title" style={{ margin: "0 0 10px", fontSize: "22px" }}>
          Veterinary Management System Customer Login🐾
        </h1>
        <p className="login-sub" style={{ margin: "0 0 16px", color: "rgba(255,255,255,0.85)", fontSize: "14px" }}>
          Enter your credentials to access your client portal
        </p>

        {error && (
          <div
            style={{
              color: "#ff9a94",
              marginBottom: "10px",
              textAlign: "center",
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        <form
          className="login-form"
          onSubmit={handleSubmit}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            textAlign: "left",
          }}
        >
          <label htmlFor="username">Username</label>
          <input
            className="login-input"
            id="username"
            name="username"
            autoComplete="username"
            value={form.username}
            onChange={handleChange}
            required
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: "12px",
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: "16px",
              outline: "none",
            }}
          />

          <label htmlFor="password">Password</label>
          <input
            className="login-input"
            id="password"
            type="password"
            name="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            required
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: "12px",
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: "16px",
              outline: "none",
            }}
          />

          <button
            className="login-submit"
            type="submit"
            disabled={loading}
            style={{
              padding: "8px 16px",
              borderRadius: "999px",
              border: "none",
              background: "rgba(255,255,255,0.92)",
              color: "#111",
              fontWeight: 700,
              cursor: loading ? "default" : "pointer",
              transition:
                "transform .15s ease, background .15s ease, color .15s ease",
            }}
            onMouseOver={(e) => {
              if (!loading) {
                (e.target as HTMLElement).style.background = "rgba(255,255,255,0.92)";
                (e.target as HTMLElement).style.color = "#111";
                (e.target as HTMLElement).style.transform = "translateY(-3px)";
              }
            }}
            onMouseOut={(e) => {
              if (!loading) {
                (e.target as HTMLElement).style.background = "rgba(255,255,255,0.92)";
                (e.target as HTMLElement).style.color = "#111";
                (e.target as HTMLElement).style.transform = "translateY(0)";
              }
            }}
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="login-foot" style={{ marginTop: "12px", textAlign: "center" }}>
          No account?{" "}
          <span
            onClick={() => router.push("/register")}
            style={{ color: "#fff", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
          >
            Register here
          </span>
        </p>
      </div>
      <style>{`
        /* Label + focus styling matching the Contact Us form */
        .login-form label {
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: .8px;
        }
        .login-input:focus-visible,
        .login-submit:focus-visible {
          outline: 3px solid #0b5cff;
          outline-offset: 2px;
        }
        /* Phones: make the login card section smaller (the rules below
           use !important only to override the inline styles above). */
        @media (max-width: 480px) {
          .login-page { padding: 48px 12px 20px !important; }
          .login-card {
            max-width: 300px !important;
            padding: 16px 14px !important;
            border-radius: 14px !important;
          }
          .login-title {
            font-size: 19px !important;
            line-height: 1.25 !important;
            margin: 0 0 8px !important;
          }
          .login-sub {
            font-size: 13px !important;
            margin: 0 0 12px !important;
          }
          .login-form { gap: 8px !important; font-size: 14px !important; }
          .login-input { padding: 7px 9px !important; border-radius: 10px !important; }
          .login-submit { padding: 7px 14px !important; }
          .login-foot { margin-top: 10px !important; font-size: 14px !important; }
        }
      `}</style>
    </div>
  );
}
