import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { customerForUser, serializers } from "@/lib/resources";
import { detailError, handleError, iso, json } from "@/lib/http";

// Fixed port of OverviewCustomerAPIView (the Django version referenced an
// undefined serializer and filtered medications by a non-existent relation).
export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const customer = await customerForUser(user);
    const patients = customer
      ? await prisma.patient.findMany({ where: { customerId: customer.id }, orderBy: { id: "asc" } })
      : [];
    const patientIds = patients.map((p) => p.id);
    const allergies = await prisma.vitalSign.findMany({
      where: { patientId: { in: patientIds }, allergyDescription: { not: null } },
      include: { patient: true },
      orderBy: { recordedAt: "asc" },
    });
    const visits = await prisma.visit.findMany({ where: { patientId: { in: patientIds } }, include: { patient: true } });
    const medications = await prisma.medication.findMany({ where: { visit: { patientId: { in: patientIds } } }, include: { visit: { include: { patient: true } } } });
    return json({
      patients: patients.map(serializers.patients),
      allergies: allergies.map((v: any) => ({
        id: v.id,
        patient: v.patientId,
        patient_name: v.patient?.name ?? "",
        description: v.allergyDescription,
        severity_level: v.allergySeverity ?? null,
        created_at: iso(v.recordedAt),
      })),
      visits: visits.map(serializers.visits),
      medications: medications.map(serializers.medications),
    });
  } catch (e) {
    return handleError(e);
  }
}
