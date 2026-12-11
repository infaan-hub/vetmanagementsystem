import { getUserFromRequest } from "@/lib/auth";
import { customerForUser, fetchScoped, resources } from "@/lib/resources";
import { detailError, handleError } from "@/lib/http";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const customer = user.isStaff ? null : await customerForUser(user);
    const { id } = await ctx.params;
    const row = await fetchScoped(resources.patients, Number(id), user, customer);
    if (!row || !row.photoData || !row.photoData.startsWith("data:image/")) return detailError(404, "Not found.");
    const [meta, b64] = row.photoData.split(",", 2);
    const mime = /data:([^;]+)/.exec(meta)?.[1] || "image/jpeg";
    return new Response(Buffer.from(b64, "base64"), { headers: { "Content-Type": mime } });
  } catch (e) {
    return handleError(e);
  }
}
