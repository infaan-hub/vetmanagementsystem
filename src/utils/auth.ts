export const setRole = (role: string) => localStorage.setItem("role", role);
export const getRole = () => localStorage.getItem("role"); // "doctor", "customer" or "admin"
export const logout = (roleHint = "") => {
  const role = roleHint || localStorage.getItem("role");
  const target =
    role === "doctor" ? "/doctor/login" : role === "admin" ? "/admin/login" : "/login";
  // Revoke the refresh token server-side and clear the httpOnly cookies
  // before dropping the local session markers and redirecting.
  void (async () => {
    try {
      await fetch("/api/logout/", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: localStorage.getItem("refresh_token") || undefined }),
      });
    } catch (_err) {}
    localStorage.clear();
    window.location.replace(target);
  })();
};
