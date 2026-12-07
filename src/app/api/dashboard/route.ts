import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { clientForUser } from "@/lib/resources";
import { detailError, handleError, json } from "@/lib/http";

export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    if (user.isStaff) {
      const receipts = await prisma.receipt.findMany();
      const total = receipts.reduce((s, r) => s + Number(r.amount), 0);
      return json({
        dashboard_for: "doctor",
        patients_count: await prisma.patient.count(),
        appointments_count: await prisma.appointment.count(),
        receipts_count: receipts.length,
        receipts_total: total || 0,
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
