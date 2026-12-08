import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { clientForUser } from "@/lib/resources";
import { detailError, handleError, iso, isoDate, json } from "@/lib/http";

export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    if (user.isStaff) {
      // One cheap aggregate query set instead of downloading whole tables:
      // counts for the KPIs plus the small, DB-sorted lists the doctor
      // dashboard shows (upcoming appointments, recent visits, follow-ups).
      const [
        patientsCount,
        appointmentsCount,
        receipts,
        upcoming,
        recentVisits,
        followUps,
      ] = await Promise.all([
        prisma.patient.count(),
        prisma.appointment.count(),
        prisma.receipt.findMany(),
        prisma.appointment.findMany({
          where: { date: { gte: new Date() } },
          orderBy: { date: "asc" },
          take: 5,
          include: { patient: true },
        }),
        prisma.visit.findMany({
          orderBy: { visitDate: "desc" },
          take: 5,
          include: { patient: true },
        }),
        prisma.treatmentPlan.findMany({
          where: { followUpDate: { not: null } },
          orderBy: { followUpDate: "asc" },
          take: 5,
          include: { visit: { include: { patient: true } } },
        }),
      ]);
      const total = receipts.reduce((s, r) => s + Number(r.amount), 0);

      return json({
        dashboard_for: "doctor",
        patients_count: patientsCount,
        appointments_count: appointmentsCount,
        receipts_count: receipts.length,
        receipts_total: total || 0,
        upcoming_appointments: upcoming.map((a) => ({
          id: a.id,
          patient: a.patientId,
          patient_name: a.patient?.name ?? "",
          date: iso(a.date),
          reason: a.reason ?? null,
        })),
        recent_visits: recentVisits.map((v) => ({
          id: v.id,
          patient: v.patientId,
          patient_name: v.patient?.name ?? "",
          visit_date: iso(v.visitDate),
          visit_status: v.visitStatus,
        })),
        follow_ups: followUps.map((t) => ({
          id: t.id,
          visit: t.visitId,
          patient_name: t.visit?.patient?.name ?? "",
          diagnosis: t.diagnosis,
          follow_up_date: isoDate(t.followUpDate),
        })),
      });
    }
    const client = await clientForUser(user);
    if (!client) return detailError(404, "Client not found");
    const receipts = await prisma.receipt.findMany({ where: { clientId: client.id } });
    const total = receipts.reduce((s, r) => s + Number(r.amount), 0);
    return json({
      dashboard_for: "client",
      patients_count: await prisma.patient.count({ where: { clientId: client.id } }),
      appointments_count: await prisma.appointment.count({ where: { clientId: client.id } }),
      receipts_count: receipts.length,
      receipts_total: total || 0,
    });
  } catch (e) {
    return handleError(e);
  }
}
