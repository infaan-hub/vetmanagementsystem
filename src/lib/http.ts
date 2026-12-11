import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data as never, { status });
}

export function detailError(status: number, detail: string): NextResponse {
  return NextResponse.json({ detail }, { status });
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.get("cookie") || "";
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const raw = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(raw);
    } catch {
      out[key] = raw;
    }
  }
  return out;
}

function cookieSecure(req: Request): boolean {
  const host = req.headers.get("host") || "";
  return !host.startsWith("localhost") && !host.startsWith("127.0.0.1");
}

/** Attach httpOnly auth cookies (access 60m / refresh 1d) to a response. */
export function appendAuthCookies(
  res: NextResponse,
  req: Request,
  tokens: { access: string; refresh: string }
): NextResponse {
  const secure = cookieSecure(req) ? "; Secure" : "";
  res.headers.append(
    "Set-Cookie",
    `access_token=${encodeURIComponent(tokens.access)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600${secure}`
  );
  res.headers.append(
    "Set-Cookie",
    `refresh_token=${encodeURIComponent(tokens.refresh)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${secure}`
  );
  return res;
}

export function clearAuthCookies(res: NextResponse, req: Request): NextResponse {
  const secure = cookieSecure(req) ? "; Secure" : "";
  res.headers.append("Set-Cookie", `access_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
  res.headers.append("Set-Cookie", `refresh_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
  return res;
}

export interface ParsedBody {
  fields: Record<string, unknown>;
  files: Record<string, File>;
  has: (key: string) => boolean;
}

/** Accept both JSON and multipart form bodies, as the Django API did. */
export async function parseBody(req: Request): Promise<ParsedBody> {
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
    const form = await req.formData();
    const fields: Record<string, unknown> = {};
    const files: Record<string, File> = {};
    form.forEach((value, key) => {
      if (value instanceof File) {
        files[key] = value;
      } else {
        fields[key] = value;
      }
    });
    return { fields, files, has: (k) => k in fields || k in files };
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    return { fields: body ?? {}, files: {}, has: (k) => k in (body ?? {}) };
  } catch {
    return { fields: {}, files: {}, has: () => false };
  }
}

export function str(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  const s = String(v);
  return s;
}

export function strOrNull(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v);
  return s === "" ? null : s;
}

export function toIntOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

export function toInt(v: unknown): number | null {
  return toIntOrNull(v);
}

export function toDecimalOrNull(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : null;
}

export function toDateOrNull(v: unknown): Date | null {
  if (v === undefined || v === null || v === "") return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Serialize a Decimal-like value the way DRF did: a fixed 2-decimal string. */
export function money(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : null;
}

export function num(v: unknown): number | null {
  if (v === undefined || v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function isoDate(v: unknown): string | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

export function iso(v: unknown): string | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
  }
}

export function fail(status: number, detail: string): never {
  throw new HttpError(status, detail);
}

export function handleError(e: unknown): NextResponse {
  if (e instanceof HttpError) {
    return detailError(e.status, e.message);
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    return detailError(400, "A record with the same unique value already exists.");
  }
  console.error("[api] unhandled error", e);
  return detailError(500, "Internal server error");
}
