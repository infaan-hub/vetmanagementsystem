import { SignJWT, jwtVerify } from "jose";
import { createHash, randomUUID } from "node:crypto";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseCookies } from "@/lib/http";

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    console.warn(
      "[auth] AUTH_SECRET is not set — using an insecure development fallback. Set AUTH_SECRET in production."
    );
  }
  return new TextEncoder().encode(secret || "dev-only-secret-change-in-production");
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export type TokenUser = { id: number; username: string; email: string; role: string };

export function roleOf(user: Pick<User, "isStaff" | "isSuperuser">): string {
  if (user.isSuperuser) return "admin";
  return user.isStaff ? "doctor" : "customer";
}

export function toTokenUser(user: User): TokenUser {
  return { id: user.id, username: user.username, email: user.email, role: roleOf(user) };
}

async function signToken(
  user: User,
  type: "access" | "refresh"
): Promise<{ token: string; jti?: string }> {
  const expiresIn = type === "access" ? "60m" : "1d";
  const builder = new SignJWT({ username: user.username, role: roleOf(user), type })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(expiresIn);
  let jti: string | undefined;
  if (type === "refresh") {
    jti = randomUUID();
    builder.setJti(jti);
  }
  const token = await builder.sign(secretKey());
  return { token, jti };
}

export async function issueTokens(user: User): Promise<{ access: string; refresh: string }> {
  const access = await signToken(user, "access");
  const refresh = await signToken(user, "refresh");
  if (refresh.jti) {
    await prisma.refreshToken.create({
      data: {
        jti: refresh.jti,
        userId: user.id,
        tokenHash: sha256(refresh.token),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  }
  return { access: access.token, refresh: refresh.token };
}

export async function verifyToken(
  token: string,
  expectedType: "access" | "refresh"
): Promise<{ sub: string; type?: string; jti?: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || payload.type !== expectedType) return null;
    return payload as { sub: string; type?: string; jti?: string };
  } catch {
    return null;
  }
}

export async function revokeRefreshByJti(jti: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { jti, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllRefreshTokens(userId: number): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Validate a refresh token against the server-side store, revoke it, and
 * issue a fresh pair (rotation). Reuse of an already-revoked token revokes
 * every session for that user.
 */
export async function rotateRefreshToken(
  token: string
): Promise<{ user: User; tokens: { access: string; refresh: string } } | null> {
  const payload = await verifyToken(token, "refresh");
  if (!payload?.jti) return null;
  const row = await prisma.refreshToken.findUnique({ where: { jti: payload.jti } });
  if (!row) return null;
  if (row.revokedAt) {
    await revokeAllRefreshTokens(row.userId);
    return null;
  }
  if (row.expiresAt < new Date() || row.tokenHash !== sha256(token)) return null;
  const user = await prisma.user.findUnique({ where: { id: row.userId } });
  if (!user || !user.isActive) return null;
  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  const tokens = await issueTokens(user);
  return { user, tokens };
}

export function getRefreshTokenFromRequest(req: Request, bodyRefresh?: string): string | undefined {
  return bodyRefresh || parseCookies(req).refresh_token || undefined;
}

// Resolve the current user from the `Authorization: Bearer <access>` header
// or the httpOnly `access_token` cookie (preferred; JS cannot read it).
export async function getUserFromRequest(req: Request): Promise<User | null> {
  const header = req.headers.get("authorization") || "";
  const [scheme, headerToken] = header.split(" ");
  const token = (scheme === "Bearer" ? headerToken?.trim() : undefined) || parseCookies(req).access_token;
  if (!token) return null;
  const payload = await verifyToken(token, "access");
  if (!payload) return null;
  const id = Number(payload.sub);
  if (!Number.isInteger(id)) return null;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || !user.isActive) return null;
  return user;
}
