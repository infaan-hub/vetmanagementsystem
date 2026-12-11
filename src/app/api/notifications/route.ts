import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { serializeNotification } from "@/lib/notify";
import { detailError, handleError, json } from "@/lib/http";

// GET /api/notifications/ — the caller's notifications (newest first).
// ?unread=1 restricts to unread.
export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const unreadOnly = new URL(req.url).searchParams.get("unread") === "1";
    const rows = await prisma.notification.findMany({
      where: { userId: user.id, ...(unreadOnly ? { isRead: false } : {}) },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return json(rows.map(serializeNotification));
  } catch (e) {
    return handleError(e);
  }
}
