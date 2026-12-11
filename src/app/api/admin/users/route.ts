import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { detailError, handleError, iso, json, parseBody, str } from "@/lib/http";

// Admin user management: list/create accounts for every role (customer,
// doctor). Superuser accounts only.
async function requireAdmin(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) return { error: detailError(401, "Authentication credentials were not provided.") };
  if (!user.isSuperuser) return { error: detailError(403, "Admin access required.") };
  return { user, error: null };
}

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

export async function GET(req: Request) {
  try {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const users = await prisma.user.findMany({
      orderBy: { id: "asc" },
      include: { customers: true },
    });
    return json(users.map(serializeUser));
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const { error } = await requireAdmin(req);
    if (error) return error;

    const { fields: f } = await parseBody(req);
    const username = str(f.username);
    const email = str(f.email);
    const password = str(f.password);
    const fullName = str(f.full_name) || username || "";
    const phone = str(f.phone) || "";
    const role = str(f.role) || "customer";
    if (!username || !email || !password) {
      return detailError(400, "Missing required fields: username, email, password");
    }
    if (role !== "customer" && role !== "doctor") {
      return detailError(400, "Role must be customer or doctor");
    }
    if (await prisma.user.findUnique({ where: { username } })) {
      return detailError(400, "Username already exists");
    }
    if (await prisma.user.findUnique({ where: { email } })) {
      return detailError(400, "Email already exists");
    }

    const user = await prisma.user.create({
      data: {
        username,
        email,
        password: await hashPassword(password),
        fullName,
        phone: phone || null,
        isStaff: role === "doctor",
        isActive: true,
      },
    });
    if (role === "doctor") {
      await prisma.doctorProfile.create({
        data: { userId: user.id, specialization: "", phone },
      });
    } else {
      await prisma.customer.create({
        data: { userId: user.id, fullName, phone },
      });
    }

    const created = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { customers: true },
    });
    return json(serializeUser(created), 201);
  } catch (e) {
    return handleError(e);
  }
}
