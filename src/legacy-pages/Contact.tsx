"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function Contact() {
  const [contact, setContact] = useState({ name: "", email: "", phone: "", message: "" });
  const [contactStatus, setContactStatus] = useState("");
  const [contactError, setContactError] = useState(false);
  const [contactSending, setContactSending] = useState(false);

  async function handleContactSubmit(e: any) {
    e.preventDefault();
    setContactError(false);
    setContactStatus("");
    setContactSending(true);
    try {
      const res = await fetch("/api/contact/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contact),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail || "Could not send your message. Please try again.");
      setContact({ name: "", email: "", phone: "", message: "" });
      setContactStatus(data?.detail || "Message received. We will get back to you soon.");
    } catch (err: any) {
      setContactError(true);
      setContactStatus(err?.message || "Could not send your message. Please try again.");
    } finally {
      setContactSending(false);
    }
  }

  function handleContactChange(e: any) {
    const { name, value } = e.target;
    setContact((s) => ({ ...s, [name]: value }));
  }

  return (
    <div className="contact-page-root">
      <main className="contact-wrap">
        <Link href="/home" className="contact-back">← Back to Home</Link>
        <div className="premium-card contact-card" id="contact">
          <h1>Contact Us 🐾</h1>
          <a className="contact-line" href="mailto:infaanhameed@gmail.com"><strong>Email</strong> infaanhameed@gmail.com</a>
          <a className="contact-line" href="tel:+255711252758"><strong>Phone</strong> +255 711 252 758</a>
          <a className="contact-line" href="https://www.google.com/maps/search/?api=1&query=Morrocco+Street%2C+Fuoni%2C+Zanzibar" target="_blank" rel="noreferrer"><strong>Address</strong> Morrocco Street, Fuoni, Zanzibar</a>
          <p className="contact-line"><strong>Opening Hours</strong> Mon – Sat: 8:00 AM – 6:00 PM · Sunday: Emergency only</p>
          <p className="contact-line"><strong>Emergency</strong> Call or WhatsApp us any time for urgent pet care</p>
          <a className="whatsapp-btn" href="https://wa.me/255711252758" target="_blank" rel="noreferrer" aria-label="Chat with us on WhatsApp">💬 Chat on WhatsApp</a>
          <form className="contact-form" onSubmit={handleContactSubmit} aria-label="Send us a message">
            <label>
              Your Name
              <input name="name" value={contact.name} onChange={handleContactChange} required autoComplete="name" placeholder="Full name" />
            </label>
            <label>
              Email
              <input name="email" type="email" value={contact.email} onChange={handleContactChange} required autoComplete="email" placeholder="you@example.com" />
            </label>
            <label>
              Phone (optional)
              <input name="phone" type="tel" value={contact.phone} onChange={handleContactChange} autoComplete="tel" placeholder="+255 ..." />
            </label>
            <label>
              Message
              <textarea name="message" value={contact.message} onChange={handleContactChange} required rows={3} placeholder="How can we help your pet?" />
            </label>
            <button type="submit" className="contact-submit" disabled={contactSending}>
              {contactSending ? "Sending..." : "Send Message"}
            </button>
            {contactStatus && (
              <p className={`contact-status ${contactError ? "error" : "success"}`} role="status" aria-live="polite">
                {contactStatus}
              </p>
            )}
          </form>
        </div>
      </main>

      <style>{`
        .contact-page-root {
          min-height: 100vh;
          min-height: 100dvh;
          background-color: #111;
          background-image: url("https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg");
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          background-attachment: fixed;
          font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
          color: #111;
        }
        .contact-wrap {
          width: min(720px, 100%);
          margin: 0 auto;
          padding: 20px 14px 32px;
          box-sizing: border-box;
        }
        .contact-back {
          display: inline-block;
          text-decoration: none;
          border-radius: 999px;
          border: 1px solid transparent;
          padding: 8px 12px;
          font-weight: 700;
          background: rgba(0, 0, 0, 0.9);
          color: #fff;
          margin-bottom: 14px;
          transition: transform .16s ease, background .16s ease, color .16s ease;
        }
        .contact-back:hover {
          transform: translateY(-2px);
          background: rgba(0, 0, 0, 0.86);
          color: #fff;
        }
        .premium-card {
          background: linear-gradient(145deg, rgba(255,255,255,0.9), rgba(255,255,255,0.72));
          border: 1px solid rgba(255,255,255,0.62);
          backdrop-filter: blur(12px);
          border-radius: 18px;
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.14);
          padding: 18px;
        }
        .premium-card h1 {
          margin: 0 0 14px;
          font-size: 23px;
          letter-spacing: .2px;
        }
        .contact-card {
          background: linear-gradient(165deg, rgba(18,18,18,0.9), rgba(44,44,44,0.82));
          color: #fff;
          border-color: rgba(255,255,255,0.2);
        }
        .contact-line {
          margin: 0 0 12px;
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(255,255,255,0.08);
          border: 1px solid rgba(255,255,255,0.16);
          line-height: 1.45;
        }
        .contact-line strong {
          display: block;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: .8px;
          opacity: 0.82;
          margin-bottom: 2px;
        }
        a.contact-line { text-decoration: none; color: inherit; display: block; }
        a.contact-line:hover { background: rgba(255,255,255,0.16); }
        .whatsapp-btn {
          display: inline-block;
          text-decoration: none;
          background: #1faa55;
          color: #fff;
          border-radius: 999px;
          padding: 10px 18px;
          font-weight: 700;
          margin-bottom: 14px;
          transition: transform .16s ease, background .16s ease;
        }
        .whatsapp-btn:hover { transform: translateY(-2px); background: #178a45; }
        .contact-form { display: grid; gap: 10px; margin-top: 6px; }
        .contact-form label {
          display: grid;
          gap: 6px;
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: .8px;
          opacity: 0.95;
        }
        .contact-form input,
        .contact-form textarea {
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.25);
          border-radius: 12px;
          color: #fff;
          padding: 10px 12px;
          font: inherit;
          font-size: 15px;
          text-transform: none;
          letter-spacing: normal;
        }
        .contact-form input::placeholder,
        .contact-form textarea::placeholder { color: rgba(255,255,255,0.55); }
        .contact-submit {
          border: none;
          border-radius: 999px;
          background: rgba(255,255,255,0.92);
          color: #111;
          padding: 10px 18px;
          font-weight: 700;
          cursor: pointer;
          transition: transform .16s ease, background .16s ease;
        }
        .contact-submit:hover:not(:disabled) { transform: translateY(-2px); }
        .contact-submit:disabled { opacity: 0.6; cursor: default; }
        .contact-status { margin: 0; font-size: 14px; font-weight: 700; }
        .contact-status.success { color: #7ee2a8; }
        .contact-status.error { color: #ff9a94; }
        @media (prefers-reduced-motion: reduce) {
          .contact-back, .whatsapp-btn, .contact-submit { transition: none; }
        }
        .contact-back:focus-visible,
        a.contact-line:focus-visible,
        .whatsapp-btn:focus-visible,
        .contact-submit:focus-visible,
        .contact-form input:focus-visible,
        .contact-form textarea:focus-visible {
          outline: 3px solid #0b5cff;
          outline-offset: 2px;
        }
        @media (max-width: 430px) {
          .contact-wrap { padding: 14px 10px 24px; }
        }
      `}</style>
    </div>
  );
}
