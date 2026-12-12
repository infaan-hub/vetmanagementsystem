import type { NextRequest } from "next/server";
import type { Customer, User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notifyCustomerUser } from "@/lib/notify";
import { getUserFromRequest } from "@/lib/auth";
import {
  detailError,
  fail,
  handleError,
  iso,
  isoDate,
  json,
  money,
  num,
  parseBody,
  str,
  strOrNull,
  toDateOrNull,
  toDecimalOrNull,
  toIntOrNull,
  type ParsedBody,
} from "@/lib/http";

// ---------------------------------------------------------------------------
// Permission architecture (ported from the Django viewsets):
//  - doctorFull : doctor CRUD, customer read-only (own records)
//      visits, vitals, medical-notes,
//      medications, documents, treatments
//  - shared     : doctor/admin and customers may write; customers are scoped
//      to their own records, staff (doctor/admin) may act for any customer
//      patients, appointments
//  - receipts   : doctor CRUD (matches the doctor-only Receipts UI),
//      customer read-only (own receipts) — the Django class had this inverted
//      relative to the UI, which made doctor receipt entry impossible.
//  - customers    : any authenticated user, scoped to their own customer row(s)
// Roles: doctor = User.isStaff, customer = everyone else (as in Django).
// ---------------------------------------------------------------------------
type Mode = "doctorFull" | "shared" | "receipts" | "customers";

const DOCUMENT_TYPES = ["Rabies Certificate", "Spay/Neuter Certificate", "Vaccination", "Referral", "Other"];
const APPOINTMENT_STATUSES = ["Pending", "Scheduled", "Completed", "Cancelled", "No-show"];

async function customerForUser(user: User): Promise<Customer | null> {
  return prisma.customer.findFirst({ where: { userId: user.id } });
}

function requireCustomer(customer: Customer | null): Customer {
  if (!customer) fail(400, "Customer profile not found for current user");
  return customer as Customer;
}

async function requirePatient(id: unknown): Promise<{ id: number; customerId: number }> {
  const patientId = toIntOrNull(id);
  if (!patientId) fail(400, "Patient is required");
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) fail(404, "Patient not found");
  return patient as { id: number; customerId: number };
}

async function requireCustomerRow(id: unknown): Promise<Customer> {
  const customerId = toIntOrNull(id);
  if (!customerId) fail(400, "Customer is required");
  const row = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!row) fail(404, "Customer not found");
  return row;
}

async function requireVisit(id: unknown): Promise<{ id: number; patientId: number }> {
  const visitId = toIntOrNull(id);
  if (!visitId) fail(400, "Visit is required");
  const visit = await prisma.visit.findUnique({ where: { id: visitId } });
  if (!visit) fail(404, "Visit not found");
  return visit as { id: number; patientId: number };
}

function visitPatientOwner(row: any): number | null {
  return row?.visit?.patient?.customerId ?? row?.patient?.customerId ?? null;
}

// ---------------------------------------------------------------------------
// Serializers (output shapes preserved from the DRF serializers, including
// the frontend-facing aliases those serializers added).
// ---------------------------------------------------------------------------
export const serializers: Record<string, (row: any) => any> = {
  customers: (r) => ({
    id: r.id,
    full_name: r.fullName,
    phone: r.phone,
    user: r.userId,
    username: r.user?.username ?? "",
    email: r.user?.email ?? "",
  }),

  patients: (r) => ({
    id: r.id,
    name: r.name,
    species: r.species,
    breed: r.breed ?? null,
    gender: r.gender,
    color: r.color ?? null,
    date_of_birth: isoDate(r.dateOfBirth),
    weight_kg: money(r.weightKg),
    photo: r.photoData ?? null,
    photo_data: r.photoData ?? null,
    customer: r.customerId,
    patient_id: r.patientId,
  }),

  appointments: (r) => ({
    id: r.id,
    patient: r.patientId,
    patient_name: r.patient?.name ?? "",
    customer: r.customerId,
    customer_name: r.customer?.fullName ?? "",
    customer_phone: r.customer?.phone ?? null,
    date: iso(r.date),
    appointment_date: iso(r.date),
    reason: r.reason ?? null,
    status: r.status ?? "Scheduled",
    queue_position: r.queuePosition ?? null,
    created_at: iso(r.createdAt),
  }),

  receipts: (r) => ({
    id: r.id,
    customer: r.customerId,
    customer_name: r.customer?.fullName ?? "",
    amount: money(r.amount),
    status: r.status,
    date: isoDate(r.date),
    issued_date: isoDate(r.date),
    created_at: iso(r.createdAt),
  }),

  visits: (r) => ({
    id: r.id,
    visit_ref: r.visitRef ?? null,
    patient: r.patientId,
    patient_name: r.patient?.name ?? "",
    appointment: r.appointmentId ?? null,
    next_appointment: r.nextAppointmentId ?? null,
    next_appointment_date: iso(r.nextAppointment?.date) ?? null,
    updated_by: r.updatedById ?? null,
    visit_type: r.visitType,
    priority: r.priority,
    visit_source: r.visitSource ?? null,
    room: r.room ?? null,
    visit_date: iso(r.visitDate),
    started_at: iso(r.startedAt),
    ended_at: iso(r.endedAt),
    location: r.location ?? null,
    discharge_outcome: r.dischargeOutcome ?? null,
    discharge_instructions: r.dischargeInstructions ?? null,
    created_at: iso(r.createdAt),
    updated_at: iso(r.updatedAt),
  }),

  vitals: (r) => {
    const respiration = r.respiration ?? null;
    const weightKg =
      r.weightKg !== null && r.weightKg !== undefined
        ? num(r.weightKg)
        : r.weightLbs !== null && r.weightLbs !== undefined
          ? Math.round((Number(r.weightLbs) / 2.20462) * 100) / 100
          : null;
    return {
      id: r.id,
      visit: r.visitId ?? null,
      patient: r.visit?.patientId ?? r.patientId ?? null,
      patient_name: r.visit?.patient?.name ?? r.patient?.name ?? "",
      temperature: num(r.temperature),
      heart_rate: r.heartRate ?? null,
      respiration,
      respiratory_rate: respiration,
      weight_lbs: money(r.weightLbs),
      weight_oz: money(r.weightOz),
      weight_kg: weightKg,
      recorded_at: iso(r.recordedAt),
      notes: r.notes ?? "",
      allergy_description: r.allergyDescription ?? null,
      allergy_severity: r.allergySeverity ?? null,
      allergy: r.allergyDescription ?? null,
    };
  },

  "medical-notes": (r) => ({
    id: r.id,
    visit: r.visitId,
    patient: r.visit?.patientId ?? null,
    patient_name: r.visit?.patient?.name ?? "",
    note: r.note,
    body: r.note,
    created_at: iso(r.createdAt),
  }),

  medications: (r) => ({
    id: r.id,
    visit: r.visitId,
    patient: r.visit?.patientId ?? null,
    patient_name: r.visit?.patient?.name ?? "",
    name: r.name,
    dosage: r.dosage,
    frequency: r.frequency,
    duration: r.duration ?? null,
    notes: r.notes ?? null,
    instructions: r.notes ?? null,
  }),

  documents: (r) => ({
    id: r.id,
    patient: r.patientId,
    patient_name: r.patient?.name ?? "",
    file: r.fileData ? `data:${r.mimeType || "application/octet-stream"};base64,${r.fileData}` : r.file ? `/media/${r.file}` : null,
    file_name: r.fileName ?? null,
    document_type: r.documentType,
    title: r.documentType,
    description: r.description ?? "",
    issued_date: isoDate(r.issuedDate),
    expiry_date: isoDate(r.expiryDate),
    is_expired: r.expiryDate ? new Date(r.expiryDate) < new Date(new Date().toDateString()) : false,
    days_until_expiry: r.expiryDate
      ? Math.ceil((new Date(r.expiryDate).getTime() - new Date(new Date().toDateString()).getTime()) / 86400000)
      : null,
    created_at: isoDate(r.issuedDate),
  }),

  treatments: (r) => ({
    id: r.id,
    visit: r.visitId,
    patient: r.visit?.patientId ?? null,
    patient_name: r.visit?.patient?.name ?? "",
    name: r.diagnosis,
    description: r.treatmentDescription,
    diagnosis: r.diagnosis,
    treatment_description: r.treatmentDescription,
    date: isoDate(r.followUpDate) ?? "",
    follow_up_date: isoDate(r.followUpDate),
    veterinarian: "",
    created_at: isoDate(r.followUpDate) ?? "",
  }),
};

// ---------------------------------------------------------------------------
// Per-resource configuration: mode, prisma delegate, include, scoping,
// ownership check, create/update mapping.
// ---------------------------------------------------------------------------
interface ResourceConfig {
  mode: Mode;
  delegate: any;
  include?: any;
  orderBy?: any;
  scopeWhere: (user: User, customer: Customer | null) => any;
  owns: (row: any, user: User, customer: Customer | null) => boolean;
  createData: (user: User, customer: Customer | null, body: ParsedBody) => Promise<any>;
  updateData: (existing: any, user: User, customer: Customer | null, body: ParsedBody) => Promise<any>;
  afterWrite?: (row: any, user: User, body: ParsedBody, existing: any) => Promise<void>;
  filterWhere?: (user: User, customer: Customer | null, searchParams: URLSearchParams) => any;
}

function visitInclude() {
  return { patient: true, nextAppointment: true };
}

const contains = (q: string) => ({ contains: q, mode: "insensitive" as const });

// `?search=` builders per resource (case-insensitive substring match).
const SEARCH_BUILDERS: Record<string, (q: string) => any> = {
  customers: (q) => ({ fullName: contains(q) }),
  patients: (q) => ({ OR: [{ name: contains(q) }, { species: contains(q) }, { breed: contains(q) }, { patientId: contains(q) }] }),
  appointments: (q) => ({ OR: [{ patient: { name: contains(q) } }, { reason: contains(q) }] }),
  receipts: (q) => ({ OR: [{ status: contains(q) }, { customer: { fullName: contains(q) } }] }),
  visits: (q) => ({ OR: [{ patient: { name: contains(q) } }, { visitType: contains(q) }, { visitRef: contains(q) }, { room: contains(q) }, { location: contains(q) }] }),
  vitals: (q) => ({ notes: contains(q) }),
  "medical-notes": (q) => ({ note: contains(q) }),
  medications: (q) => ({ OR: [{ name: contains(q) }, { notes: contains(q) }] }),
  documents: (q) => ({ OR: [{ documentType: contains(q) }, { fileName: contains(q) }, { description: contains(q) }] }),
  treatments: (q) => ({ OR: [{ diagnosis: contains(q) }, { treatmentDescription: contains(q) }] }),
};
// For resources hanging off a Visit (notes/medications/treatments), the
// patient is reached through the visit relation.
function visitChildInclude() {
  return { visit: { include: { patient: true } } };
}
function patientInclude() {
  return { patient: true };
}

const resources: Record<string, ResourceConfig> = {
  customers: {
    mode: "customers",
    delegate: prisma.customer,
    include: { user: true },
    scopeWhere: (user) => (user.isStaff ? {} : { userId: user.id }),
    owns: (row, user) => user.isStaff || row.userId === user.id,
    createData: async (user, _c, body) => {
      const f = body.fields;
      const fullName = str(f.full_name);
      if (!fullName) fail(400, "Full name is required");
      const userId = user.isStaff ? toIntOrNull(f.user) ?? user.id : user.id;
      return { userId, fullName, phone: str(f.phone) ?? "" };
    },
    updateData: async (row, user, _c, body) => {
      const f = body.fields;
      const data: any = {};
      if (body.has("full_name")) data.fullName = str(f.full_name);
      if (body.has("phone")) data.phone = str(f.phone) ?? "";
      if (user.isStaff && body.has("user")) data.userId = toIntOrNull(f.user) ?? row.userId;
      data.userId = user.isStaff ? data.userId ?? row.userId : row.userId;
      return data;
    },
  },

  patients: {
    mode: "shared",
    delegate: prisma.patient,
    scopeWhere: (_u, customer) => (customer ? { customerId: customer.id } : { id: -1 }),
    owns: (_row, _u, customer) => !!customer && _row.customerId === customer.id,
    createData: async (user, customer, body) => {
      const f = body.fields;
      let customerId: number;
      if (user.isStaff) {
        customerId = (await requireCustomerRow(f.customer)).id;
      } else {
        // Customers without a customer profile yet (e.g. legacy accounts):
        // provision one on first patient creation instead of failing.
        const own =
          customer ??
          (await prisma.customer.create({
            data: { userId: user.id, fullName: user.fullName || user.username, phone: user.phone || "" },
          }));
        customerId = own.id;
      }
      const data = await patientFields(body, customerId, true);
      return data;
    },
    updateData: async (row, user, customer, body) => {
      const f = body.fields;
      const customerId = user.isStaff
        ? body.has("customer")
          ? (await requireCustomerRow(f.customer)).id
          : row.customerId
        : requireCustomer(customer).id;
      return patientFields(body, customerId, false);
    },
  },

  appointments: {
    mode: "shared",
    delegate: prisma.appointment,
    include: { patient: true, customer: true },
    scopeWhere: (_u, customer) => (customer ? { customerId: customer.id } : { id: -1 }),
    owns: (row, _u, customer) => !!customer && row.customerId === customer.id,
    filterWhere: (_u, _c, sp) => {
      const p = toIntOrNull(sp.get("patient"));
      return p ? { patientId: p } : {};
    },
    afterWrite: async (row, user, _body, existing) => {
      const pet = row.patient?.name || "your pet";
      const when = row.date ? new Date(row.date).toLocaleString() : "";
      const queueText = row.queuePosition ? ` You are #${row.queuePosition} in the queue.` : "";
      if (!existing) {
        if (row.status === "Pending") {
          await notifyCustomerUser(row.customerId, "appointment_requested", "Appointment requested", `Your appointment for ${pet} on ${when} is waiting for the doctor to accept it.`, "/appointments");
        } else {
          await notifyCustomerUser(row.customerId, "appointment_booked", "Appointment confirmed", `Appointment for ${pet} on ${when}.${queueText}`, "/appointments");
        }
        return;
      }
      if (existing.status === row.status) return;
      if (row.status === "Scheduled") {
        await notifyCustomerUser(row.customerId, "appointment_accepted", "Appointment accepted by doctor", `The doctor accepted your appointment for ${pet}. Your meeting time is ${when}.${queueText}`, "/appointments");
      } else if (row.status === "Cancelled" && user.isStaff) {
        await notifyCustomerUser(row.customerId, "appointment_cancelled", "Appointment cancelled", `Your appointment for ${pet} on ${when} was cancelled by the clinic.`, "/appointments");
      }
    },
    createData: async (user, customer, body) => {
      const f = body.fields;
      const patient = await requirePatient(f.patient);
      const own = user.isStaff ? null : requireCustomer(customer);
      if (!user.isStaff && own && patient.customerId !== own.id) fail(400, "Patient does not belong to the current customer");
      const date = toDateOrNull(f.date) || toDateOrNull(f.appointment_date);
      if (!date) fail(400, "Appointment date is required");
      const statusValue = str(f.status);
      if (statusValue && !APPOINTMENT_STATUSES.includes(statusValue)) fail(400, "Invalid appointment status");
      // Customers only *request* appointments: they always start Pending
      // until a doctor accepts them. Staff bookings are confirmed directly.
      const status = user.isStaff ? statusValue || "Scheduled" : "Pending";
      return { patientId: patient.id, customerId: user.isStaff ? patient.customerId : own!.id, date, reason: str(f.reason) ?? null, status };
    },
    updateData: async (row, user, customer, body) => {
      const f = body.fields;
      const own = user.isStaff ? null : requireCustomer(customer);
      const data: any = { customerId: own ? own.id : row.customerId };
      if (body.has("patient")) {
        const patient = await requirePatient(f.patient);
        if (!user.isStaff && own && patient.customerId !== own.id) fail(400, "Patient does not belong to the current customer");
        data.patientId = patient.id;
        if (user.isStaff) data.customerId = patient.customerId;
      }
      const date = toDateOrNull(f.date) || toDateOrNull(f.appointment_date);
      if (date) data.date = date;
      if (body.has("reason")) data.reason = str(f.reason);
      if (body.has("status")) {
        const statusValue = str(f.status);
        if (!statusValue || !APPOINTMENT_STATUSES.includes(statusValue)) fail(400, "Invalid appointment status");
        if (!user.isStaff && statusValue !== row.status) {
          // Customers may cancel their own pending/scheduled appointment,
          // but only the doctor can accept (Pending -> Scheduled) or
          // otherwise change its status.
          if (statusValue !== "Cancelled") fail(403, "Only the doctor can accept or change this appointment");
          if (!["Pending", "Scheduled"].includes(row.status)) fail(400, "Only a pending or scheduled appointment can be cancelled");
        }
        data.status = statusValue;
      }
      return data;
    },
  },

  receipts: {
    mode: "receipts",
    delegate: prisma.receipt,
    include: { customer: true },
    scopeWhere: (_u, customer) => (customer ? { customerId: customer.id } : { id: -1 }),
    owns: (row, _u, customer) => !!customer && row.customerId === customer.id,
    filterWhere: (_u, _c, sp) => {
      const c = toIntOrNull(sp.get("customer"));
      return c ? { customerId: c } : {};
    },
    createData: async (_u, _c, body) => {
      const f = body.fields;
      const clientRow = await requireCustomerRow(f.customer);
      const amount = toDecimalOrNull(f.amount);
      if (amount === null) fail(400, "Amount is required");
      const date = toDateOrNull(f.date) || toDateOrNull(f.issued_date);
      if (!date) fail(400, "Date is required");
      return { customerId: clientRow.id, amount, date, status: str(f.status) || "Pending" };
    },
    updateData: async (row, _u, _c, body) => {
      const f = body.fields;
      const data: any = {};
      if (body.has("customer")) data.customerId = (await requireCustomerRow(f.customer)).id;
      if (body.has("amount")) {
        const amount = toDecimalOrNull(f.amount);
        if (amount === null) fail(400, "Amount is required");
        data.amount = amount;
      }
      const date = toDateOrNull(f.date) || toDateOrNull(f.issued_date);
      if (date) data.date = date;
      if (body.has("status")) data.status = str(f.status) || row.status;
      return data;
    },
  },

  visits: {
    mode: "doctorFull",
    delegate: prisma.visit,
    include: visitInclude(),
    scopeWhere: (_u, customer) => (customer ? { patient: { customerId: customer.id } } : { id: -1 }),
    owns: (row, _u, customer) => !!customer && row.patient?.customerId === customer.id,
    filterWhere: (_u, _c, sp) => {
      const p = toIntOrNull(sp.get("patient"));
      return p ? { patientId: p } : {};
    },
    afterWrite: async (row, _u, _b, existing) => {
      const outcome = row.dischargeOutcome;
      if (!outcome || existing?.dischargeOutcome === outcome) return;
      if (!["Completed", "Admitted", "Discharged"].includes(outcome)) return;
      if (row.appointmentId && (outcome === "Completed" || outcome === "Discharged")) {
        await prisma.appointment
          .update({ where: { id: row.appointmentId }, data: { status: "Completed" } })
          .catch(() => {});
      }
      await notifyCustomerUser(
        row.patient?.customerId ?? 0,
        "visit_update",
        outcome === "Admitted" ? "Visit admitted" : "Visit completed",
        `${row.patient?.name || "Your pet"}: ${outcome}${row.dischargeInstructions ? ` — ${row.dischargeInstructions}` : ""}`,
        "/overview"
      );
    },
    createData: async (user, _c, body) => visitFields(body, user.id),
    updateData: async (row, user, _c, body) => visitFields(body, user.id, row.id),
  },

  vitals: {
    mode: "doctorFull",
    delegate: prisma.vitalSign,
    include: { visit: { include: { patient: true } }, patient: true },
    scopeWhere: (_u, customer) =>
      customer ? { OR: [{ visit: { patient: { customerId: customer.id } } }, { patient: { customerId: customer.id } }] } : { id: -1 },
    owns: (row, _u, customer) =>
      !!customer && (row.visit?.patient?.customerId === customer.id || row.patient?.customerId === customer.id),
    filterWhere: (_u, _c, sp) => {
      const p = toIntOrNull(sp.get("patient"));
      return p ? { OR: [{ patientId: p }, { visit: { patientId: p } }] } : {};
    },
    createData: async (_u, _c, body) => vitalFields(body),
    updateData: async (_row, _u, _c, body) => vitalFields(body, true),
  },

  "medical-notes": {
    mode: "doctorFull",
    delegate: prisma.clientNote,
    include: visitChildInclude(),
    scopeWhere: (_u, customer) => (customer ? { visit: { patient: { customerId: customer.id } } } : { id: -1 }),
    owns: (row, _u, customer) => !!customer && visitPatientOwner(row) === customer.id,
    filterWhere: (_u, _c, sp) => {
      const p = toIntOrNull(sp.get("patient"));
      return p ? { visit: { patientId: p } } : {};
    },
    createData: async (_u, _c, body) => {
      const f = body.fields;
      const visit = await requireVisit(f.visit);
      const note = str(f.note) ?? str(f.body);
      if (!note) fail(400, "Note is required");
      return { visitId: visit.id, note };
    },
    updateData: async (_row, _u, _c, body) => {
      const f = body.fields;
      const data: any = {};
      if (body.has("visit")) data.visitId = (await requireVisit(f.visit)).id;
      const note = str(f.note) ?? str(f.body);
      if (note !== undefined) data.note = note;
      return data;
    },
  },

  medications: {
    mode: "doctorFull",
    delegate: prisma.medication,
    include: visitChildInclude(),
    scopeWhere: (_u, customer) => (customer ? { visit: { patient: { customerId: customer.id } } } : { id: -1 }),
    owns: (row, _u, customer) => !!customer && visitPatientOwner(row) === customer.id,
    filterWhere: (_u, _c, sp) => {
      const p = toIntOrNull(sp.get("patient"));
      return p ? { visit: { patientId: p } } : {};
    },
    createData: async (_u, _c, body) => {
      const f = body.fields;
      const visit = await requireVisit(f.visit);
      if (!str(f.name)) fail(400, "Name is required");
      return {
        visitId: visit.id,
        name: str(f.name),
        dosage: str(f.dosage) ?? "",
        frequency: str(f.frequency) ?? "",
        duration: strOrNull(f.duration),
        notes: str(f.notes) ?? str(f.instructions) ?? null,
      };
    },
    updateData: async (_row, _u, _c, body) => {
      const f = body.fields;
      const data: any = {};
      if (body.has("visit")) data.visitId = (await requireVisit(f.visit)).id;
      if (body.has("name")) data.name = str(f.name);
      if (body.has("dosage")) data.dosage = str(f.dosage) ?? "";
      if (body.has("frequency")) data.frequency = str(f.frequency) ?? "";
      if (body.has("duration")) data.duration = strOrNull(f.duration);
      const notes = str(f.notes) ?? str(f.instructions);
      if (notes !== undefined) data.notes = notes;
      return data;
    },
  },

  documents: {
    mode: "doctorFull",
    delegate: prisma.document,
    include: patientInclude(),
    scopeWhere: (_u, customer) => (customer ? { patient: { customerId: customer.id } } : { id: -1 }),
    owns: (row, _u, customer) => !!customer && row.patient?.customerId === customer.id,
    filterWhere: (_u, _c, sp) => {
      const p = toIntOrNull(sp.get("patient"));
      return p ? { patientId: p } : {};
    },
    createData: async (_u, _c, body) => documentFields(body, true),
    updateData: async (_row, _u, _c, body) => documentFields(body, false),
  },

  treatments: {
    mode: "doctorFull",
    delegate: prisma.treatmentPlan,
    include: visitChildInclude(),
    scopeWhere: (_u, customer) => (customer ? { visit: { patient: { customerId: customer.id } } } : { id: -1 }),
    owns: (row, _u, customer) => !!customer && visitPatientOwner(row) === customer.id,
    filterWhere: (_u, _c, sp) => {
      const p = toIntOrNull(sp.get("patient"));
      return p ? { visit: { patientId: p } } : {};
    },
    createData: async (_u, _c, body) => treatmentFields(body),
    updateData: async (row, _u, _c, body) => treatmentFields(body, row),
  },
};

async function patientFields(body: ParsedBody, customerId: number, isCreate: boolean): Promise<any> {
  const f = body.fields;
  const data: any = { customerId };
  if (isCreate || body.has("name")) {
    if (!str(f.name)) fail(400, "Name is required");
    data.name = str(f.name);
  }
  if (isCreate || body.has("species")) data.species = str(f.species) ?? "";
  if (body.has("breed")) data.breed = strOrNull(f.breed);
  if (isCreate || body.has("gender")) data.gender = str(f.gender) ?? "";
  if (body.has("color")) data.color = strOrNull(f.color);
  if (body.has("date_of_birth")) data.dateOfBirth = toDateOrNull(f.date_of_birth);
  if (body.has("weight_kg")) data.weightKg = toDecimalOrNull(f.weight_kg);

  const photoFile = body.files["photo"];
  const photoData = str(f.photo_data);
  if (photoData && photoData.startsWith("data:image/")) {
    data.photoData = photoData;
  } else if (photoFile) {
    const bytes = Buffer.from(await photoFile.arrayBuffer());
    const mime = photoFile.type || "image/jpeg";
    data.photoData = `data:${mime};base64,${bytes.toString("base64")}`;
    data.photo = photoFile.name;
  }
  if (isCreate) {
    let patientId = str(f.patient_id);
    if (!patientId) patientId = `P-${Math.floor(Math.random() * 900000 + 100000)}`;
    data.patientId = patientId;
  }
  return data;
}

const VISIT_TYPES = ["Consultation", "Vaccination", "Surgery", "Dental", "Check-up", "Emergency", "Follow-up"];
const VISIT_PRIORITIES = ["Normal", "Urgent", "Emergency"];
const VISIT_SOURCES = ["Walk-in", "Appointment", "Emergency", "Referral", "Telehealth"];
const DISCHARGE_OUTCOMES = ["Completed", "Admitted", "Referred", "Deceased"];

async function visitFields(body: ParsedBody, userId?: number, existingId?: number): Promise<any> {
  const f = body.fields;
  const isUpdate = existingId !== undefined;
  const data: any = {};
  const existing = isUpdate ? await prisma.visit.findUnique({ where: { id: existingId } }) : null;
  if (userId) data.updatedById = userId;
  if (!isUpdate || body.has("patient")) data.patientId = (await requirePatient(f.patient)).id;

  if (!isUpdate) {
    let visitRef = str(f.visit_ref) || "";
    if (visitRef) {
      if (await prisma.visit.findUnique({ where: { visitRef } })) fail(400, "Visit reference already exists");
    } else {
      const year = new Date().getFullYear();
      for (let tries = 0; tries < 5 && !visitRef; tries++) {
        const candidate = `V-${year}-${Math.floor(Math.random() * 900000 + 100000)}`;
        if (!(await prisma.visit.findUnique({ where: { visitRef: candidate } }))) visitRef = candidate;
      }
      if (!visitRef) fail(400, "Could not generate visit reference");
    }
    data.visitRef = visitRef;
  } else if (body.has("visit_ref")) {
    const ref = str(f.visit_ref);
    if (ref) {
      const clash = await prisma.visit.findUnique({ where: { visitRef: ref } });
      if (clash && clash.id !== existingId) fail(400, "Visit reference already exists");
      data.visitRef = ref;
    }
  }

  const visitDate = toDateOrNull(f.visit_date);
  if (visitDate) data.visitDate = visitDate;
  else if (!isUpdate) fail(400, "Visit date is required");

  if (body.has("visit_type")) {
    const v = str(f.visit_type);
    if (v && !VISIT_TYPES.includes(v)) fail(400, "Invalid visit type");
    if (v) data.visitType = v;
  }
  if (body.has("priority")) {
    const v = str(f.priority);
    if (v && !VISIT_PRIORITIES.includes(v)) fail(400, "Invalid priority");
    if (v) data.priority = v;
  }
  if (body.has("started_at")) data.startedAt = toDateOrNull(f.started_at);
  if (body.has("ended_at")) data.endedAt = toDateOrNull(f.ended_at);
  if (body.has("visit_source")) {
    const v = str(f.visit_source);
    if (v && !VISIT_SOURCES.includes(v)) fail(400, "Invalid visit source");
    data.visitSource = strOrNull(f.visit_source);
  }
  if (body.has("room")) data.room = strOrNull(f.room);
  if (body.has("location")) data.location = strOrNull(f.location);
  else if (body.has("location_status")) data.location = strOrNull(f.location_status);
  if (body.has("discharge_outcome")) {
    const v = str(f.discharge_outcome);
    if (v && !DISCHARGE_OUTCOMES.includes(v)) fail(400, "Invalid discharge outcome");
    data.dischargeOutcome = strOrNull(f.discharge_outcome);
  }
  if (body.has("discharge_instructions")) data.dischargeInstructions = strOrNull(f.discharge_instructions);

  // Linked appointment: required (and must belong to the patient) only when
  // the visit source is Appointment; cleared for every other source.
  const effectivePatientId: number | undefined = data.patientId ?? existing?.patientId;
  const effectiveSource = body.has("visit_source") ? strOrNull(f.visit_source) : existing?.visitSource ?? null;
  if (effectiveSource === "Appointment") {
    const aid = body.has("appointment") ? toIntOrNull(f.appointment) : existing?.appointmentId ?? null;
    if (!aid) fail(400, "Linked appointment is required when visit source is Appointment");
    const appt = await prisma.appointment.findUnique({ where: { id: aid } });
    if (!appt) fail(400, "Appointment not found");
    if (effectivePatientId && appt.patientId !== effectivePatientId) {
      fail(400, "Linked appointment must belong to selected patient");
    }
    data.appointmentId = aid;
  } else if (!isUpdate || body.has("visit_source") || body.has("appointment")) {
    data.appointmentId = null;
  }

  // Discharge instructions / next appointment only apply to Admitted/Completed.
  const effectiveOutcome = body.has("discharge_outcome")
    ? strOrNull(f.discharge_outcome)
    : existing?.dischargeOutcome ?? null;
  if (effectiveOutcome === "Admitted" || effectiveOutcome === "Completed") {
    if (body.has("next_appointment")) {
      const aid = toIntOrNull(f.next_appointment);
      if (aid !== null) {
        const appt = await prisma.appointment.findUnique({ where: { id: aid } });
        if (!appt) fail(400, "Next appointment not found");
        if (effectivePatientId && appt.patientId !== effectivePatientId) {
          fail(400, "Next appointment must belong to selected patient");
        }
        if (data.appointmentId && aid === data.appointmentId) {
          fail(400, "Next appointment cannot be the same as the linked appointment");
        }
        data.nextAppointmentId = aid;
      } else {
        data.nextAppointmentId = null;
      }
    }
    // Optional next-appointment date: the generic handlers create/reschedule
    // the follow-up Appointment after the visit write (see syncNextAppointment).
    const nextAtRaw = f.next_appointment_at ?? f.next_appointment_date ?? f.nextAppointmentAt;
    if (body.has("next_appointment_at") || body.has("next_appointment_date") || body.has("nextAppointmentAt")) {
      const d = toDateOrNull(nextAtRaw);
      if (!d && str(nextAtRaw)) fail(400, "Invalid next appointment date");
      if (d) data.__nextAppointmentAt = d;
    }
  } else if (isUpdate || body.has("discharge_instructions") || body.has("next_appointment") || body.has("next_appointment_at")) {
    data.dischargeInstructions = null;
    data.nextAppointmentId = null;
  }

  const effectiveStarted = body.has("started_at") ? data.startedAt : existing?.startedAt ?? null;
  const effectiveEnded = body.has("ended_at") ? data.endedAt : existing?.endedAt ?? null;
  if (effectiveStarted && effectiveEnded && effectiveEnded < effectiveStarted) {
    fail(400, "Ended at must be after started at");
  }
  return data;
}

async function vitalFields(body: ParsedBody, isUpdate = false): Promise<any> {
  const f = body.fields;
  const data: any = {};
  let visitId = toIntOrNull(f.visit);
  let patientId = toIntOrNull(f.patient);
  if (visitId) {
    const visit = await requireVisit(visitId);
    patientId = visit.patientId;
  } else if (patientId && !isUpdate) {
    await requirePatient(patientId);
    // Attach to the patient's most recent visit when one exists (the Django
    // serializer silently saved patient-only vitals with a null visit).
    const latest = await prisma.visit.findFirst({
      where: { patientId },
      orderBy: { visitDate: "desc" },
    });
    if (latest) visitId = latest.id;
  }
  if (!isUpdate || body.has("visit") || body.has("patient")) {
    data.visitId = visitId;
    data.patientId = patientId;
  }
  if (body.has("temperature")) data.temperature = toDecimalOrNull(f.temperature);
  if (body.has("heart_rate")) data.heartRate = toIntOrNull(f.heart_rate);
  const respiration = f.respiration ?? f.respiratory_rate;
  if (respiration !== undefined) data.respiration = toIntOrNull(respiration);
  if (body.has("weight_lbs")) data.weightLbs = toDecimalOrNull(f.weight_lbs);
  if (body.has("weight_oz")) data.weightOz = toDecimalOrNull(f.weight_oz);
  if (body.has("weight_kg")) data.weightKg = toDecimalOrNull(f.weight_kg);
  if (body.has("notes")) data.notes = str(f.notes) ?? null;
  const allergyDesc = f.allergy_description ?? f.allergy;
  if (allergyDesc !== undefined) data.allergyDescription = strOrNull(allergyDesc);
  const allergySev = f.allergy_severity ?? f.severity_level;
  if (allergySev !== undefined) data.allergySeverity = strOrNull(allergySev);
  const recordedAt = toDateOrNull(f.recorded_at);
  if (recordedAt) data.recordedAt = recordedAt;
  return data;
}

async function documentFields(body: ParsedBody, isCreate: boolean): Promise<any> {
  const f = body.fields;
  const data: any = {};
  if (isCreate || body.has("patient")) data.patientId = (await requirePatient(f.patient)).id;

  const title = (str(f.title) ?? "").trim();
  const typeInput = str(f.document_type) || title;
  if (body.has("title") || body.has("document_type") || isCreate) {
    data.documentType = DOCUMENT_TYPES.includes(typeInput) ? typeInput : "Other";
  }
  if (body.has("description")) data.description = str(f.description) ?? null;
  const issued = toDateOrNull(f.issued_date);
  if (issued) data.issuedDate = issued;
  else if (isCreate) data.issuedDate = new Date();
  const expiryRaw = f.expiry_date ?? f.expiryDate;
  if (body.has("expiry_date") || body.has("expiryDate")) {
    const expiry = toDateOrNull(expiryRaw);
    if (!expiry && str(expiryRaw)) fail(400, "Invalid expiry date");
    data.expiryDate = expiry;
  }

  const file = body.files["file"];
  if (file) {
    const bytes = Buffer.from(await file.arrayBuffer());
    data.fileData = bytes.toString("base64");
    data.fileName = file.name;
    data.mimeType = file.type || guessMime(file.name);
    data.file = `documents/${file.name}`;
  } else if (isCreate) {
    fail(400, "File is required for new document");
  }
  return data;
}

function guessMime(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
  };
  return (ext && map[ext]) || "application/octet-stream";
}

async function treatmentFields(body: ParsedBody, existing?: any): Promise<any> {
  const f = body.fields;
  const data: any = {};
  let visitId = toIntOrNull(f.visit) ?? existing?.visitId ?? null;
  const patientId = toIntOrNull(f.patient);
  if (!visitId && patientId) {
    const latest = await prisma.visit.findFirst({
      where: { patientId },
      orderBy: { visitDate: "desc" },
    });
    if (latest) visitId = latest.id;
  }
  if (!visitId) fail(400, "Visit is required. Select a patient with at least one visit.");
  await requireVisit(visitId);
  data.visitId = visitId;

  const name = str(f.name) ?? "";
  const diagnosis = str(f.diagnosis) || name || existing?.diagnosis || "";
  if (!diagnosis) fail(400, "Treatment name is required.");
  data.diagnosis = diagnosis;
  data.treatmentDescription =
    str(f.treatment_description) || str(f.description) || existing?.treatmentDescription || diagnosis;
  const followUp = toDateOrNull(f.follow_up_date) || toDateOrNull(f.date);
  if (followUp) data.followUpDate = followUp;
  else if (body.has("date") && f.date === null) data.followUpDate = null;
  return data;
}

// ---------------------------------------------------------------------------
// Generic resource handlers
// ---------------------------------------------------------------------------
function writeAllowed(mode: Mode, user: User): boolean {
  // Superusers (admins) may write through every resource mode.
  if (user.isSuperuser) return true;
  switch (mode) {
    case "doctorFull":
    case "receipts":
      return user.isStaff;
    case "shared":
      return true;
    case "customers":
      return true;
  }
}

async function fetchScoped(
  cfg: ResourceConfig,
  id: number,
  user: User,
  customer: Customer | null
): Promise<any | null> {
  if (!Number.isInteger(id)) return null;
  const row = await cfg.delegate.findUnique({ where: { id }, include: cfg.include });
  if (!row) return null;
  if (user.isStaff && cfg.mode !== "customers") return row;
  if (cfg.mode === "customers" && user.isStaff) return row;
  return cfg.owns(row, user, customer) ? row : null;
}

// Create (or reschedule) the follow-up appointment selected as a datetime
// on the visit allocation step, and link it as the visit's next appointment.
async function syncNextAppointment(row: any, when: Date) {
  const patient = await prisma.patient.findUnique({ where: { id: row.patientId } });
  if (!patient) return row;
  if (row.nextAppointmentId) {
    await prisma.appointment.update({ where: { id: row.nextAppointmentId }, data: { date: when } });
  } else {
    const appt = await prisma.appointment.create({
      data: { patientId: row.patientId, customerId: patient.customerId, date: when, reason: "Follow-up appointment" },
    });
    await prisma.visit.update({ where: { id: row.id }, data: { nextAppointmentId: appt.id } });
  }
  await notifyCustomerUser(
    patient.customerId,
    "follow_up_scheduled",
    "Follow-up scheduled",
    `Follow-up appointment on ${when.toLocaleString()}`,
    "/appointments"
  );
  return prisma.visit.findUnique({ where: { id: row.id }, include: visitInclude() });
}

// Queue position for appointments: within the same status (Pending requests
// or Scheduled/accepted meetings) and calendar day, ordered by meeting
// date/time then id. Exposed as queue_position so customers can see their
// place in the doctor's queue and doctors can run the day list in order.
async function appointmentQueuePositions(rows: any[]): Promise<void> {
  const keyOf = (d: any) => {
    const date = d instanceof Date ? d : new Date(d);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
  };
  const buckets = new Map<string, { status: string; day: string }>();
  for (const r of rows) {
    r.queuePosition = null;
    if (r?.status !== "Pending" && r?.status !== "Scheduled") continue;
    const day = keyOf(r.date);
    if (!day) continue;
    buckets.set(`${r.status}|${day}`, { status: r.status, day });
  }
  if (!buckets.size) return;
  const positions = new Map<number, number>();
  await Promise.all([...buckets.values()].map(async ({ status, day }) => {
    const start = new Date(`${day}T00:00:00.000Z`);
    const end = new Date(start.getTime() + 86400000);
    const ids = await prisma.appointment.findMany({
      where: { status, date: { gte: start, lt: end } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    ids.forEach((row, i) => positions.set(row.id, i + 1));
  }));
  for (const r of rows) {
    if (positions.has(r.id)) r.queuePosition = positions.get(r.id);
  }
}

export function resourceHandlers(name: string) {
  const cfg = resources[name];
  const serialize = serializers[name];

  async function withUser(req: NextRequest) {
    const user = await getUserFromRequest(req);
    if (!user) return { user: null, customer: null, error: detailError(401, "Authentication credentials were not provided.") };
    const customer = user.isStaff ? null : await customerForUser(user);
    return { user, customer, error: null };
  }

  async function GET(req: NextRequest) {
    try {
      const { user, customer, error } = await withUser(req);
      if (error) return error;
      const sp = req.nextUrl.searchParams;
      const where: any = user!.isStaff && cfg.mode !== "customers" ? {} : cfg.scopeWhere(user!, customer);
      const merged = { ...where, ...(cfg.filterWhere ? cfg.filterWhere(user!, customer, sp) : {}) };
      const andParts: any[] = [merged];
      const q = sp.get("search")?.trim();
      const searchBuilder = SEARCH_BUILDERS[name];
      if (q && searchBuilder) andParts.push(searchBuilder(q));
      const statusParam = sp.get("status")?.trim();
      const STATUS_FIELDS: Record<string, string> = { appointments: "status", receipts: "status", visits: "dischargeOutcome" };
      if (statusParam && STATUS_FIELDS[name]) {
        andParts.push({ [STATUS_FIELDS[name]]: { equals: statusParam, mode: "insensitive" } });
      }
      const priorityParam = sp.get("priority")?.trim();
      if (name === "visits" && priorityParam) {
        andParts.push({ priority: { equals: priorityParam, mode: "insensitive" } });
      }
      const typeParam = (sp.get("document_type") || sp.get("type"))?.trim();
      if (name === "documents" && typeParam) {
        andParts.push({ documentType: { equals: typeParam, mode: "insensitive" } });
      }
      const DATE_FIELDS: Record<string, string> = { appointments: "date", visits: "visitDate", receipts: "date", documents: "issuedDate" };
      const dateFrom = toDateOrNull(sp.get("date_from"));
      const dateTo = toDateOrNull(sp.get("date_to"));
      if (DATE_FIELDS[name] && (dateFrom || dateTo)) {
        andParts.push({
          [DATE_FIELDS[name]]: {
            ...(dateFrom ? { gte: dateFrom } : {}),
            ...(dateTo ? { lte: dateTo } : {}),
          },
        });
      }
      const finalWhere = andParts.length > 1 ? { AND: andParts } : merged;
      const limitRaw = toIntOrNull(sp.get("limit"));
      const take = limitRaw !== null ? Math.min(Math.max(limitRaw, 1), 200) : undefined;
      const offsetRaw = toIntOrNull(sp.get("offset"));
      const skip = offsetRaw !== null && offsetRaw > 0 ? offsetRaw : undefined;
      const rows = await cfg.delegate.findMany({
        where: finalWhere,
        include: cfg.include,
        orderBy: cfg.orderBy ?? { id: "asc" },
        ...(take !== undefined ? { take } : {}),
        ...(skip !== undefined ? { skip } : {}),
      });
      if (name === "appointments") await appointmentQueuePositions(rows);
      // Heavy binary fields are stripped from lists unless explicitly
      // requested (?include_photo=1 / ?include_file=1); detail routes keep them.
      const includePhoto = sp.get("include_photo") === "1";
      const includeFile = sp.get("include_file") === "1";
      const shaped = rows.map((r: any) => {
        if (name === "patients" && !includePhoto) return { ...r, photoData: null };
        if (name === "documents" && !includeFile) return { ...r, fileData: null };
        return r;
      });
      return json(shaped.map(serialize));
    } catch (e) {
      return handleError(e);
    }
  }

  async function POST(req: NextRequest) {
    try {
      const { user, customer, error } = await withUser(req);
      if (error) return error;
      if (!writeAllowed(cfg.mode, user!)) {
        return detailError(403, "You do not have permission to perform this action.");
      }
      const body = await parseBody(req);
      const data = await cfg.createData(user!, customer, body);
      const { __nextAppointmentAt, ...prismaData } = data;
      let row = await cfg.delegate.create({ data: prismaData, include: cfg.include });
      if (name === "visits" && __nextAppointmentAt) {
        row = (await syncNextAppointment(row, __nextAppointmentAt as Date)) ?? row;
      }
      if (name === "appointments") await appointmentQueuePositions([row]);
      if (cfg.afterWrite) {
        try {
          await cfg.afterWrite(row, user!, body, null);
        } catch (e) {
          console.error("[afterWrite] failed", e);
        }
      }
      return json(serialize(row), 201);
    } catch (e) {
      return handleError(e);
    }
  }

  async function GET_ONE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
    try {
      const { user, customer, error } = await withUser(req);
      if (error) return error;
      const { id } = await ctx.params;
      const row = await fetchScoped(cfg, Number(id), user!, customer);
      if (!row) return detailError(404, "Not found.");
      if (name === "appointments") await appointmentQueuePositions([row]);
      return json(serialize(row));
    } catch (e) {
      return handleError(e);
    }
  }

  async function update(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
    try {
      const { user, customer, error } = await withUser(req);
      if (error) return error;
      if (!writeAllowed(cfg.mode, user!)) {
        return detailError(403, "You do not have permission to perform this action.");
      }
      const { id } = await ctx.params;
      const existing = await fetchScoped(cfg, Number(id), user!, customer);
      if (!existing) return detailError(404, "Not found.");
      const body = await parseBody(req);
      const data = await cfg.updateData(existing, user!, customer, body);
      const { __nextAppointmentAt, ...prismaData } = data;
      let row = await cfg.delegate.update({ where: { id: existing.id }, data: prismaData, include: cfg.include });
      if (name === "visits" && __nextAppointmentAt) {
        row = (await syncNextAppointment(row, __nextAppointmentAt as Date)) ?? row;
      }
      if (name === "appointments") await appointmentQueuePositions([row]);
      if (cfg.afterWrite) {
        try {
          await cfg.afterWrite(row, user!, body, existing);
        } catch (e) {
          console.error("[afterWrite] failed", e);
        }
      }
      return json(serialize(row));
    } catch (e) {
      return handleError(e);
    }
  }

  async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
    try {
      const { user, customer, error } = await withUser(req);
      if (error) return error;
      if (!writeAllowed(cfg.mode, user!)) {
        return detailError(403, "You do not have permission to perform this action.");
      }
      const { id } = await ctx.params;
      const existing = await fetchScoped(cfg, Number(id), user!, customer);
      if (!existing) return detailError(404, "Not found.");
      await cfg.delegate.delete({ where: { id: existing.id } });
      return new Response(null, { status: 204 });
    } catch (e) {
      return handleError(e);
    }
  }

  return { GET, POST, GET_ONE, update, DELETE };
}

export { customerForUser, fetchScoped, resources };
