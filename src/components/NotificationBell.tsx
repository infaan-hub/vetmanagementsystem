"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import API from "@/lib/api";

type NotificationItem = {
  id: number;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string | null;
};

// Bell with unread count; polls every 30s. Clicking an item marks it read
// and follows its link (if any).
export default function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  async function load() {
    try {
      const res = await API.get("/notifications/");
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (_err) {}
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const unread = items.filter((i) => !i.is_read).length;

  async function markRead(n: NotificationItem) {
    if (!n.is_read) {
      try {
        await API.patch(`/notifications/${n.id}/`, { is_read: true });
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      } catch (_err) {}
    }
    setOpen(false);
    if (n.link) router.push(n.link);
  }

  async function markAllRead() {
    try {
      await API.post("/notifications/read-all/", {});
      setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    } catch (_err) {}
  }

  return (
    <div ref={wrapRef} style={{ position: "relative", marginLeft: "auto" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        style={{
          position: "relative",
          borderRadius: 999,
          border: "1px solid rgba(0,0,0,.15)",
          background: "rgba(255,255,255,.55)",
          padding: "8px 14px",
          fontWeight: 700,
          cursor: "pointer",
          fontSize: 16,
        }}
      >
        🔔
        {unread > 0 && (
          <span
            style={{
              position: "absolute",
              top: -6,
              right: -6,
              background: "#e53935",
              color: "#fff",
              borderRadius: 999,
              minWidth: 20,
              height: 20,
              display: "grid",
              placeItems: "center",
              fontSize: 11,
              padding: "0 5px",
            }}
          >
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 54,
            width: 320,
            maxWidth: "92vw",
            background: "rgba(255,255,255,.92)",
            backdropFilter: "blur(14px)",
            boxShadow: "0 18px 40px rgba(0,0,0,.18)",
            borderRadius: 14,
            padding: 12,
            zIndex: 9999,
            maxHeight: 420,
            overflowY: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <strong>Notifications</strong>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                style={{
                  borderRadius: 999,
                  border: "1px solid rgba(0,0,0,.15)",
                  background: "rgba(0,0,0,.85)",
                  color: "#fff",
                  padding: "4px 10px",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p style={{ margin: 0, color: "#555" }}>No notifications.</p>
          ) : (
            items.slice(0, 20).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => markRead(n)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  border: "none",
                  background: n.is_read ? "transparent" : "rgba(11,92,255,.08)",
                  borderRadius: 10,
                  padding: "8px 10px",
                  marginBottom: 6,
                  cursor: "pointer",
                  color: "#111",
                }}
              >
                <strong style={{ display: "block", fontSize: 14 }}>{n.title}</strong>
                <span style={{ display: "block", fontSize: 13, color: "#333" }}>{n.message}</span>
                <span style={{ display: "block", fontSize: 11, color: "#777" }}>
                  {n.created_at ? new Date(n.created_at).toLocaleString() : ""}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
