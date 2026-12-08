import { prisma } from "@/lib/prisma";
import { handleError, json } from "@/lib/http";

// Public counters for the Home page stats strip (no auth required).
export async function GET() {
  try {
    const [patients, clients, appointments] = await Promise.all([
      prisma.patient.count(),
      prisma.client.count(),
      prisma.appointment.count(),
    ]);
    return json(
      { patients, clients, appointments },
      200
    );
  } catch (e) {
    return handleError(e);
  }
}

export const revalidate = 0;
