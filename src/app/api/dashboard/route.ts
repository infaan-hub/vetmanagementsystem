import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { customerForUser } from "@/lib/resources";
import { detailError, handleError, iso, isoDate, json } from "@/lib/http";

// Daily series for the current calendar month: one bucket per day
// (labelled by day-of-month), oldest first.
function currentMonthWindow() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const labels = Array.from({ length: days }, (_, i) => String(i + 1));
  return { first, days, labels, year: now.getFullYear(), month: now.getMonth() };
}

type MonthWindow = ReturnType<typeof currentMonthWindow>;

function dayIndex(win: MonthWindow, date: Date): number {
  return date.getFullYear() === win.year && date.getMonth() === win.month
    ? date.getDate() - 1
    : -1;
}

function countSeries(win: MonthWindow, dates: Date[]): number[] {
  const values = Array.from({ length: win.days }, () => 0);
  for (const d of dates) {
    const i = dayIndex(win, d);
    if (i >= 0 && i < win.days) values[i] += 1;
  }
  return values;
}

export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    if (user.isStaff) {
      // One cheap aggregate query set instead of downloading whole tables:
      // counts for the KPIs plus the small, DB-sorted lists the doctor
      // dashboard shows (upcoming appointments, recent visits, follow-ups).
      const monthWin = currentMonthWindow();
      const windowStart = monthWin.first;
      const monthLabels = monthWin.labels;
      const dayStart = new Date();
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
      const [
        patientsCount,
        appointmentsCount,
        receipts,
        upcoming,
        recentVisits,
        followUps,
        todayVisits,
        patientDates,
        appointmentDates,
        clientsCount,
        visitsCount,
        treatmentsCount,
        allergiesCount,
        vitalsCount,
        medicalNotesCount,
        medicationsCount,
        documentsCount,
        clientDates,
        visitDates,
        treatmentDates,
        allergyDates,
        vitalDates,
        medicalNoteDates,
        medicationDates,
        documentDates,
        usersCount,
        userDates,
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
        prisma.visit.findMany({
          where: { visitDate: { gte: dayStart, lt: dayEnd } },
          orderBy: { visitDate: "asc" },
          take: 100,
          include: { patient: true },
        }),
        prisma.patient.findMany({
          where: { createdAt: { gte: windowStart } },
          select: { createdAt: true },
        }),
        prisma.appointment.findMany({
          where: { date: { gte: windowStart } },
          select: { date: true },
        }),
        prisma.customer.count(),
        prisma.visit.count(),
        prisma.treatmentPlan.count(),
        prisma.vitalSign.count({ where: { allergyDescription: { not: null } } }),
        prisma.vitalSign.count(),
        prisma.clientNote.count(),
        prisma.medication.count(),
        prisma.document.count(),
        // Clients/Treatments/Medications have no own date column: bucket by
        // the linked user account / visit date instead.
        prisma.customer.findMany({
          where: { user: { createdAt: { gte: windowStart } } },
          select: { user: { select: { createdAt: true } } },
        }),
        prisma.visit.findMany({
          where: { visitDate: { gte: windowStart } },
          select: { visitDate: true },
        }),
        prisma.treatmentPlan.findMany({
          where: { visit: { visitDate: { gte: windowStart } } },
          select: { visit: { select: { visitDate: true } } },
        }),
        prisma.vitalSign.findMany({
          where: { allergyDescription: { not: null }, recordedAt: { gte: windowStart } },
          select: { recordedAt: true },
        }),
        prisma.vitalSign.findMany({
          where: { recordedAt: { gte: windowStart } },
          select: { recordedAt: true },
        }),
        prisma.clientNote.findMany({
          where: { createdAt: { gte: windowStart } },
          select: { createdAt: true },
        }),
        prisma.medication.findMany({
          where: { visit: { visitDate: { gte: windowStart } } },
          select: { visit: { select: { visitDate: true } } },
        }),
        prisma.document.findMany({
          where: { issuedDate: { gte: windowStart } },
          select: { issuedDate: true },
        }),
        prisma.user.count(),
        prisma.user.findMany({
          where: { createdAt: { gte: windowStart } },
          select: { createdAt: true },
        }),
      ]);
      const total = receipts.reduce((s, r) => s + Number(r.amount), 0);

      const PRIORITY_RANK: Record<string, number> = { Emergency: 0, Urgent: 1, Normal: 2 };
      const todayQueue = [...todayVisits].sort((a, b) => {
        const ra = PRIORITY_RANK[a.priority] ?? 3;
        const rb = PRIORITY_RANK[b.priority] ?? 3;
        if (ra !== rb) return ra - rb;
        return (a.startedAt ?? a.visitDate).getTime() - (b.startedAt ?? b.visitDate).getTime();
      });

      const receiptsSeries = countSeries(
        monthWin,
        receipts.map((r) => new Date(r.date))
      );
      const revenueSeries = Array.from({ length: monthWin.days }, () => 0);
      for (const r of receipts) {
        const i = dayIndex(monthWin, new Date(r.date));
        if (i >= 0 && i < monthWin.days) revenueSeries[i] += Number(r.amount);
      }

      return json({
        dashboard_for: "doctor",
        patients_count: patientsCount,
        appointments_count: appointmentsCount,
        receipts_count: receipts.length,
        receipts_total: total || 0,
        series_labels: monthLabels,
        patients_series: countSeries(monthWin, patientDates.map((p) => p.createdAt)),
        appointments_series: countSeries(monthWin, appointmentDates.map((a) => a.date)),
        receipts_series: receiptsSeries,
        revenue_series: revenueSeries,
        customers_count: clientsCount,
        visits_count: visitsCount,
        treatments_count: treatmentsCount,
        allergies_count: allergiesCount,
        vitals_count: vitalsCount,
        medical_notes_count: medicalNotesCount,
        medications_count: medicationsCount,
        documents_count: documentsCount,
        customers_series: countSeries(monthWin, clientDates.map((c) => c.user.createdAt)),
        visits_series: countSeries(monthWin, visitDates.map((v) => v.visitDate)),
        treatments_series: countSeries(monthWin, treatmentDates.map((t) => t.visit.visitDate)),
        allergies_series: countSeries(monthWin, allergyDates.map((a) => a.recordedAt)),
        vitals_series: countSeries(monthWin, vitalDates.map((v) => v.recordedAt)),
        medical_notes_series: countSeries(monthWin, medicalNoteDates.map((n) => n.createdAt)),
        medications_series: countSeries(monthWin, medicationDates.map((m) => m.visit.visitDate)),
        documents_series: countSeries(monthWin, documentDates.map((d) => d.issuedDate)),
        users_count: usersCount,
        users_series: countSeries(monthWin, userDates.map((u) => u.createdAt)),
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
          visit_type: v.visitType,
          priority: v.priority,
        })),
        follow_ups: followUps.map((t) => ({
          id: t.id,
          visit: t.visitId,
          patient_name: t.visit?.patient?.name ?? "",
          diagnosis: t.diagnosis,
          follow_up_date: isoDate(t.followUpDate),
        })),
        today_queue: todayQueue.map((v) => ({
          id: v.id,
          patient: v.patientId,
          patient_name: v.patient?.name ?? "",
          visit_type: v.visitType,
          priority: v.priority,
          visit_date: iso(v.visitDate),
          started_at: iso(v.startedAt),
          ended_at: iso(v.endedAt),
          room: v.room ?? null,
          location: v.location ?? null,
          discharge_outcome: v.dischargeOutcome ?? null,
          status:
            v.dischargeOutcome === "Completed" || v.dischargeOutcome === "Discharged"
              ? "Discharged"
              : v.dischargeOutcome === "Admitted"
                ? "Admitted"
                : v.dischargeOutcome
                  ? v.dischargeOutcome
                  : v.endedAt
                    ? "Ready for discharge"
                    : "Checked-in",
        })),
      });
    }
    const customer = await customerForUser(user);
    if (!customer) return detailError(404, "Customer not found");
    const receipts = await prisma.receipt.findMany({ where: { customerId: customer.id } });
    const total = receipts.reduce((s, r) => s + Number(r.amount), 0);
    return json({
      dashboard_for: "customer",
      patients_count: await prisma.patient.count({ where: { customerId: customer.id } }),
      appointments_count: await prisma.appointment.count({ where: { customerId: customer.id } }),
      receipts_count: receipts.length,
      receipts_total: total || 0,
    });
  } catch (e) {
    return handleError(e);
  }
}
