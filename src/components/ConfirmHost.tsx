"use client";

import React, { useEffect, useState } from "react";

// Global themed confirm dialog (replaces window.confirm). Listens for
// "vms:confirm-request" events dispatched by confirmDialog() in lib/confirm.
export default function ConfirmHost() {
  const [pending, setPending] = useState<{ message: string; resolve: (v: boolean) => void; confirmLabel?: string } | null>(null);

  useEffect(() => {
    function onRequest(e: Event) {
      const detail = (e as CustomEvent).detail as { message: string; resolve: (v: boolean) => void; confirmLabel?: string };
      setPending({ message: detail.message, resolve: detail.resolve, confirmLabel: detail.confirmLabel });
    }
    window.addEventListener("vms:confirm-request", onRequest);
    return () => window.removeEventListener("vms:confirm-request", onRequest);
  }, []);

  useEffect(() => {
    if (!pending) return;
    const current = pending;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        current.resolve(false);
        setPending(null);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pending]);

  if (!pending) return null;

  const done = (value: boolean) => {
    pending.resolve(value);
    setPending(null);
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Confirm"
      onClick={() => done(false)}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10001,
        background: "rgba(0,0,0,0.35)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "rgba(255,255,255,0.88)",
          backdropFilter: "blur(14px)",
          borderRadius: 18,
          boxShadow: "0 18px 40px rgba(0,0,0,0.25)",
          padding: 24,
          maxWidth: 380,
          width: "100%",
          textAlign: "center",
          fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
          color: "#111",
        }}
      >
        <p style={{ margin: "0 0 18px", fontSize: 16, fontWeight: 600 }}>{pending.message}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => done(false)}
            style={{
              borderRadius: 999,
              border: "1px solid rgba(0,0,0,.2)",
              background: "rgba(255,255,255,.6)",
              color: "#111",
              padding: "8px 18px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => done(true)}
            autoFocus
            style={{
              borderRadius: 999,
              border: "none",
              background: "#e53935",
              color: "#fff",
              padding: "8px 18px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {pending.confirmLabel || "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
