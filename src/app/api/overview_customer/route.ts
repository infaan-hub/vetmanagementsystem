import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { clientForUser, serializers } from "@/lib/resources";
import { detailError, handleError, json } from "@/lib/http";

// Fixed port of OverviewCustomerAPIView (the Django version referenced an
// undefined serializer and filtered medications by a non-existent relation).
export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const client = await clientForUser(user);
    const patients = client
      ? await prisma.patient.findMany({ where: { clientId: client.id }, orderBy: { id: "asc" } })
      : [];
    const patientIds = patients.map((p) => p.id);
    const allergies = await prisma.allergyAlert.findMany({ where: { patientId: { in: patientIds } }, include: { patient: true } });
    const visits = await prisma.visit.findMany({ where: { patientId: { in: patientIds } }, include: { patient: true, veterinarian: true } });
    const medications = await prisma.medication.findMany({ where: { visit: { patientId: { in: patientIds } } }, include: { visit: { include: { patient: true } } } });
    return json({
      patients: patients.map(serializers.patients),
      allergies: allergies.map(serializers.allergies),
      visits: visits.map(serializers.visits),
      medications: medications.map(serializers.medications),
    });
  } catch (e) {
    return handleError(e);
  }
}
