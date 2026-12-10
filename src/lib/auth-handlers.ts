import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { issueTokens, toTokenUser, verifyToken } from "@/lib/auth";
import { hashPassword, isLegacyHash, verifyPassword } from "@/lib/password";
import { detailError, handleError, json, parseBody, str } from "@/lib/http";

async function authenticate(username: unknown, password: unknown): Promise<User | null> {
  if (!str(username) || !str(password)) return null;
  const user = await prisma.user.findUnique({ where: { username: String(username) } });
  if (!user || !user.isActive) return null;
  const ok = await verifyPassword(String(password), user.password);
  if (!ok) return null;
  // Transparent upgrade of migrated Django PBKDF2 hashes to bcrypt.
  if (isLegacyHash(user.password)) {
    await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(String(password)) } });
  }
  return user;
}

async function loginResponse(user: User) {
  const tokens = await issueTokens(user);
  return json({ access: tokens.access, refresh: tokens.refresh, user: toTokenUser(user) });
}

// POST /api/register/ and /api/client/register/ — customer registration
export async function clientRegister(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    const username = str(f.username);
    const email = str(f.email);
    const password = str(f.password);
    const fullName = str(f.full_name);
    if (!username || !email || !password || !fullName) {
      return detailError(400, "Missing required fields: username, email, password, full_name");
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
        phone: str(f.phone) || "",
        address: str(f.address) || null,
        isStaff: false,
      },
    });
    await prisma.client.create({
      data: { userId: user.id, fullName, phone: str(f.phone) || "" },
    });
    return json(
      {
        detail: "Registration successful. You can now login.",
        user: { id: user.id, username: user.username, email: user.email, role: "customer" },
      },
      201
    );
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/login/ — customer login (rejects doctor accounts, as before)
export async function clientLogin(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    if (!str(f.username) || !str(f.password)) return detailError(400, "Missing username or password");
    const user = await authenticate(f.username, f.password);
    if (!user) return detailError(401, "Invalid credentials");
    if (user.isStaff) return detailError(403, "This account is for doctors. Please use doctor login.");
    return loginResponse(user);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/doctor/register/ — doctor (staff) registration
export async function doctorRegister(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    const username = str(f.username);
    const email = str(f.email);
    const password = str(f.password);
    if (!username || !email || !password) {
      return detailError(400, "Missing required fields: username, email, password");
    }
    if (await prisma.user.findUnique({ where: { username } })) {
      return detailError(400, "Username already exists");
    }
    if (await prisma.user.findUnique({ where: { email } })) {
      return detailError(400, "Email already exists");
    }
    const firstName = str(f.first_name) || "";
    const lastName = str(f.last_name) || "";
    const fullName =
      str(f.full_name) || `${firstName} ${lastName}`.trim() || username;
    const user = await prisma.user.create({
      data: {
        username,
        email,
        password: await hashPassword(password),
        firstName,
        lastName,
        fullName,
        phone: str(f.phone) || "",
        isStaff: true,
        isActive: true,
      },
    });
    await prisma.doctorProfile.create({
      data: { userId: user.id, specialization: str(f.specialization) || "", phone: str(f.phone) || "" },
    });
    return json(
      {
        detail: "Doctor registration successful. You can now login.",
        user: { id: user.id, username: user.username, email: user.email, role: "doctor" },
      },
      201
    );
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/doctor/login/ — doctor login (rejects customer accounts, as before)
export async function doctorLogin(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    if (!str(f.username) || !str(f.password)) return detailError(400, "Missing username or password");
    const user = await authenticate(f.username, f.password);
    if (!user) return detailError(401, "Invalid credentials");
    if (!user.isStaff) return detailError(403, "This account is for customers. Please use customer login.");
    return loginResponse(user);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/admin/login/ — admin login (username/password from env, default
// admin / admin@504). Ensures a backing staff+superuser DB user exists so
// issued tokens and the resource APIs work exactly like a doctor's.
export async function adminLogin(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    const username = str(f.username);
    const password = str(f.password);
    if (!username || !password) return detailError(400, "Missing username or password");

    const expectedUsername = process.env.ADMIN_USERNAME || "admin";
    const expectedPassword = process.env.ADMIN_PASSWORD || "admin@504";
    if (username !== expectedUsername || password !== expectedPassword) {
      return detailError(401, "Invalid credentials");
    }

    const email = process.env.ADMIN_EMAIL || "admin@vms.local";
    const passwordHash = await hashPassword(password);
    let user = await prisma.user.findUnique({ where: { username: expectedUsername } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          username: expectedUsername,
          email,
          password: passwordHash,
          fullName: "Administrator",
          isStaff: true,
          isSuperuser: true,
          isActive: true,
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { isStaff: true, isSuperuser: true, isActive: true, password: passwordHash },
      });
    }
    return loginResponse(user);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/token/ — SimpleJWT-compatible obtain pair (either role)
export async function obtainTokenPair(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    if (!str(f.username) || !str(f.password)) return detailError(400, "Missing username or password");
    const user = await authenticate(f.username, f.password);
    if (!user) return detailError(401, "Invalid credentials");
    return loginResponse(user);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/token/refresh/ — exchange a refresh token for a new access token
export async function refreshAccess(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    const refresh = str(f.refresh);
    if (!refresh) return detailError(400, "Missing refresh token");
    const payload = await verifyToken(refresh, "refresh");
    if (!payload) return detailError(401, "Token is invalid or expired");
    const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } });
    if (!user || !user.isActive) return detailError(401, "Token is invalid or expired");
    const tokens = await issueTokens(user);
    return json({ access: tokens.access, refresh: tokens.refresh });
  } catch (e) {
    return handleError(e);
  }
}
