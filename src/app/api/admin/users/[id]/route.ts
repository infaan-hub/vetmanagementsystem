import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { detailError, handleError, iso, json, parseBody, str } from "@/lib/http";

function serializeUser(u: any) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    full_name: u.fullName || "",
    phone: u.phone || "",
    role: u.isSuperuser ? "admin" : u.isStaff ? "doctor" : "customer",
    is_active: u.isActive,
    customer_id: u.customers?.[0]?.id ?? null,
    created_at: iso(u.createdAt),
  };
}

async function requireAdmin(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) return { admin: null, error: detailError(401, "Authentication credentials were not provided.") };
  if (!user.isSuperuser) return { admin: null, error: detailError(403, "Admin access required.") };
  return { admin: user, error: null };
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { admin, error } = await requireAdmin(req);
    if (error) return error;

    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!Number.isInteger(id)) return detailError(404, "Not found.");

    const existing = await prisma.user.findUnique({ where: { id }, include: { customers: true } });
    if (!existing) return detailError(404, "Not found.");

    const { fields: f, has } = await parseBody(req);
    const data: Record<string, unknown> = {};

    if (has("full_name")) data.fullName = str(f.full_name) || "";
    if (has("phone")) data.phone = str(f.phone) || null;
    if (has("username")) {
      const username = str(f.username);
      if (!username) return detailError(400, "Username is required");
      if (username !== existing.username) {
        if (await prisma.user.findUnique({ where: { username } })) {
          return detailError(400, "Username already exists");
        }
        data.username = username;
      }
    }
    if (has("email")) {
      const email = str(f.email);
      if (!email) return detailError(400, "Email is required");
      if (email !== existing.email) {
        if (await prisma.user.findUnique({ where: { email } })) {
          return detailError(400, "Email already exists");
        }
        data.email = email;
      }
    }
    if (has("password")) {
      const password = str(f.password);
      if (password) data.password = await hashPassword(password);
    }
    if (has("is_active")) {
      const v = f.is_active;
      const isActive = v === true || v === "true" || v === 1 || v === "1";
      if (!isActive && admin!.id === id) {
        return detailError(400, "You cannot suspend your own account");
      }
      data.isActive = isActive;
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      include: { customers: true },
    });
    return json(serializeUser(updated));
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { admin, error } = await requireAdmin(req);
    if (error) return error;

    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!Number.isInteger(id)) return detailError(404, "Not found.");
    if (admin!.id === id) {
      return detailError(400, "You cannot delete your own account");
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return detailError(404, "Not found.");

    await prisma.user.delete({ where: { id } });
    return json({ detail: "User deleted" });
  } catch (e) {
    return handleError(e);
  }
}
