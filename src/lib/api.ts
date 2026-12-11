import axios from "axios";

// Same-origin by default in the Next.js deployment: pages call e.g.
// API.get("/patients/") against this "/api" base URL, exactly as they did
// against `${BACKEND_URL}/api/` when the backend was Django on Render.
// Auth uses httpOnly cookies set by the API (access 60m / refresh 1d with
// server-side rotation); no tokens are stored in JavaScript-readable storage.
const configuredBackend =
  process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_REACT_APP_BACKEND_URL;

const backendUrl = (configuredBackend || "").replace(/\/+$/, "");
const apiBaseUrl = backendUrl ? `${backendUrl}/api` : "/api";
export const BACKEND_URL = backendUrl;

// ------------------
// Axios instance
// ------------------
const API = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  timeout: 60000,
});

// ------------------
// Response interceptor: one silent cookie refresh + retry on 401
// ------------------
API.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;
    const isTimeout = error.code === "ECONNABORTED";
    const isNetworkError = error.message === "Network Error";

    if ((isTimeout || isNetworkError) && !originalRequest?._networkRetry) {
      originalRequest._networkRetry = true;
      return API(originalRequest);
    }

    const url = String(originalRequest?.url || "");
    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !url.includes("/token/refresh") &&
      !url.includes("/logout")
    ) {
      originalRequest._retry = true;

      try {
        await (API.post as any)("token/refresh/", {}, { _retry: true });
        return API(originalRequest);
      } catch (err) {
        localStorage.clear();
        window.location.href = "/login";
        return Promise.reject(err);
      }
    }

    return Promise.reject(error);
  }
);

// ------------------
// API Functions
// ------------------
export const getPatients = () => API.get("patients/");
export const getVisits = () => API.get("visits/");
export const getClients = () => API.get("clients/");
export const getAppointments = () => API.get("appointments/");
export const getReceipts = () => API.get("receipts/");
export const getMedications = () => API.get("medications/");
export const getDocuments = () => API.get("documents/");
export const getAllergies = () => API.get("allergies/");
export const getTreatments = () => API.get("treatments/");
export const getOverview = () => API.get("overview_customer/"); // client overview

// ------------------
// Login/logout helpers. Tokens travel only in httpOnly cookies set by the
// API; the access/refresh arguments are accepted for compatibility with
// existing login pages and intentionally not persisted in JS storage.
// ------------------
export function setTokens(access: string | null, refresh: string | null) {
  void access;
  void refresh;
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
}

export function clearTokens() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
}

export default API;
