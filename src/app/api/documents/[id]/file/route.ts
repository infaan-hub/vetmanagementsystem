import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { clientForUser, fetchScoped, resources } from "@/lib/resources";
import { detailError, handleError } from "@/lib/http";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const client = user.isStaff ? null : await clientForUser(user);
    const { id } = await ctx.params;
    const row = await fetchScoped(resources.documents, Number(id), user, client);
    if (!row || !row.fileData) return detailError(404, "Not found.");
    const bytes = Buffer.from(row.fileData, "base64");
    return new Response(bytes, {
      headers: {
        "Content-Type": row.mimeType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${row.fileName || "document"}"`,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
