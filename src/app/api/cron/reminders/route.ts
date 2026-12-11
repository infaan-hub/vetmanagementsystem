import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";
import { detailError, handleError, json } from "@/lib/http";

// GET /api/cron/reminders — daily Vercel Cron job: in-app reminders for
// appointments starting within 36 hours and documents expiring within 7
// days. Protected by CRON_SECRET when configured (Vercel sends it as a
// Bearer token automatically).
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
      return detailError(401, "Unauthorized");
    }

    const now = new Date();
    const soon = new Date(now.getTime() + 36 * 60 * 60 * 1000);
    const todayStart = new Date(now.toDateString());
    let appointmentReminders = 0;
    let expiryReminders = 0;

    const appointments = await prisma.appointment.findMany({
      where: { status: "Scheduled", date: { gte: now, lte: soon } },
      include: { customer: true, patient: true },
      take: 200,
    });
    for (const a of appointments) {
      const userId = a.customer?.userId;
      if (!userId) continue;
      const marker = `appointment #${a.id}`;
      const existing = await prisma.notification.findFirst({
        where: { userId, type: "appointment_reminder", message: { contains: marker } },
      });
      if (existing) continue;
      await notifyUser(
        userId,
        "appointment_reminder",
        "Appointment reminder",
        `Reminder: ${marker} for ${a.patient?.name || "your pet"} on ${a.date.toLocaleString()}`,
        "/appointments"
      );
      appointmentReminders++;
    }

    const expiryWindowEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const expiringDocs = await prisma.document.findMany({
      where: { expiryDate: { not: null, gte: todayStart, lte: expiryWindowEnd } },
      include: { patient: { include: { customer: true } } },
      take: 200,
    });
    for (const d of expiringDocs) {
      const userId = d.patient?.customer?.userId;
      if (!userId || !d.expiryDate) continue;
      const marker = `document #${d.id}`;
      const existing = await prisma.notification.findFirst({
        where: { userId, type: "document_expiry", message: { contains: marker } },
      });
      if (existing) continue;
      await notifyUser(
        userId,
        "document_expiry",
        "Document expiring soon",
        `${marker} (${d.documentType} for ${d.patient?.name || "your pet"}) expires on ${d.expiryDate.toDateString()}`,
        "/overview"
      );
      expiryReminders++;
    }

    return json({ ok: true, appointment_reminders: appointmentReminders, expiry_reminders: expiryReminders });
  } catch (e) {
    return handleError(e);
  }
}
