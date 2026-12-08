"use client";

import React, { useState } from "react";
import Link from "next/link";
import API from "@/lib/api";
import { useRouter } from "next/navigation";

export default function DoctorRegister() {
  const router = useRouter();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    specialization: "",
    phone: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await API.post("/doctor/register/", form);
      console.log("Doctor registered:", res.data);
      router.push("/doctor/login");
    } catch (err) {
      console.error("Backend error:", err.response?.data || err.message);
      const detail =
        err.response?.data?.detail ||
        err.response?.data?.username ||
        err.response?.data?.email ||
        "Registration failed";
      setError(typeof detail === "string" ? detail : JSON.stringify(detail));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="dr-page"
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
        boxSizing: "border-box",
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
        className="dr-card"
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
          maxWidth: "360px",
          width: "100%",
          boxSizing: "border-box",
          textAlign: "center",
        }}
      >
        <h1 className="dr-title" style={{ margin: "0 0 10px", fontSize: "22px" }}>
          Doctor Registration🩺🐾
        </h1>
        <p className="dr-sub" style={{ margin: "0 0 16px", color: "rgba(255,255,255,0.85)", fontSize: "14px" }}>
          Fill in your details to create a doctor account
        </p>

        {error && (
          <div
            style={{
              color: "#ff9a94",
              fontWeight: 700,
              marginBottom: "12px",
              textAlign: "center",
            }}
          >
            {error}
          </div>
        )}

        <form
          className="dr-form"
          onSubmit={handleSubmit}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            textAlign: "left",
          }}
        >
          <input
            name="username"
            placeholder="Username"
            autoComplete="username"
            value={form.username}
            onChange={handleChange}
            required
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: 16,
              outline: "none",
            }}
          />
          <input
            name="email"
            placeholder="Email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            required
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: 16,
              outline: "none",
            }}
          />
          <input
            name="password"
            placeholder="Password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            required
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: 16,
              outline: "none",
            }}
          />
          <input
            name="first_name"
            placeholder="First Name"
            autoComplete="given-name"
            value={form.first_name}
            onChange={handleChange}
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: 16,
              outline: "none",
            }}
          />
          <input
            name="last_name"
            placeholder="Last Name"
            autoComplete="family-name"
            value={form.last_name}
            onChange={handleChange}
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: 16,
              outline: "none",
            }}
          />
          <input
            name="specialization"
            placeholder="Specialization"
            value={form.specialization}
            onChange={handleChange}
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: 16,
              outline: "none",
            }}
          />
          <input
            name="phone"
            placeholder="Phone"
            autoComplete="tel"
            value={form.phone}
            onChange={handleChange}
            style={{
              padding: "8px 10px",
              background: "rgba(255,255,255,0.1)",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.25)",
              color: "#fff",
              fontSize: 16,
              outline: "none",
            }}
          />

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "8px 16px",
              borderRadius: 999,
              border: "none",
              background: loading ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.92)",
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
            {loading ? "Registering…" : "Register"}
          </button>
        </form>
      </div>
      <style>{`
        /* Placeholder + focus styling matching the Contact Us form */
        .dr-form input::placeholder { color: rgba(255,255,255,0.55); }
        .dr-form input:focus-visible,
        .dr-form button:focus-visible {
          outline: 3px solid #0b5cff;
          outline-offset: 2px;
        }
        /* Phones: make the doctor registration card section smaller
           (!important only to override the inline styles above). */
        @media (max-width: 480px) {
          .dr-page { padding: 48px 12px 20px !important; }
          .dr-card {
            max-width: 300px !important;
            padding: 16px 14px !important;
            border-radius: 14px !important;
          }
          .dr-title {
            font-size: 19px !important;
            line-height: 1.25 !important;
            margin: 0 0 8px !important;
          }
          .dr-sub {
            font-size: 13px !important;
            margin: 0 0 12px !important;
          }
          .dr-form { gap: 8px !important; }
          .dr-form input { padding: 7px 9px !important; border-radius: 10px !important; }
          .dr-form button { padding: 7px 14px !important; }
        }
      `}</style>
    </div>
  );
}
