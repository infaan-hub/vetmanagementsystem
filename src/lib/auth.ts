import { SignJWT, jwtVerify } from "jose";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    console.warn(
      "[auth] AUTH_SECRET is not set — using an insecure development fallback. Set AUTH_SECRET in production."
    );
  }
  return new TextEncoder().encode(secret || "dev-only-secret-change-in-production");
}

export type TokenUser = { id: number; username: string; email: string; role: string };

export function roleOf(user: Pick<User, "isStaff" | "isSuperuser">): string {
  if (user.isSuperuser) return "admin";
  return user.isStaff ? "doctor" : "customer";
}

export function toTokenUser(user: User): TokenUser {
  return { id: user.id, username: user.username, email: user.email, role: roleOf(user) };
}

async function signToken(user: User, type: "access" | "refresh"): Promise<string> {
  const expiresIn = type === "access" ? "60m" : "1d";
  return new SignJWT({ username: user.username, role: roleOf(user), type })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secretKey());
}

export async function issueTokens(user: User): Promise<{ access: string; refresh: string }> {
  const [access, refresh] = await Promise.all([signToken(user, "access"), signToken(user, "refresh")]);
  return { access, refresh };
}

export async function verifyToken(
  token: string,
  expectedType: "access" | "refresh"
): Promise<{ sub: string; type?: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || payload.type !== expectedType) return null;
    return payload as { sub: string; type?: string };
  } catch {
    return null;
  }
}

// Resolve the current user from the `Authorization: Bearer <access>` header
// (the same header the original frontend attaches via its axios interceptor).
export async function getUserFromRequest(req: Request): Promise<User | null> {
  const header = req.headers.get("authorization") || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return null;
  const payload = await verifyToken(token.trim(), "access");
  if (!payload) return null;
  const id = Number(payload.sub);
  if (!Number.isInteger(id)) return null;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || !user.isActive) return null;
  return user;
}
