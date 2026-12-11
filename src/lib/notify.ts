import { prisma } from "@/lib/prisma";
import { iso } from "@/lib/http";

export async function notifyUser(
  userId: number,
  type: string,
  title: string,
  message: string,
  link?: string | null
): Promise<void> {
  try {
    await prisma.notification.create({
      data: { userId, type, title, message, link: link ?? null },
    });
  } catch (e) {
    console.error("[notify] failed", e);
  }
}

export async function notifyClientUser(
  clientId: number,
  type: string,
  title: string,
  message: string,
  link?: string | null
): Promise<void> {
  try {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (client) await notifyUser(client.userId, type, title, message, link);
  } catch (e) {
    console.error("[notify] failed", e);
  }
}

export function serializeNotification(r: any) {
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    message: r.message,
    link: r.link ?? null,
    is_read: r.isRead,
    created_at: iso(r.createdAt),
  };
}
