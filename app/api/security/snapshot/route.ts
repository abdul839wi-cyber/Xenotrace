import { NextRequest, NextResponse } from "next/server";
import admin, { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { UAParser } from "ua-parser-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* ------------------------------------------------------------------ */
/* Helpers */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();

  const xrip = req.headers.get("x-real-ip");
  if (xrip) return xrip.trim();

  const cfip = req.headers.get("cf-connecting-ip");
  if (cfip) return cfip.trim();

  return "unknown";
}

async function requireUid(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) throw new HttpError(401, "Missing Authorization token");

  const decoded = await adminAuth.verifyIdToken(token).catch(() => null);
  if (!decoded?.uid) throw new HttpError(401, "Invalid token");

  return decoded.uid;
}

function safeText(v: string, max = 180) {
  const s = (v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

/* ------------------------------------------------------------------ */
/* POST /api/security/snapshot */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  try {
    const uid = await requireUid(req);

    const ip = getClientIp(req);

    const ua = req.headers.get("user-agent") ?? "";
    const parsed = new UAParser(ua).getResult();

    const lastDevice =
      parsed.device?.model
        ? `${parsed.device.vendor ?? ""} ${parsed.device.model}`.trim()
        : "Desktop/Unknown";

    const lastBrowser = `${parsed.browser?.name ?? "Unknown"} ${parsed.browser?.version ?? ""}`.trim();

    const lastPlatform = `${parsed.os?.name ?? "Unknown"} ${parsed.os?.version ?? ""}`.trim();

    // Localhost won't provide geo unless you add a geo-ip provider.
    const lastLocation = "Unknown";

    const snapRef = adminDb
      .collection("users")
      .doc(uid)
      .collection("securitySnapshot")
      .doc("current");

    await snapRef.set(
      {
        lastLoginAt: admin.firestore.FieldValue.serverTimestamp(),
        lastIp: safeText(ip, 80) || "unknown",
        lastDevice: safeText(lastDevice, 120) || "Unknown",
        lastBrowser: safeText(lastBrowser, 120) || "Unknown",
        lastPlatform: safeText(lastPlatform, 120) || "Unknown",
        lastLocation: safeText(lastLocation, 120) || "Unknown",

        // placeholders (you can improve later)
        riskLevel: "low",
        riskReason: "No anomalies detected",

        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return NextResponse.json({
      ok: true,
      wroteTo: `users/${uid}/securitySnapshot/current`,
    });
  } catch (err: unknown) {
    console.error("Security snapshot error:", err);

    const status = err instanceof HttpError ? err.status : 500;
    const message = err instanceof Error ? err.message : "Snapshot failed";

    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
