import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { detailError, fail, handleError, iso, json, parseBody, str } from "@/lib/http";

// Best-effort per-IP rate limit for the public contact form (5/min).
const buckets = (globalThis as any).__contactBuckets ?? new Map<string, number[]>();
(globalThis as any).__contactBuckets = buckets;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (buckets.get(ip) || []).filter((t: number) => now - t < 60_000);
  hits.push(now);
  buckets.set(ip, hits);
  return hits.length > 5;
}

// POST /api/contact/ — public contact form from the /home/contact page.
// GET  /api/contact/ — doctors (staff) can list received messages.
export async function POST(req: Request) {
  try {
    const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    if (rateLimited(ip)) return detailError(429, "Too many messages. Please try again in a minute.");

    const { fields: f } = await parseBody(req);
    const name = str(f.name)?.trim();
    const email = str(f.email)?.trim();
    const message = str(f.message)?.trim();
    if (!name || !email || !message) {
      return detailError(400, "Name, email and message are required");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return detailError(400, "Please provide a valid email address");
    }
    const row = await prisma.contactMessage.create({
      data: { name, email, phone: str(f.phone)?.trim() || null, message },
    });
    return json(
      { detail: "Message received. We will get back to you soon.", id: row.id },
      201
    );
  } catch (e) {
    return handleError(e);
  }
}

export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    if (!user.isStaff) fail(403, "Only doctors can view contact messages.");
    const rows = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" } });
    return json(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        phone: r.phone ?? null,
        message: r.message,
        created_at: iso(r.createdAt),
      }))
    );
  } catch (e) {
    return handleError(e);
  }
}
