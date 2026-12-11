import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { detailError, handleError, json } from "@/lib/http";

// POST /api/notifications/read-all/ — mark all of the caller's
// notifications as read.
export async function POST(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const result = await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
    return json({ detail: "All notifications marked as read", count: result.count });
  } catch (e) {
    return handleError(e);
  }
}
