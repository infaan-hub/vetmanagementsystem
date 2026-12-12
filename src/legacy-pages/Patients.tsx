"use client";

﻿import React, { useEffect, useRef, useState } from "react";
import API from "@/lib/api";
import { confirmDialog } from "@/lib/confirm";
import { crudThemeStyles } from "@/styles/crudThemeStyles";
import Link from "next/link";
import SidebarBrand from "@/components/SidebarBrand";
import NavIcon from "@/components/NavIcons";
import AdminSidebar from "@/components/AdminSidebar";
import { getRole } from "@/utils/auth";
import { usePathname, useRouter } from "next/navigation";

export default function Patients() {
  const router = useRouter();
  const pathname = usePathname();
  const fileRef = useRef<any>(null);
  const latestPhotoTokenRef = useRef(0);
  const [patients, setPatients] = useState<any[]>([]);
  const [currentClient, setCurrentClient] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [loadingClient, setLoadingClient] = useState(true);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [photoCache, setPhotoCache] = useState(() => readPhotoCache());
  const [form, setForm] = useState({
    name: "",
    species: "",
    breed: "",
    gender: "",
    color: "",
    date_of_birth: "",
    weight_kg: "",
    customer: "",
    photo: null,
  });

  // Doctors/admins have no "current customer": they pick the owning customer
  // in the form and see all patients. Customers are scoped to themselves.
  const role = typeof window !== "undefined" ? getRole() : "customer";
  const isDoctor = role === "doctor";
  const isAdmin = role === "admin";
  const [showRegisterForm, setShowRegisterForm] = useState(!isAdmin);
  const isAdminRoute = pathname?.startsWith("/admin/") ?? isAdmin;
  const basePath = isAdminRoute ? "/admin/patients" : "/patients";
  const formPath = `${basePath}/form`;
  const physicallyPath = `${basePath}/physically`;
  // trailingSlash is enabled, so normalize "/patients/form/" -> "/form".
  const isFormRoute = (pathname || "").replace(/\/+$/, "").endsWith("/form");
  // Split view (doctor/customer /patients routes only): the list lives on
  // /patients; the registration form lives on /patients/form and opens
  // when "+ Register Patient" (or Edit) is tapped. Admin keeps inline.
  const isSplitView = !isAdminRoute && (pathname?.startsWith("/patients") ?? false);
  const step = pathname?.includes("/physically") ? 2 : 1;
  const isProcess = Boolean(pathname?.startsWith("/patients") || pathname?.startsWith("/admin/patients"));
  const effectiveShowForm = isProcess ? true : showRegisterForm;

  const DRAFT_KEY = "patientProcessDraft";
  const FLASH_KEY = "patientProcessFlash";

  function persistDraft(nextForm = form, nextEditingId = editingId, nextPhotoDataUrl = photoDataUrl, nextPhotoPreviewUrl = photoPreviewUrl) {
    try {
      const rest = { ...nextForm };
      delete (rest as any).photo;
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ form: rest, editingId: nextEditingId, photoDataUrl: nextPhotoDataUrl, photoPreviewUrl: nextPhotoPreviewUrl })
      );
    } catch (_err) {}
  }

  function clearDraft() {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch (_err) {}
  }

  function loadDraft() {
    let draft: any = null;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) draft = JSON.parse(raw);
    } catch (_err) {}
    if (draft?.form) {
      const rest = { ...draft.form };
      delete rest.photo;
      setForm((s) => ({ ...s, ...rest }));
      if (draft.editingId) setEditingId(draft.editingId);
      if (draft.photoDataUrl) setPhotoDataUrl(draft.photoDataUrl);
      if (draft.photoPreviewUrl || draft.photoDataUrl) setPhotoPreviewUrl(draft.photoPreviewUrl || draft.photoDataUrl);
    }
    try {
      const flash = sessionStorage.getItem(FLASH_KEY);
      if (flash) {
        setStatus(flash);
        sessionStorage.removeItem(FLASH_KEY);
      }
    } catch (_err) {}
    if (step === 2 && !(draft?.form?.name && draft?.form?.species)) {
      router.replace(isSplitView ? formPath : basePath);
    }
  }

  function validateStep1(f = form) {
    if (!String(f.name || "").trim()) return "Name is required";
    if (!String(f.species || "").trim()) return "Species is required";
    if (!String(f.breed || "").trim()) return "Breed is required";
    if (!String(f.color || "").trim()) return "Color is required";
    return "";
  }

  // Auto-advance: once Name, Species, Breed, Color and the patient photo
  // are all filled on the first page, go straight to /patients/physically/
  // without waiting for a Continue tap.
  function advanceToPhysically(nextForm = form, nextPhotoDataUrl = photoDataUrl, nextPhotoPreviewUrl = photoPreviewUrl) {
    if (step !== 1) return;
    if (validateStep1(nextForm) !== "" || !nextPhotoDataUrl) return;
    setStatus("");
    persistDraft(nextForm, editingId, nextPhotoDataUrl, nextPhotoPreviewUrl);
    router.push(physicallyPath);
  }

  function goBack() {
    persistDraft(form, editingId, photoDataUrl, photoPreviewUrl);
    // Step 2 goes back to the step-1 form; step 1 goes to the list.
    router.push(step === 2 ? (isSplitView ? formPath : basePath) : basePath);
  }

  useEffect(() => {
    initPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function initPage() {
    // Restore the process draft immediately so Back/Continue can never
    // persist the still-empty default form while the customer is loading;
    // loadCurrentClient merges the customer id in afterwards.
    loadDraft();
    const customer = await loadCurrentClient();
    await loadPatients(customer);
  }

  function toList(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data?.data)) return data.data;
    return [];
  }

  async function loadPatients(clientOverride = null, searchTerm: string | null = null) {
    try {
      const activeClient = clientOverride || currentClient;
      const activeClientId = isDoctor || isAdmin
        ? ""
        : String(
            activeClient?.id ??
            activeClient?.customer_id ??
            localStorage.getItem("customer_id") ??
            ""
          );

      const q = (searchTerm ?? patientSearch).trim();
      const params = new URLSearchParams({ include_photo: "1", limit: "200" });
      if (q) params.set("search", q);
      const res = await API.get(`/patients/?${params.toString()}`);
      let list = toList(res.data);

      if (activeClientId) {
        list = list.filter(
          (p) => String(p?.customer?.id ?? p?.customer_id ?? p?.customer ?? "") === activeClientId
        );
      }

      setPatients(list);
      list.forEach((p) => {
        if (p?.photo_data && String(p.photo_data).startsWith("data:image/")) {
          const keys = [p.id, p.patient_id].filter(Boolean);
          cachePhotoForKeys(keys, p.photo_data);
        }
      });
    } catch (err) {
      console.error(err);
      setStatus("Could not load patients");
    }
  }

  async function loadCurrentClient() {
    setLoadingClient(true);
    if (isDoctor || isAdmin) {
      try {
        const res = await API.get("/customers/");
        setCustomers(toList(res.data));
      } catch (_err) {
        setCustomers([]);
      }
      setCurrentClient(null);
      setLoadingClient(false);
      return null;
    }
    const storedClientId = String(localStorage.getItem("customer_id") || "");
    const username = String(localStorage.getItem("username") || "").toLowerCase();
    const email = String(localStorage.getItem("email") || "").toLowerCase();

    try {
      const res = await API.get("/customers/");
      const list = toList(res.data);
      if (!list.length) {
        setCurrentClient(null);
        setStatus("Could not load logged customer");
        return null;
      }

      const matched =
        list.find((c) => String(c?.id ?? c?.customer_id ?? "") === storedClientId) ||
        list.find((c) => String(c?.username || "").toLowerCase() === username) ||
        list.find((c) => String(c?.email || "").toLowerCase() === email) ||
        list[0];

      setCurrentClient(matched);
      const customerId = String(matched?.id ?? matched?.customer_id ?? "");
      if (customerId) localStorage.setItem("customer_id", customerId);

      setForm((s) => ({
        ...s,
        customer: customerId,
      }));
      return matched;
    } catch (_err) {
      setCurrentClient(null);
      setStatus("Could not load logged customer");
      return null;
    } finally {
      setLoadingClient(false);
    }
  }

  const svgPlaceholder = (() => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='160'>
      <rect width='100%' height='100%' fill='#eeeeee'/>
      <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#888' font-family='Segoe UI, Arial' font-size='18'>No Photo</text>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  })();

  function readPhotoCache() {
    try {
      const raw = localStorage.getItem("patientPhotoCache");
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function writePhotoCache(next) {
    setPhotoCache(next);
    try {
      localStorage.setItem("patientPhotoCache", JSON.stringify(next));
    } catch (_err) {}
  }

  function cachePhotoForKeys(keys, dataUrl) {
    if (!dataUrl) return;
    const next = { ...photoCache };
    keys.filter(Boolean).forEach((k) => {
      next[String(k)] = dataUrl;
    });
    writePhotoCache(next);
  }

  function getCachedPhotoForPatient(patient) {
    const keys = [
      patient?.id,
      patient?.patient_id,
      patient?.patientId,
    ].filter(Boolean);
    for (const k of keys) {
      const hit = photoCache[String(k)];
      if (hit) return hit;
    }
    return "";
  }

  function getPhotoForPatient(patient) {
    if (patient?.photo_data && String(patient.photo_data).startsWith("data:image/")) {
      return patient.photo_data;
    }
    return getCachedPhotoForPatient(patient);
  }

  function fileToDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  async function buildPhotoDataUrl(file): Promise<string> {
    const raw = (await fileToDataUrl(file)) as string;
    if (!raw) return "";
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 480;
          const maxH = 640;
          const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
          const targetW = Math.round(img.naturalWidth * ratio);
          const targetH = Math.round(img.naturalHeight * ratio);
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } catch (_err) {
          resolve("");
        }
      };
      img.onerror = () => resolve("");
      img.src = raw;
    });
  }

  function handleChange(e) {
    const { name, value, files } = e.target;
    if (name === "photo") {
      const file = files?.[0] || null;
      if (file && !file.type.startsWith("image/")) {
        setStatus("Only image files are allowed.");
        if (fileRef.current) fileRef.current.value = "";
        setForm((s) => ({ ...s, photo: null }));
        return;
      }
      setStatus("");
      setForm((s) => ({ ...s, photo: file }));
      setPhotoPreviewUrl("");
      setPhotoDataUrl("");
      if (file) {
        const token = ++latestPhotoTokenRef.current;
        buildPhotoDataUrl(file).then((dataUrl) => {
          if (token !== latestPhotoTokenRef.current) return;
          if (!dataUrl) {
            setStatus("Failed to read image. Try a smaller file.");
            return;
          }
          setPhotoDataUrl(dataUrl);
          setPhotoPreviewUrl(dataUrl);
          advanceToPhysically(form, dataUrl, dataUrl);
        });
      }
      return;
    }
    const wasComplete = validateStep1(form) === "" && !!photoDataUrl;
    const next = { ...form, [name]: value };
    setForm(next);
    if (!wasComplete) advanceToPhysically(next, photoDataUrl, photoPreviewUrl);
  }

  function clearForm() {
    clearDraft();
    setEditingId(null);
    setForm({
      name: "",
      species: "",
      breed: "",
      gender: "",
      color: "",
      date_of_birth: "",
      weight_kg: "",
      customer: String(currentClient?.id ?? currentClient?.customer_id ?? ""),
      photo: null,
    });
    setPhotoPreviewUrl("");
    setPhotoDataUrl("");
    if (fileRef.current) fileRef.current.value = "";
  }

  // Cancel (edit mode): clear the form; in split view return to the list.
  function cancelEdit() {
    clearForm();
    if (isSplitView) router.push(basePath);
  }

  function startEdit(p) {
    setShowRegisterForm(true);
    const rawGender = String(p.gender || "").trim();
    const gender = /^female$/i.test(rawGender) ? "Female" : /^male$/i.test(rawGender) ? "Male" : rawGender;
    const nextForm = {
      name: p.name || "",
      species: p.species || "",
      breed: p.breed || "",
      gender,
      color: p.color || "",
      date_of_birth: p.date_of_birth || "",
      weight_kg: p.weight_kg || "",
      customer: String(p.customer?.id ?? p.customer ?? ""),
      photo: null,
    };
    const existingPhoto =
      p.photo_data && String(p.photo_data).startsWith("data:image/")
        ? p.photo_data
        : getCachedPhotoForPatient(p) || "";
    setEditingId(p.id);
    setForm(nextForm);
    setPhotoDataUrl(existingPhoto);
    setPhotoPreviewUrl(existingPhoto);
    persistDraft(nextForm, p.id, existingPhoto, existingPhoto);
    if (isSplitView) router.push(formPath);
    else if (step !== 1) router.push(basePath);
  }

  async function handleDelete(id) {
    if (!await confirmDialog("Delete this patient?")) return;
    try {
      await API.delete(`/patients/${id}/`);
      if (editingId === id) clearForm();
      setStatus("Patient deleted");
      await loadPatients();
    } catch (err) {
      console.error(err);
      setStatus("Failed to delete patient");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const activeClientId = String(
      form.customer ||
      currentClient?.id ||
      currentClient?.customer_id ||
      localStorage.getItem("customer_id") ||
      ""
    );
    // Regular customers don't need a pre-loaded customer id: the API provisions
    // their customer profile on first patient creation. Only admin/doctor
    // flows must pick an explicit customer.
    const needsClient = isAdmin || isDoctor;
    if (!form.name || !form.species || !form.gender || (needsClient && !activeClientId)) {
      setStatus("Name, species, gender and customer are required.");
      return;
    }
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v === null || v === undefined || v === "") return;
      if (k === "photo" || k === "customer") return;
      fd.append(k, v);
    });
    fd.append("customer", activeClientId);
    if (photoDataUrl) {
      fd.append("photo_data", photoDataUrl);
    }
    try {
      let response;
      if (editingId) {
        response = await API.patch(`/patients/${editingId}/`, fd, { headers: { "Content-Type": "multipart/form-data" } });
        setStatus("Patient updated");
      } else {
        fd.append("patient_id", `P-${Math.floor(Math.random() * 900000 + 100000)}`);
        response = await API.post("/patients/", fd, { headers: { "Content-Type": "multipart/form-data" } });
        setStatus("Patient added");
      }
      const msg = editingId ? "Patient updated" : "Patient added";
      if (photoDataUrl) {
        const saved = response?.data || {};
        const keys = [
          editingId,
          saved?.id,
          saved?.patient_id,
        ].filter(Boolean);
        cachePhotoForKeys(keys, photoDataUrl);
      }
      clearDraft();
      try {
        sessionStorage.setItem(FLASH_KEY, msg);
      } catch (_err) {}
      clearForm();
      if (isProcess) {
        router.push(basePath);
      } else {
        setStatus(msg);
        await loadPatients();
      }
    } catch (err) {
      console.error(err);
      const apiDetail =
        err?.response?.data?.detail ||
        err?.response?.data?.gender?.[0] ||
        err?.response?.data?.name?.[0] ||
        err?.response?.data?.species?.[0] ||
        err?.response?.data?.customer?.[0];
      setStatus(apiDetail || "Failed to save patient");
    }
  }

  function exportPatientsCsv() {
    if (!patients.length) return;
    const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows: any[][] = [
      ["ID", "Name", "Species", "Breed", "Color", "Gender", "Date of Birth", "Weight", "Customer", "Customer Email"],
      ...patients.map((p: any) => [
        p.id ?? "",
        p.name ?? "",
        p.species ?? "",
        p.breed ?? "",
        p.color ?? "",
        p.gender ?? "",
        p.date_of_birth || p.dob || p.birth_date || "",
        p.weight ?? "",
        p.customer_name || p.customer?.full_name || p.customer?.username || (typeof p.customer === "object" ? "" : p.customer ?? ""),
        p.customer_email || p.customer?.email || "",
      ]),
    ];
    const csv = rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "patients.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="crud-page">
      <style>{crudThemeStyles}</style>
      <style>{`
        .patient-list.crud-list{
          grid-template-columns:repeat(auto-fill,minmax(220px,1fr));
          gap:16px;
          margin-top:14px;
        }
        .patient-card.crud-record-card{
          margin:0;
          padding:0;
          min-width:0;
          overflow:hidden;
          display:flex;
          flex-direction:column;
          border:1px solid rgba(17,17,17,.09);
          border-radius:20px;
          background:linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,255,255,.78));
          box-shadow:0 12px 30px rgba(17,17,17,.14);
        }
        .patient-card__media{
          position:relative;
          flex:none;
          background:#ece7df;
        }
        .patient-card__media .patient-photo{
          width:100%;
          height:auto;
          aspect-ratio:4/3;
          display:block;
          object-fit:cover;
          border:0;
          border-radius:0;
        }
        .patient-card__id{
          position:absolute;
          top:8px;
          left:8px;
          max-width:78%;
          padding:3px 8px;
          border-radius:999px;
          background:rgba(17,17,17,.72);
          color:#fff;
          font-size:10px;
          font-weight:800;
          letter-spacing:.02em;
          white-space:nowrap;
          overflow:hidden;
          text-overflow:ellipsis;
        }
        .patient-card__body{
          flex:1;
          display:flex;
          flex-direction:column;
          gap:5px;
          padding:12px;
        }
        .patient-card__name{
          display:block;
          font-size:17px;
          line-height:1.2;
          white-space:nowrap;
          overflow:hidden;
          text-overflow:ellipsis;
        }
        .patient-card__subtitle,.patient-card__owner{
          white-space:nowrap;
          overflow:hidden;
          text-overflow:ellipsis;
        }
        .patient-card__subtitle{
          color:#333;
          font-size:13px;
          font-weight:600;
        }
        .patient-card__owner{
          color:#666;
          font-size:12px;
        }
        .patient-card__meta{
          display:flex;
          flex-wrap:wrap;
          gap:6px;
          margin-top:2px;
        }
        .patient-card__meta span{
          padding:3px 8px;
          border-radius:999px;
          background:rgba(17,17,17,.07);
          color:#222;
          font-size:11px;
          font-weight:700;
          line-height:1.3;
          white-space:nowrap;
        }
        .patient-card__actions{
          margin-top:auto;
          padding-top:8px;
          display:grid;
          grid-template-columns:1fr 1fr;
          gap:8px;
        }
        .patient-card__actions button{
          width:100%;
          min-height:38px;
          padding:8px 6px;
          font-size:13px;
          white-space:nowrap;
        }
        .patient-card__delete{
          color:#b3261e !important;
          background:rgba(179,38,30,.08) !important;
          border-color:rgba(179,38,30,.28) !important;
        }
        .patient-card__delete:hover{
          background:#b3261e !important;
          color:#fff !important;
        }
        @media (max-width: 900px){
          .patient-list.crud-list{
            grid-template-columns:repeat(auto-fill,minmax(200px,1fr));
          }
        }
        @media (max-width: 640px){
          .crud-panel{
            padding:12px;
          }
          .patient-list.crud-list{
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:10px;
          }
          .patient-card.crud-record-card{
            border-radius:16px;
          }
          .patient-card__body{
            padding:10px;
            gap:4px;
          }
          .patient-card__name{
            font-size:15px;
          }
          .patient-card__subtitle{
            font-size:12px;
          }
          .patient-card__owner{
            font-size:11px;
          }
          .patient-card__meta span{
            font-size:10px;
            padding:2px 7px;
          }
          .patient-card__actions{
            gap:6px;
            padding-top:6px;
          }
          .patient-card__actions button{
            min-height:36px;
            font-size:12px;
          }
        }
      `}</style>
      <div className="crud-shell">
      {isAdmin ? (
        <AdminSidebar variant="crud-sidebar" activeHref="/admin/patients" />
      ) : (
      <aside className="crud-sidebar">
        <SidebarBrand />
        <h2>{isDoctor ? "VMS Doctor Panel" : "VMS Customer Panel"}</h2>
        {isDoctor ? (
          <nav className="crud-nav" aria-label="Doctor panel">
            <Link href="/doctor-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
            <Link href="/doctor/overview"><NavIcon name="overview" />Overview</Link>
            <Link href="/patients" className="active" aria-current="page"><NavIcon name="patients" />Patients</Link>
            <Link href="/appointments"><NavIcon name="appointments" />Appointments</Link>
            <Link href="/doctor/customer"><NavIcon name="customers" />Customers</Link>
            <Link href="/doctor/visits"><NavIcon name="visits" />Visits</Link>
            <Link href="/doctor/treatments"><NavIcon name="treatments" />Treatments</Link>
            <Link href="/doctor/vitals"><NavIcon name="vitals" />Vitals</Link>
            <Link href="/doctor/medical-notes"><NavIcon name="medical-notes" />Medical Notes</Link>
            <Link href="/doctor/medications"><NavIcon name="medications" />Medications</Link>
            <Link href="/doctor/documents"><NavIcon name="documents" />Documents</Link>
            <Link href="/doctor/receipts"><NavIcon name="receipts" />Receipts</Link>
          </nav>
        ) : (
          <nav className="crud-nav" aria-label="Customer panel">
            <Link href="/customer-dashboard"><NavIcon name="dashboard" />Dashboard</Link>
            <Link href="/overview"><NavIcon name="overview" />Overview</Link>
            <Link href="/appointments"><NavIcon name="appointments" />Appointments</Link>
            <Link href="/patients" className="active" aria-current="page"><NavIcon name="patients" />Patients</Link>
          </nav>
        )}
        <div className="sidebar-profile">
          <a className="logout-btn" href={isDoctor ? "/logout?role=doctor" : "/logout?role=customer"}>Logout</a>
        </div>
      </aside>
      )}
      <main className="crud-main">
      <div className="crud-content">
      {(effectiveShowForm && (!isSplitView || isFormRoute || step === 2)) && (
      <form onSubmit={step === 2 ? handleSubmit : (e) => e.preventDefault()}>
        {step === 1 ? (
        <>
        <label htmlFor="patient-name">Name</label>
        <input
          id="patient-name"
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Name"
          autoComplete="off"
          required
        />
        <label htmlFor="patient-species">Species</label>
        <input
          id="patient-species"
          name="species"
          value={form.species}
          onChange={handleChange}
          placeholder="Species (e.g. Dog)"
          autoComplete="off"
          list="species-options"
          required
        />
        <datalist id="species-options">
          <optgroup label="Dogs & Cats">
            <option value="Dog" />
            <option value="Cat" />
          </optgroup>
          <optgroup label="Horses & Large Animals">
            <option value="Horse" />
            <option value="Donkey" />
            <option value="Mule" />
            <option value="Camel" />
          </optgroup>
          <optgroup label="Farm & Livestock">
            <option value="Cattle" />
            <option value="Sheep" />
            <option value="Goat" />
            <option value="Pig" />
            <option value="Buffalo" />
          </optgroup>
          <optgroup label="Poultry">
            <option value="Chicken" />
            <option value="Duck" />
            <option value="Goose" />
            <option value="Turkey" />
            <option value="Guinea Fowl" />
          </optgroup>
          <optgroup label="Small Mammals (pets)">
            <option value="Rabbit" />
            <option value="Guinea Pig" />
            <option value="Hamster" />
            <option value="Rat" />
            <option value="Mouse" />
            <option value="Ferret" />
            <option value="Hedgehog" />
          </optgroup>
          <optgroup label="Birds">
            <option value="Parrot" />
            <option value="Budgerigar" />
            <option value="Canary" />
            <option value="Finch" />
            <option value="Pigeon" />
            <option value="Owl" />
            <option value="Falcon" />
          </optgroup>
          <optgroup label="Reptiles & Amphibians">
            <option value="Snake" />
            <option value="Lizard" />
            <option value="Gecko" />
            <option value="Chameleon" />
            <option value="Iguana" />
            <option value="Turtle" />
            <option value="Tortoise" />
            <option value="Frog" />
          </optgroup>
          <optgroup label="Fish & Aquatic">
            <option value="Goldfish" />
            <option value="Tropical Fish" />
            <option value="Koi" />
          </optgroup>
          <optgroup label="Exotic & Wildlife">
            <option value="Monkey" />
            <option value="Deer" />
            <option value="Elephant" />
            <option value="Lion" />
            <option value="Tiger" />
            <option value="Other" />
          </optgroup>
        </datalist>
        <label htmlFor="patient-breed">Breed</label>
        <input
          id="patient-breed"
          name="breed"
          value={form.breed}
          onChange={handleChange}
          placeholder="Breed"
          autoComplete="off"
        />
        <label htmlFor="patient-color">Color</label>
        <input
          id="patient-color"
          name="color"
          value={form.color}
          onChange={handleChange}
          placeholder="Color"
          autoComplete="off"
        />
        <label htmlFor="patient-photo">Patient Photo</label>
        <input
          id="patient-photo"
          ref={fileRef}
          type="file"
          name="photo"
          accept="image/*"
          onChange={handleChange}
          autoComplete="off"
        />
        {photoPreviewUrl ? (
          <img className="patient-photo" src={photoPreviewUrl} alt="Selected patient" />
        ) : null}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {isSplitView ? <button type="button" onClick={goBack}>Back to Patients</button> : null}
          {editingId ? <button type="button" onClick={cancelEdit}>Cancel</button> : null}
        </div>
        </>
        ) : null}

        {step === 2 ? (
        <>
        <label htmlFor="patient-gender">Gender</label>
        <select
          id="patient-gender"
          name="gender"
          value={form.gender}
          onChange={handleChange}
          required
        >
          <option value="">Select gender</option>
          <option>Male</option>
          <option>Female</option>
        </select>
        <label htmlFor="patient-dob">Date of Birth</label>
        <input
          id="patient-dob"
          type="date"
          name="date_of_birth"
          value={form.date_of_birth}
          onChange={handleChange}
          autoComplete="off"
        />
        <label htmlFor="patient-weight">Weight (kg)</label>
        <input
          id="patient-weight"
          type="number"
          step="0.01"
          name="weight_kg"
          value={form.weight_kg}
          onChange={handleChange}
          placeholder="Weight kg"
          autoComplete="off"
        />
        <label htmlFor={isAdmin || isDoctor ? "patient-customer" : "customer-display"}>Customer</label>
        {isAdmin || isDoctor ? (
          <select
            id="patient-customer"
            name="customer"
            value={form.customer}
            onChange={handleChange}
            required
          >
            <option value="">Select customer</option>
            {customers.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.full_name || c.username || c.id}
              </option>
            ))}
          </select>
        ) : (
        <input
          id="customer-display"
          name="customer_display"
          value={
            currentClient?.full_name ||
            currentClient?.username ||
            localStorage.getItem("username") ||
            currentClient?.email ||
            "Logged customer"
          }
          autoComplete="name"
          readOnly
        />
        )}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" onClick={goBack}>Back</button>
          <button type="submit">
            {editingId ? "Update Patient" : "Add Patient"}
          </button>
          {editingId ? <button type="button" onClick={cancelEdit}>Cancel</button> : null}
        </div>
        </>
        ) : null}
      </form>
      )}
      <p className={status ? (/could not|failed|required|not found|already|invalid|must|only images|no appointments|logged customer/i.test(status) ? "status-msg error" : "status-msg success") : "status-msg"}>{status}</p>
      {(step === 1 && (!isSplitView || !isFormRoute)) ? (
      <section className="crud-panel">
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
          <h2 style={{ margin: 0, fontSize: 20 }}>Patients 🐾</h2>
          <input
            type="search"
            placeholder="Search patients..."
            aria-label="Search patients"
            value={patientSearch}
            onChange={(e) => {
              const v = e.target.value;
              setPatientSearch(v);
              loadPatients(currentClient, v);
            }}
            style={{ width: "auto", flex: "1 1 180px", padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(0,0,0,.2)", background: "#fff", color: "#111" }}
          />
{isSplitView && !isFormRoute ? (
          <button
            type="button"
            onClick={() => router.push(formPath)}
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
            + Register Patient
          </button>
          ) : !isProcess ? (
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
            {showRegisterForm ? "Hide form" : "+ Register Patient"}
          </button>
          ) : null}
          <button
            type="button"
            onClick={exportPatientsCsv}
            disabled={patients.length === 0}
            style={{
              width: "auto",
              flexShrink: 0,
              padding: "8px 14px",
              borderRadius: 999,
              background: "#fff",
              border: "1px solid rgba(0,0,0,.2)",
              backgroundColor: "#fff",
              color: "#111",
              fontWeight: 700,
              cursor: patients.length === 0 ? "not-allowed" : "pointer",
              opacity: patients.length === 0 ? 0.55 : 1,
            }}
          >
            Export CSV
          </button>
        </div>
        {patients.length === 0 ? (
          <p style={{ margin: 0, color: "#555" }}>
            {patientSearch ? `No patients match "${patientSearch}".` : isSplitView ? "No patients yet — tap + Register Patient to add one 🐾" : "No patients yet — add one with the form above 🐾"}
          </p>
        ) : null}
      <div className="crud-list patient-list">
        {patients.map((p) => {
          const customerId = String(p.customer?.id ?? p.customer_id ?? p.customer ?? "");
          const owner =
            customers.find((c: any) => String(c.id ?? c.customer_id ?? "") === customerId) ||
            (customerId && currentClient && String(currentClient.id ?? currentClient.customer_id ?? "") === customerId ? currentClient : null);
          const ownerName = p.customer_name || owner?.full_name || owner?.username || "";
          const subtitle = [p.species, p.breed].filter(Boolean).join(" · ") || "Details not set";
          const weight = p.weight_kg != null && String(p.weight_kg).trim() !== "" && Number(p.weight_kg) !== 0 ? String(p.weight_kg) : "";
          return (
          <div key={p.id} className="crud-record-card patient-card">
            <div className="patient-card__media">
              <img
                className="patient-photo"
                src={getPhotoForPatient(p) || svgPlaceholder}
                alt={p.name || "patient"}
              />
              {p.patient_id ? <span className="patient-card__id">{p.patient_id}</span> : null}
            </div>
            <div className="patient-card__body">
              <strong className="patient-card__name">{p.name || "Unnamed patient"}</strong>
              <div className="patient-card__subtitle">{subtitle}</div>
              {ownerName ? <div className="patient-card__owner">Owner: {ownerName}</div> : null}
              {p.gender || weight || p.color ? (
                <div className="patient-card__meta">
                  {p.gender ? <span>{p.gender}</span> : null}
                  {weight ? <span>{weight} kg</span> : null}
                  {p.color ? <span>{p.color}</span> : null}
                </div>
              ) : null}
              <div className="patient-card__actions">
                <button type="button" className="action-btn" onClick={() => startEdit(p)}>Edit</button>
                <button type="button" className="patient-card__delete" onClick={() => handleDelete(p.id)}>Delete</button>
              </div>
            </div>
          </div>
          );
        })}
      </div>
      </section>
      ) : null}
      </div>
      </main>
      </div>
    </div>
  );
}
