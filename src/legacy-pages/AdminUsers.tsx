"use client";

import React, { useEffect, useState } from "react";
import API from "@/lib/api";
import { crudThemeStyles } from "@/styles/crudThemeStyles";
import AdminSidebar from "@/components/AdminSidebar";

type UserRow = {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string;
  role: string;
  is_active: boolean;
  client_id: number | null;
};

const EMPTY_FORM = { full_name: "", username: "", email: "", phone: "", password: "", role: "customer" };

function roleLabel(role: string): string {
  if (role === "doctor") return "Doctor";
  if (role === "admin") return "Admin";
  return "Customer";
}

export default function AdminUsers() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [showRegisterForm, setShowRegisterForm] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    try {
      const res = await API.get("/admin/users/");
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      setStatus("Could not load users");
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  function clearForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  function startEdit(u: UserRow) {
    setShowRegisterForm(true);
    setEditingId(u.id);
    setForm({
      full_name: u.full_name || "",
      username: u.username || "",
      email: u.email || "",
      phone: u.phone || "",
      password: "",
      role: u.role === "admin" ? "customer" : u.role,
    });
    setStatus(`Editing ${u.username}`);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      if (editingId) {
        await API.patch(`/admin/users/${editingId}/`, form);
        setStatus("User updated");
      } else {
        await API.post("/admin/users/", form);
        setStatus("User registered");
      }
      clearForm();
      setShowRegisterForm(false);
      await loadUsers();
    } catch (err) {
      console.error(err);
      setStatus(err?.response?.data?.detail || "Failed to save user");
    }
  }

  async function handleToggleActive(u: UserRow) {
    try {
      await API.patch(`/admin/users/${u.id}/`, { is_active: !u.is_active });
      setStatus(u.is_active ? "User suspended" : "User activated");
      await loadUsers();
    } catch (err) {
      console.error(err);
      setStatus(err?.response?.data?.detail || "Failed to update user status");
    }
  }

  async function handleDelete(u: UserRow) {
    if (!window.confirm(`Delete user ${u.username}? This cannot be undone.`)) return;
    try {
      await API.delete(`/admin/users/${u.id}/`);
      if (editingId === u.id) clearForm();
      setStatus("User deleted");
      await loadUsers();
    } catch (err) {
      console.error(err);
      setStatus(err?.response?.data?.detail || "Failed to delete user");
    }
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <div className="crud-shell">
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/users" />

        <main className="crud-main">
          <div className="crud-content">
            {showRegisterForm && (
              <form onSubmit={handleSubmit}>
                <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>
                  {editingId ? "Edit User" : "Register User"}
                </h2>
                <label htmlFor="user-full-name">Full Name</label>
                <input
                  id="user-full-name"
                  name="full_name"
                  value={form.full_name}
                  onChange={handleChange}
                  placeholder="Full name"
                  autoComplete="name"
                  required
                />
                <label htmlFor="user-username">Username</label>
                <input
                  id="user-username"
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  placeholder="Username"
                  autoComplete="username"
                  required
                />
                <label htmlFor="user-email">Email</label>
                <input
                  id="user-email"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="Email"
                  autoComplete="email"
                  required
                />
                <label htmlFor="user-phone">Phone</label>
                <input
                  id="user-phone"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="Phone"
                  autoComplete="tel"
                />
                <label htmlFor="user-password">
                  Password{editingId ? " (leave blank to keep current)" : ""}
                </label>
                <input
                  id="user-password"
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder={editingId ? "New password (optional)" : "Password"}
                  autoComplete={editingId ? "new-password" : "current-password"}
                  required={!editingId}
                />
                <label htmlFor="user-role">Role</label>
                <select
                  id="user-role"
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  disabled={!!editingId}
                  required
                >
                  <option value="customer">Customer</option>
                  <option value="doctor">Doctor</option>
                </select>
                <button type="submit">{editingId ? "Update User" : "Register User"}</button>
                {editingId ? (
                  <button type="button" onClick={clearForm}>
                    Cancel
                  </button>
                ) : null}
              </form>
            )}
            <p className="status-msg">{status}</p>

            <section
              style={{
                background: "rgba(255,255,255,.72)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
                borderRadius: 18,
                padding: 18,
                boxShadow: "0 18px 40px rgba(0,0,0,.18)",
                marginTop: 14,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  marginBottom: 12,
                }}
              >
                <h2 style={{ margin: 0, fontSize: 20 }}>Users 🐾</h2>
                <button
                  type="button"
                  onClick={() => setShowRegisterForm((v) => !v)}
                  aria-expanded={showRegisterForm}
                  style={{
                    width: "auto",
                    flexShrink: 0,
                    padding: "8px 14px",
                    borderRadius: 999,
                    background: "#fff",
                    border: "1px solid rgba(0,0,0,.2)",
                    color: "#111",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {showRegisterForm ? "Hide form" : "+ Register User"}
                </button>
              </div>

              {loading ? (
                <p style={{ margin: 0, color: "#555" }}>Loading users…</p>
              ) : users.length === 0 ? (
                <p style={{ margin: 0, color: "#555" }}>No users yet.</p>
              ) : null}

              <div className="crud-list">
                {users.map((u) => (
                  <div key={u.id} className="crud-record-card">
                    <strong>{u.full_name || u.username}</strong>
                    <div>
                      @{u.username} · {u.email}
                    </div>
                    <div>
                      {roleLabel(u.role)} · {u.is_active ? "Active" : "Suspended"}
                      {u.phone ? ` · ${u.phone}` : ""}
                    </div>
                    <button type="button" className="action-btn" onClick={() => startEdit(u)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => handleToggleActive(u)}
                    >
                      {u.is_active ? "Suspend" : "Activate"}
                    </button>
                    <button type="button" className="action-btn" onClick={() => handleDelete(u)}>
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
