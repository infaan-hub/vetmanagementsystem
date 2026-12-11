import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { serializeNotification } from "@/lib/notify";
import { detailError, handleError, json, parseBody } from "@/lib/http";

// PATCH /api/notifications/[id]/ — mark one notification read (or unread
// with { "is_read": false }).
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const { id } = await ctx.params;
    const numId = Number(id);
    if (!Number.isInteger(numId)) return detailError(404, "Not found.");
    const existing = await prisma.notification.findFirst({ where: { id: numId, userId: user.id } });
    if (!existing) return detailError(404, "Not found.");
    const { fields: f } = await parseBody(req).catch(() => ({ fields: {} as Record<string, unknown> }));
    const isRead = !(f.is_read === false || f.isRead === false);
    const row = await prisma.notification.update({ where: { id: numId }, data: { isRead } });
    return json(serializeNotification(row));
  } catch (e) {
    return handleError(e);
  }
}
