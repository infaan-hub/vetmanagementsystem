"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";

export default function Home() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [audience, setAudience] = useState<"all" | "doctor" | "customer">("all");
  const [showTop, setShowTop] = useState(false);
  const [contact, setContact] = useState({ name: "", email: "", phone: "", message: "" });
  const [contactStatus, setContactStatus] = useState("");
  const [contactError, setContactError] = useState(false);
  const [contactSending, setContactSending] = useState(false);

  // Role-aware header/CTAs: read after mount so server-rendered markup
  // (login buttons) hydrates cleanly, then swap to dashboard/logout.
  useEffect(() => {
    setRole(localStorage.getItem("role"));
  }, []);

  // Close the sidebar drawer on Escape / outside click.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!((e.target as HTMLElement).closest(".home-sidebar, .home-topbar"))) {
        setMobileNavOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileNavOpen(false);
    }
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Close the mobile menu on outside click / Escape.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!((e.target as HTMLElement).closest(".home-topbar"))) setMobileNavOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileNavOpen(false);
    }
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Back-to-top visibility.
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll-reveal for panels/cards (only hides content once JS is running).
  useEffect(() => {
    const root = document.querySelector(".home-root");
    root?.classList.add("reveal-enabled");
    const els = Array.from(document.querySelectorAll(".reveal:not(.in-view)"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("in-view");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [audience]);
  const pinImages = [
    "https://i.pinimg.com/736x/95/e1/58/95e158868c3ffe27a748e2d7a16ca410.jpg",
    "https://i.pinimg.com/736x/66/f2/7a/66f27a139976bf66316ea089fc022d67.jpg",
    "https://i.pinimg.com/736x/8d/d3/07/8dd307185c19f57313fcaf269aeccad8.jpg",
    "https://i.pinimg.com/736x/40/ca/34/40ca348056397314c11369684248701f.jpg",
    "https://i.pinimg.com/736x/8c/d0/24/8cd02418ea964e082f7fa32b6ea06125.jpg",
    "https://i.pinimg.com/736x/37/13/d0/3713d02b728ca1d82a7f5fa49214aae3.jpg",
  ];

  const features = [
    {
      title: "Pet Management",
      description: "Store pet profiles, breed details, and owner links in one place.",
      image: pinImages[0],
      alt: "A pet with its owner at a veterinary clinic, representing pet profile management",
      audience: "customer",
      guest: "/login",
      customer: "/patients",
      doctor: "/overview",
    },
    {
      title: "Appointment Booking",
      description: "Track upcoming visits and simplify schedule management.",
      image: pinImages[1],
      alt: "A calendar being marked for an upcoming veterinary appointment",
      audience: "customer",
      guest: "/login",
      customer: "/appointments",
      doctor: "/overview",
    },
    {
      title: "Treatment Records",
      description: "Keep diagnosis, treatment plans, and progress history organized.",
      image: pinImages[2],
      alt: "A veterinarian reviewing a pet's treatment and diagnosis records",
      audience: "doctor",
      guest: "/doctor/login",
      doctor: "/treatments",
      customer: "/overview",
    },
    {
      title: "Doctor Dashboard",
      description: "Give doctors a fast view of tasks, visits, and patient updates.",
      image: pinImages[3],
      alt: "A doctor checking clinic tasks and patient updates on a dashboard",
      audience: "doctor",
      guest: "/doctor/login",
      doctor: "/doctor-dashboard",
      customer: "/customer-dashboard",
    },
    {
      title: "Client Dashboard",
      description: "Help pet owners see records, reminders, and appointment status.",
      image: pinImages[4],
      alt: "A pet owner viewing their pets' appointments and records",
      audience: "customer",
      guest: "/login",
      customer: "/customer-dashboard",
      doctor: "/doctor-dashboard",
    },
    {
      title: "Medical Records",
      description: "Securely access complete health history whenever needed.",
      image: pinImages[5],
      alt: "A complete medical history folder for a pet patient",
      audience: "all",
      guest: "/login",
      customer: "/overview",
      doctor: "/overview",
    },
    {
      title: "Allergy & Vitals Tracking",
      description: "Record allergy alerts, weight, temperature, heart rate, and other vital signs at every visit.",
      image: pinImages[0],
      alt: "Vital signs being measured for a pet during a veterinary visit",
      audience: "doctor",
      guest: "/doctor/login",
      doctor: "/allergies",
      customer: "/overview",
    },
  ];

  const filteredFeatures =
    audience === "all"
      ? features
      : features.filter((f) => f.audience === audience || f.audience === "all");

  function destFor(item: (typeof features)[number]): string {
    if (role === "doctor") return item.doctor;
    if (role === "customer") return item.customer;
    return item.guest;
  }

  const authActions =
    role === "doctor"
      ? [
          { label: "Doctor Dashboard", href: "/doctor-dashboard" },
          { label: "Logout", href: "/logout?role=doctor" },
        ]
      : role === "customer"
        ? [
            { label: "Customer Dashboard", href: "/customer-dashboard" },
            { label: "Logout", href: "/logout?role=customer" },
          ]
        : [
            { label: "Customer Login", href: "/login" },
            { label: "Doctor Login", href: "/doctor/login" },
          ];

  const heroActions =
    role === "doctor"
      ? [{ label: "Go to Doctor Dashboard", href: "/doctor-dashboard" }]
      : role === "customer"
        ? [{ label: "Go to Customer Dashboard", href: "/customer-dashboard" }]
        : [
            { label: "Create Customer Account", href: "/register" },
            { label: "Register as Doctor", href: "/doctor/register" },
          ];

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
    <div className={`home-root ${mobileNavOpen ? "sidebar-open" : ""}`}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <div className="home-layout">
      <aside className="home-sidebar" id="home-sidebar">
        <h1 className="sr-only">Veterinary Management System</h1>
        <SidebarBrand />
        <nav className="home-side-nav" aria-label="Home">
          <Link href="/home" className="home-btn side-nav-link" onClick={() => setMobileNavOpen(false)}>Home</Link>
          {authActions.map((a) => (
            <Link key={a.label} href={a.href} className="home-btn side-nav-link" onClick={() => setMobileNavOpen(false)}>{a.label}</Link>
          ))}
          {!role && (
            <>
              <Link href="/register" className="home-btn side-nav-link" onClick={() => setMobileNavOpen(false)}>Create Customer Account</Link>
              <Link href="/doctor/register" className="home-btn side-nav-link" onClick={() => setMobileNavOpen(false)}>Register as Doctor</Link>
            </>
          )}
          <a href="#features" className="home-btn side-nav-link" onClick={() => setMobileNavOpen(false)}>Features</a>
          <a href="#contact" className="home-btn side-nav-link" onClick={() => setMobileNavOpen(false)}>Contact Us</a>
        </nav>
      </aside>
      <div className="home-content">
      <header className="home-topbar">
        <button
          type="button"
          className="home-menu-btn"
          aria-label="Toggle sidebar menu"
          aria-expanded={mobileNavOpen}
          aria-controls="home-sidebar"
          onClick={() => setMobileNavOpen((v) => !v)}
        >
          {"\u2630"}
        </button>
        <div id="home-actions" className="home-actions">
          {authActions.map((a) => (
            <Link key={a.label} href={a.href} className="home-btn" onClick={() => setMobileNavOpen(false)}>{a.label}</Link>
          ))}
        </div>
      </header>

      <main className="home-main" id="main-content" tabIndex={-1}>
        <section className="home-panel hero reveal">
          <h2 className="hero-title">Veterinary Management System🐾</h2>
          <div className="hero-paw-wrap" aria-hidden="true">
            <div className="hero-paw-circle">
              <svg className="hero-paw" viewBox="0 0 200 200" role="img" aria-label="" fill="#111">
                <defs>
                  <filter id="heroPawShadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#111827" floodOpacity="0.28" />
                  </filter>
                </defs>
                <g filter="url(#heroPawShadow)" transform="rotate(-8 100 100)">
                  <path d="M100 112 C74 112 54 132 52 156 C50 180 68 194 100 194 C132 194 150 180 148 156 C146 132 126 112 100 112 Z" />
                  <ellipse cx="42" cy="108" rx="14" ry="20" transform="rotate(-26 42 108)" />
                  <ellipse cx="74" cy="70" rx="15" ry="22" transform="rotate(-9 74 70)" />
                  <ellipse cx="126" cy="70" rx="15" ry="22" transform="rotate(9 126 70)" />
                  <ellipse cx="158" cy="108" rx="14" ry="20" transform="rotate(26 158 108)" />
                </g>
              </svg>
            </div>
          </div>
          <div className="hero-rest">
            <p className="page-desc">
              Manage pets, appointments, treatments, and medical records in one
              secure and easy platform for doctors and customers.
            </p>
            <div className="hero-actions">
              {heroActions.map((a) => (
                <Link key={a.label} href={a.href} className="home-btn">{a.label}</Link>
              ))}
            </div>
          </div>
        </section>

        <section className="home-panel reveal" id="features">
          <h3>Features 🐾</h3>
          <div className="feature-tabs" role="group" aria-label="Filter features by audience">
            {([
              ["all", "All Features"],
              ["doctor", "For Doctors"],
              ["customer", "For Customers"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`home-tab ${audience === value ? "active" : ""}`}
                aria-pressed={audience === value}
                onClick={() => setAudience(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="feature-grid">
            {filteredFeatures.map((item) => (
              <Link key={item.title} href={destFor(item)} className="feature-card reveal">
                <img src={item.image} alt={item.alt} className="feature-card-image" loading="lazy" />
                <h4>{item.title}</h4>
                <p>{item.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="home-panel split premium reveal">
          <div className="premium-card">
            <h3>Why Choose Us 🐾</h3>
            <div className="trust-grid">
              <article className="trust-item">
                <span className="trust-badge">Fast</span>
                <p>Quick workflows for doctors and customers.</p>
              </article>
              <article className="trust-item">
                <span className="trust-badge">Secure</span>
                <p>Protected records and controlled access.</p>
              </article>
              <article className="trust-item">
                <span className="trust-badge">Reliable</span>
                <p>Stable data tracking for every patient case.</p>
              </article>
              <article className="trust-item">
                <span className="trust-badge">Easy</span>
                <p>Clean screens that are simple to use daily.</p>
              </article>
            </div>
          </div>
          <div className="premium-card contact-card" id="contact">
            <h3>Contact Us 🐾</h3>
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
        </section>

        <section className="home-panel banner reveal">
          <h3>New here? Create your account 🐾</h3>
          <div className="banner-actions">
            <Link href="/register" className="home-btn black">Create Customer Account</Link>
            <Link href="/doctor/register" className="home-btn black">Register as Doctor</Link>
          </div>
          <h3 style={{ marginTop: 18 }}>Already have an account? 🐾</h3>
          <div className="banner-actions">
            {authActions.map((a) => (
              <Link key={a.label} href={a.href} className="home-btn black">{a.label}</Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <nav className="footer-links" aria-label="Footer">
          <Link href="/home">Home</Link>
          <Link href="/login">Customer Login</Link>
          <Link href="/doctor/login">Doctor Login</Link>
          <Link href="/register">Customer Register</Link>
          <Link href="/doctor/register">Doctor Register</Link>
          <a href="#contact">Contact Us</a>
        </nav>
        <p>(c) {new Date().getFullYear()} Veterinary Management System</p>
      </footer>
      </div>
      </div>

      {showTop && (
        <button
          type="button"
          className="back-to-top"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          ↑
        </button>
      )}

      <style>{`
        .home-root {
          min-height: 100vh;
          background-image: url("https://i.pinimg.com/736x/f8/ad/d5/f8add51acaad02b06db9c2c8b1483898.jpg");
          background-size: cover;
          background-position: center;
          background-repeat: repeat;
          font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
          color: #111;
        }
        .home-topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          padding: 16px 20px;
          background: rgba(255, 255, 255, 0.74);
          backdrop-filter: blur(10px);
          box-shadow: 0 10px 24px rgba(0, 0, 0, 0.14);
          position: sticky;
          top: 0;
          z-index: 1000;
        }
        .home-topbar h1 { margin: 0; font-size: 22px; }
        .home-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .home-menu-btn {
          display: none;
          border-radius: 10px;
          border: 1px solid rgba(0, 0, 0, 0.2);
          width: 40px;
          height: 40px;
          background: rgba(0, 0, 0, 0.9);
          color: #fff;
          font-size: 22px;
          line-height: 1;
          cursor: pointer;
        }
        .home-main {
          width: min(1080px, 100%);
          margin: 0 auto;
          padding: 20px 14px 12px;
          display: grid;
          gap: 14px;
        }
        .home-panel {
          background: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(10px);
          border-radius: 16px;
          box-shadow: 0 14px 30px rgba(0, 0, 0, 0.16);
          padding: 20px;
        }
        .hero {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          grid-template-areas: "title paw" "rest paw";
          align-items: center;
          column-gap: 28px;
        }
        .hero-title { grid-area: title; }
        .hero-paw-wrap { grid-area: paw; }
        .hero-rest { grid-area: rest; }
        .hero h2 {
          margin: 0 0 12px;
          font-size: clamp(2.6rem, 7vw, 6rem);
          line-height: 1.05;
          font-weight: 800;
        }
        .hero p { margin: 0; font-size: 17px; line-height: 1.6; }
        .hero-paw-wrap { flex-shrink: 0; }
        .hero-paw-circle {
          position: relative;
          width: clamp(170px, 26vw, 320px);
          aspect-ratio: 1;
          border-radius: 50%;
          background: radial-gradient(circle at 35% 30%, #ffffff 0%, #f4f6f9 55%, #e8edf3 100%);
          border: 1px solid rgba(17, 24, 39, 0.06);
          box-shadow: 0 30px 60px rgba(17, 24, 39, 0.18), inset 0 2px 12px rgba(255, 255, 255, 0.9), inset 0 -10px 24px rgba(17, 24, 39, 0.06);
          display: grid;
          place-items: center;
          animation: heroFloat 6s ease-in-out infinite;
        }
        .hero-paw-circle::after {
          content: "";
          position: absolute;
          inset: 11px;
          border-radius: 50%;
          border: 1.5px dashed rgba(17, 17, 17, 0.14);
          animation: heroRingSpin 36s linear infinite;
          pointer-events: none;
        }
        .hero-paw { width: 62%; height: auto; fill: #111; }
        @keyframes heroFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes heroRingSpin {
          to { transform: rotate(360deg); }
        }
        .hero .home-btn {
          padding: 14px 28px;
          font-size: 17px;
        }
        .feature-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 10px;
        }
        .feature-card {
          text-decoration: none;
          color: inherit;
          display: block;
          border-radius: 12px;
          border: 1px solid rgba(0, 0, 0, 0.1);
          background: rgba(255, 255, 255, 0.88);
          padding: 12px;
          overflow: hidden;
          transition: transform .16s ease, box-shadow .16s ease;
        }
        .feature-card-image {
          width: 100%;
          height: 160px;
          object-fit: cover;
          border-radius: 10px;
          display: block;
          margin-bottom: 10px;
          background: #eaeaea;
        }
        .feature-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 18px rgba(0, 0, 0, 0.12);
        }
        .feature-card h4 { margin: 0 0 6px; }
        .feature-card p { margin: 0; color: #333; line-height: 1.45; font-size: 14px; }
        .split {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .premium {
          background: transparent;
          box-shadow: none;
          padding: 0;
        }
        .premium-card {
          background: linear-gradient(145deg, rgba(255,255,255,0.9), rgba(255,255,255,0.72));
          border: 1px solid rgba(255,255,255,0.62);
          backdrop-filter: blur(12px);
          border-radius: 18px;
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.14);
          padding: 18px;
        }
        .premium-card h3 {
          margin: 0 0 10px;
          font-size: 23px;
          letter-spacing: .2px;
        }
        .trust-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .trust-item {
          background: rgba(255, 255, 255, 0.72);
          border: 1px solid rgba(0, 0, 0, 0.08);
          border-radius: 14px;
          padding: 12px;
        }
        .trust-badge {
          display: inline-block;
          background: #111;
          color: #fff;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 700;
          padding: 5px 10px;
          margin-bottom: 8px;
        }
        .trust-item p {
          margin: 0;
          font-size: 14px;
          line-height: 1.45;
          color: #2d2d2d;
        }
        .contact-card {
          background: linear-gradient(165deg, rgba(18,18,18,0.9), rgba(44,44,44,0.82));
          color: #fff;
          border-color: rgba(255,255,255,0.2);
        }
        .contact-card h3 {
          margin-bottom: 14px;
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
        .banner { text-align: center; }
        .banner-actions {
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 10px;
        }
        .home-btn {
          text-decoration: none;
          border-radius: 999px;
          border: 1px solid transparent;
          padding: 8px 12px;
          font-weight: 700;
          background: rgba(0, 0, 0, 0.9);
          color: #fff;
          transition: transform .16s ease, background .16s ease, color .16s ease;
        }
        .home-btn:hover {
          transform: translateY(-2px);
          background: rgba(0, 0, 0, 0.86);
          color: #fff;
        }
        .home-footer {
          margin-top: 12px;
          background: rgba(255, 255, 255, 0.74);
          backdrop-filter: blur(8px);
          text-align: center;
          padding: 18px 14px 24px;
        }
        .footer-links {
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 12px;
        }
        .footer-links a {
          text-decoration: none;
          color: #111;
          font-weight: 700;
        }
        .footer-links a:hover { text-decoration: underline; }
        .home-footer p { margin: 10px 0 0; }
        .skip-link {
          position: absolute;
          left: -9999px;
          top: 0;
          z-index: 2000;
          background: #111;
          color: #fff;
          padding: 10px 16px;
          border-radius: 0 0 12px 0;
          font-weight: 700;
        }
        .skip-link:focus { left: 0; }
        .home-brand-h1 { margin: 0; font-size: 22px; }
        .home-brand {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
          color: inherit;
          font-weight: 800;
        }
        .home-logo {
          width: 40px;
          height: 40px;
          object-fit: cover;
          border-radius: 10px;
          border: 1px solid rgba(0,0,0,0.12);
          background: #fff;
        }
        .hero-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 14px;
        }
        .feature-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 14px;
        }
        .home-tab {
          border: 1px solid rgba(0,0,0,0.18);
          background: rgba(255,255,255,0.6);
          color: #111;
          border-radius: 999px;
          padding: 8px 14px;
          font-weight: 700;
          cursor: pointer;
          transition: transform .16s ease, background .16s ease, color .16s ease;
        }
        .home-tab:hover { transform: translateY(-2px); }
        .home-tab.active { background: rgba(0,0,0,0.9); color: #fff; }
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
        .back-to-top {
          position: fixed;
          right: 18px;
          bottom: 18px;
          z-index: 1000;
          width: 46px;
          height: 46px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.4);
          background: rgba(0,0,0,0.9);
          color: #fff;
          font-size: 22px;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 10px 24px rgba(0,0,0,0.25);
          transition: transform .16s ease, background .16s ease;
        }
        .back-to-top:hover { transform: translateY(-2px); background: rgba(0,0,0,0.78); }
        .reveal-enabled .reveal {
          opacity: 0;
          transform: translateY(14px);
          transition: opacity .5s ease, transform .5s ease;
        }
        .reveal-enabled .reveal.in-view { opacity: 1; transform: none; }
        @media (prefers-reduced-motion: reduce) {
          .reveal-enabled .reveal { opacity: 1; transform: none; transition: none; }
          .feature-card, .home-btn, .home-tab, .whatsapp-btn, .contact-submit, .back-to-top { transition: none; }
          .hero-paw-circle, .hero-paw-circle::after { animation: none; }
        }
        .skip-link:focus-visible,
        .home-brand:focus-visible,
        .home-btn:focus-visible,
        .home-tab:focus-visible,
        .feature-card:focus-visible,
        a.contact-line:focus-visible,
        .whatsapp-btn:focus-visible,
        .contact-submit:focus-visible,
        .back-to-top:focus-visible,
        .footer-links a:focus-visible,
        .contact-form input:focus-visible,
        .contact-form textarea:focus-visible {
          outline: 3px solid #0b5cff;
          outline-offset: 2px;
        }
        .home-layout {
          display: flex;
          align-items: stretch;
          min-height: 100vh;
        }
        .home-sidebar {
          box-sizing: border-box;
          width: 260px;
          flex-shrink: 0;
          background: rgba(255, 255, 255, 0.78);
          backdrop-filter: blur(12px);
          border-right: 1px solid rgba(0,0,0,0.08);
          padding: 20px 16px;
          position: sticky;
          top: 0;
          height: 100vh;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
        }
        .home-content {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }
        .home-side-nav {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-top: 8px;
        }
        .side-nav-link { text-align: center; }
        .home-actions { margin-left: auto; }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
        @media (max-width: 900px) {
          .home-sidebar { display: none; }
          .home-root.sidebar-open .home-sidebar {
            display: flex;
            flex-direction: column;
            position: fixed;
            top: 0;
            left: 0;
            width: min(300px, 85vw);
            height: 100dvh;
            z-index: 9998;
            border-radius: 0 18px 18px 0;
            box-shadow: 18px 0 40px rgba(0,0,0,0.35);
          }
          .home-menu-btn { display: grid; place-items: center; }
          .home-actions { display: none; }
        }
        @media (max-width: 768px) {
          .home-topbar h1 {
            width: 100%;
            font-size: 19px;
          }
          .home-menu-btn {
            display: grid;
            place-items: center;
          }
          .home-actions {
            width: 100%;
            display: none;
          }
          .home-btn {
            flex: 1 1 calc(50% - 8px);
            text-align: center;
          }
          .hero {
            grid-template-columns: 1fr;
            grid-template-areas: "title" "paw" "rest";
            row-gap: 14px;
          }
          .hero-paw-wrap { justify-self: center; }
          .hero-paw-circle { width: min(200px, 55vw); }
          .hero h2 {
            font-size: clamp(2.6rem, 11vw, 3.4rem);
            line-height: 1.08;
          }
          .hero p {
            font-size: 15px;
          }
          .hero-actions {
            flex-direction: column;
          }
          .hero-actions .home-btn {
            width: 100%;
            text-align: center;
            box-sizing: border-box;
          }
          .split {
            grid-template-columns: 1fr;
          }
          .trust-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 430px) {
          .home-main {
            padding: 14px 10px 10px;
          }
          .home-panel {
            padding: 14px;
            border-radius: 12px;
          }
          .home-btn {
            flex: 1 1 100%;
          }
        }
      `}</style>
    </div>
  );
}
