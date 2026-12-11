import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createHash, randomBytes } from "node:crypto";
import {
  getRefreshTokenFromRequest,
  getUserFromRequest,
  issueTokens,
  revokeAllRefreshTokens,
  revokeRefreshByJti,
  roleOf,
  rotateRefreshToken,
  toTokenUser,
  verifyToken,
} from "@/lib/auth";
import { hashPassword, isLegacyHash, verifyPassword } from "@/lib/password";
import { appendAuthCookies, clearAuthCookies, detailError, handleError, json, parseBody, str } from "@/lib/http";

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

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

async function loginResponse(user: User, req: Request) {
  const tokens = await issueTokens(user);
  const res = json({ access: tokens.access, refresh: tokens.refresh, user: toTokenUser(user) });
  return appendAuthCookies(res, req, tokens);
}

// POST /api/register/ and /api/customer/register/ — customer registration
export async function customerRegister(req: Request) {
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
    await prisma.customer.create({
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
export async function customerLogin(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    if (!str(f.username) || !str(f.password)) return detailError(400, "Missing username or password");
    const user = await authenticate(f.username, f.password);
    if (!user) return detailError(401, "Invalid credentials");
    if (user.isStaff) return detailError(403, "This account is for doctors. Please use doctor login.");
    return loginResponse(user, req);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/doctor/register/ — doctor (staff) registration.
// Locked down: only an authenticated administrator (superuser) may create
// doctor accounts; public self-registration returns 403.
export async function doctorRegister(req: Request) {
  try {
    const actor = await getUserFromRequest(req);
    if (!actor?.isSuperuser) {
      return detailError(403, "Doctor accounts can only be created by an administrator.");
    }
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
    return loginResponse(user, req);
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
    return loginResponse(user, req);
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
    return loginResponse(user, req);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/token/refresh/ — rotate the refresh token (body or httpOnly
// cookie), revoke the presented one, and issue a fresh pair + cookies.
export async function refreshAccess(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    const refresh = getRefreshTokenFromRequest(req, str(f.refresh));
    if (!refresh) return detailError(400, "Missing refresh token");
    const rotated = await rotateRefreshToken(refresh);
    if (!rotated) {
      const res = detailError(401, "Token is invalid or expired");
      return clearAuthCookies(res, req);
    }
    const res = json({ access: rotated.tokens.access, refresh: rotated.tokens.refresh });
    return appendAuthCookies(res, req, rotated.tokens);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/logout/ — revoke the refresh token and clear auth cookies.
export async function logoutUser(req: Request) {
  try {
    const { fields: f } = await parseBody(req).catch(() => ({ fields: {} as Record<string, unknown>, files: {}, has: () => false }));
    const refresh = getRefreshTokenFromRequest(req, str(f.refresh));
    if (refresh) {
      const payload = await verifyToken(refresh, "refresh");
      if (payload?.jti) await revokeRefreshByJti(payload.jti);
    }
    const res = json({ detail: "Logged out" });
    return clearAuthCookies(res, req);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/password/change/ — authenticated password change (revokes all
// other sessions and issues a fresh pair).
export async function changePassword(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const { fields: f } = await parseBody(req);
    const current = str(f.current_password ?? f.currentPassword);
    const next = str(f.new_password ?? f.newPassword);
    if (!current || !next) return detailError(400, "Current password and new password are required");
    if (next.length < 8) return detailError(400, "New password must be at least 8 characters");
    const ok = await verifyPassword(current, user.password);
    if (!ok) return detailError(400, "Current password is incorrect");
    await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(next) } });
    await revokeAllRefreshTokens(user.id);
    const tokens = await issueTokens(user);
    const res = json({ detail: "Password changed successfully", access: tokens.access, refresh: tokens.refresh });
    return appendAuthCookies(res, req, tokens);
  } catch (e) {
    return handleError(e);
  }
}

const RESET_GENERIC_DETAIL = "If an account with that email exists, a password reset token has been created.";

// POST /api/password/reset-request/ — create a single-use reset token.
// The raw token is only returned to an authenticated administrator or when
// PASSWORD_RESET_RETURN_TOKEN=true (dev); otherwise it stays server-side
// until email delivery is configured.
export async function passwordResetRequest(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    const email = str(f.email)?.trim();
    let resetToken: string | undefined;
    if (email) {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user && user.isActive) {
        resetToken = randomBytes(32).toString("hex");
        await prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: sha256(resetToken),
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        });
      }
    }
    const actor = await getUserFromRequest(req);
    const expose = process.env.PASSWORD_RESET_RETURN_TOKEN === "true" || !!actor?.isSuperuser;
    return json({ detail: RESET_GENERIC_DETAIL, ...(expose && resetToken ? { resetToken } : {}) });
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/password/reset/ — consume a reset token and set a new password.
export async function passwordResetConfirm(req: Request) {
  try {
    const { fields: f } = await parseBody(req);
    const token = str(f.token);
    const next = str(f.new_password ?? f.newPassword);
    if (!token || !next) return detailError(400, "Token and new password are required");
    if (next.length < 8) return detailError(400, "New password must be at least 8 characters");
    const row = await prisma.passwordResetToken.findFirst({
      where: { tokenHash: sha256(token), usedAt: null },
    });
    if (!row || row.expiresAt < new Date()) {
      return detailError(400, "Reset token is invalid or expired");
    }
    await prisma.$transaction([
      prisma.user.update({ where: { id: row.userId }, data: { password: await hashPassword(next) } }),
      prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    ]);
    await revokeAllRefreshTokens(row.userId);
    return json({ detail: "Password changed. Please log in." });
  } catch (e) {
    return handleError(e);
  }
}

function profilePayload(user: User, customer: { id: number } | null) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    full_name: user.fullName,
    phone: user.phone || "",
    address: user.address || "",
    role: roleOf(user),
    customer_id: customer?.id ?? user.customerId ?? null,
  };
}

// GET /api/profile/ — current user's profile (+ linked customer profile).
export async function getProfile(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const customer = await prisma.customer.findFirst({ where: { userId: user.id } });
    return json(profilePayload(user, customer));
  } catch (e) {
    return handleError(e);
  }
}

// PATCH /api/profile/ — update full name / email / phone / address
// (mirrored onto the customer profile for customers).
export async function updateProfile(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return detailError(401, "Authentication credentials were not provided.");
    const { fields: f } = await parseBody(req);
    const data: any = {};
    const fullName = str(f.full_name ?? f.fullName);
    const email = str(f.email)?.trim();
    if (fullName !== undefined) data.fullName = fullName;
    if (email !== undefined) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return detailError(400, "Please provide a valid email address");
      const clash = await prisma.user.findFirst({ where: { email, NOT: { id: user.id } } });
      if (clash) return detailError(400, "Email already exists");
      data.email = email;
    }
    if (f.phone !== undefined) data.phone = str(f.phone) || "";
    if (f.address !== undefined) data.address = str(f.address) || null;

    const updated = await prisma.user.update({ where: { id: user.id }, data });
    const customer = await prisma.customer.findFirst({ where: { userId: user.id } });
    let clientRow = customer;
    if (fullName !== undefined || f.phone !== undefined) {
      const clientData = {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(f.phone !== undefined ? { phone: str(f.phone) || "" } : {}),
      };
      if (customer) {
        clientRow = await prisma.customer.update({ where: { id: customer.id }, data: clientData });
      } else if (!user.isStaff && !user.isSuperuser) {
        clientRow = await prisma.customer.create({
          data: { userId: user.id, fullName: fullName ?? user.fullName ?? user.username, phone: str(f.phone) || user.phone || "" },
        });
      }
    }
    return json(profilePayload(updated, clientRow));
  } catch (e) {
    return handleError(e);
  }
}
