// app/api/profile/route.ts
import { NextRequest, NextResponse } from "next/server";
import admin, { adminAuth, adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* ------------------------------------------------------------------ */
/* Types */
/* ------------------------------------------------------------------ */

type SafetyControls = {
  noRealHrNames: boolean;
  syntheticPhonesOnly: boolean;
  noLinkedinDirectMatch: boolean;
};

type Membership = { role: string; access: string };

type SecuritySnapshot = {
  lastLoginAt?: number | null;
  updatedAt?: number | null;
  lastIp?: string;
  lastLocation?: string;
  lastDevice?: string;
  lastBrowser?: string;
  lastPlatform?: string;
  riskLevel?: string;
  riskReason?: string;
};

type NotificationSettings = {
  email: boolean;
  securityAlerts: boolean;
  dailySummary: boolean;
  productUpdates: boolean;
};

type ProfileOutUser = {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  whatsapp: string;
  photoURL: string;
  timezone: string;
  language: string;
  theme: string;
  workspaceId: string;
  notificationSettings: NotificationSettings;
  security: { twoFactorEnabled?: boolean };
};

const DEFAULT_SAFETY: SafetyControls = {
  noRealHrNames: true,
  syntheticPhonesOnly: true,
  noLinkedinDirectMatch: true,
};

const DEFAULT_NOTIF: NotificationSettings = {
  email: true,
  securityAlerts: true,
  dailySummary: false,
  productUpdates: false,
};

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

function safeString(v: unknown, max = 120): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (!s || s.length > max) return undefined;
  return s;
}

function safeBool(v: unknown): boolean | undefined {
  return typeof v === "boolean" ? v : undefined;
}

function safeObject(v: unknown): Record<string, unknown> | undefined {
  if (typeof v === "object" && v !== null && !Array.isArray(v)) {
    return v as Record<string, unknown>;
  }
  return undefined;
}

/**
 * Convert Firestore Timestamp / Date / number / ISO string into epoch millis.
 * IMPORTANT: call v.toMillis() directly (do NOT extract fn), otherwise `this` breaks
 * and Firebase Timestamp throws "reading _seconds".
 */
function toMillisSafe(v: unknown): number | null {
  if (!v) return null;

  if (typeof v === "object" && v !== null) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyV = v as any;

    if (typeof anyV.toMillis === "function") {
      return anyV.toMillis(); // ✅ keeps correct `this`
    }

    // fallback if something looks like Timestamp-ish
    if (typeof anyV.seconds === "number") {
      const nanos = typeof anyV.nanoseconds === "number" ? anyV.nanoseconds : 0;
      return anyV.seconds * 1000 + Math.floor(nanos / 1e6);
    }
  }

  if (v instanceof Date) return v.getTime();
  if (typeof v === "number") return v;

  if (typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }

  return null;
}

async function requireUid(
  req: NextRequest
): Promise<{ uid: string; email: string }> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) throw new HttpError(401, "Missing Authorization token");

  const decoded = await adminAuth.verifyIdToken(token).catch(() => null);
  if (!decoded?.uid) throw new HttpError(401, "Invalid token");

  return { uid: decoded.uid, email: decoded.email ?? "" };
}

/** Defensive merge for notification settings */
function normalizeNotificationSettings(raw: unknown): NotificationSettings {
  const obj = safeObject(raw) ?? {};

  const email = safeBool(obj.email);
  const securityAlerts = safeBool(obj.securityAlerts);
  const dailySummary = safeBool(obj.dailySummary);
  const productUpdates = safeBool(obj.productUpdates);

  return {
    email: email ?? DEFAULT_NOTIF.email,
    securityAlerts: securityAlerts ?? DEFAULT_NOTIF.securityAlerts,
    dailySummary: dailySummary ?? DEFAULT_NOTIF.dailySummary,
    productUpdates: productUpdates ?? DEFAULT_NOTIF.productUpdates,
  };
}

/* ------------------------------------------------------------------ */
/* GET /api/profile */
/* ------------------------------------------------------------------ */

export async function GET(req: NextRequest) {
  try {
    const { uid, email } = await requireUid(req);
    const db = adminDb;

    const userRef = db.collection("users").doc(uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return NextResponse.json(
        { error: "Profile not initialized. Create users/{uid} first." },
        { status: 409 }
      );
    }

    const user = (userSnap.data() ?? {}) as Record<string, unknown>;
    const workspaceId =
      typeof user.workspaceId === "string" ? user.workspaceId : "";

    // Membership (read-only)
    let membership: Membership = { role: "VIEWER", access: "MEMBER" };
    if (workspaceId) {
      const mSnap = await db
        .collection("workspaces")
        .doc(workspaceId)
        .collection("members")
        .doc(uid)
        .get();

      if (mSnap.exists) {
        const m = (mSnap.data() ?? {}) as Record<string, unknown>;
        membership = {
          role: (typeof m.role === "string" ? m.role : "VIEWER").toUpperCase(),
          access: (typeof m.access === "string" ? m.access : "MEMBER").toUpperCase(),
        };
      }
    }

    // Safety controls (workspace, read-only)
    let safetyControls: SafetyControls = DEFAULT_SAFETY;
    if (workspaceId) {
      const sSnap = await db
        .collection("workspaces")
        .doc(workspaceId)
        .collection("config")
        .doc("settings")
        .get();

      if (sSnap.exists) {
        const s = (sSnap.data() ?? {}) as Record<string, unknown>;
        const sc =
          typeof s.safetyControls === "object" && s.safetyControls !== null
            ? (s.safetyControls as Record<string, unknown>)
            : {};

        safetyControls = {
          noRealHrNames: Boolean(sc.noRealHrNames ?? DEFAULT_SAFETY.noRealHrNames),
          syntheticPhonesOnly: Boolean(
            sc.syntheticPhonesOnly ?? DEFAULT_SAFETY.syntheticPhonesOnly
          ),
          noLinkedinDirectMatch: Boolean(
            sc.noLinkedinDirectMatch ?? DEFAULT_SAFETY.noLinkedinDirectMatch
          ),
        };
      }
    }

    // Security snapshot (optional)
    const secDoc = await db
      .collection("users")
      .doc(uid)
      .collection("securitySnapshot")
      .doc("current")
      .get();

    const rawSec = secDoc.exists
      ? ((secDoc.data() ?? {}) as Record<string, unknown>)
      : null;

    const securitySnapshot: SecuritySnapshot | null = rawSec
      ? {
          lastLoginAt: toMillisSafe(rawSec.lastLoginAt),
          updatedAt: toMillisSafe(rawSec.updatedAt),
          lastIp: typeof rawSec.lastIp === "string" ? rawSec.lastIp : undefined,
          lastLocation:
            typeof rawSec.lastLocation === "string"
              ? rawSec.lastLocation
              : undefined,
          lastDevice:
            typeof rawSec.lastDevice === "string" ? rawSec.lastDevice : undefined,
          lastBrowser:
            typeof rawSec.lastBrowser === "string"
              ? rawSec.lastBrowser
              : undefined,
          lastPlatform:
            typeof rawSec.lastPlatform === "string"
              ? rawSec.lastPlatform
              : undefined,
          riskLevel:
            typeof rawSec.riskLevel === "string" ? rawSec.riskLevel : undefined,
          riskReason:
            typeof rawSec.riskReason === "string" ? rawSec.riskReason : undefined,
        }
      : null;

    // Notifications (stored on users/{uid})
    const notificationSettings = normalizeNotificationSettings(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (user as any).notificationSettings
    );

    // Security display state (Auth is source-of-truth; this is just UI)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawSecurity = safeObject((user as any).security) ?? {};
    const twoFactorEnabled = safeBool(rawSecurity.twoFactorEnabled);

    const outUser: ProfileOutUser = {
      uid,
      email: (typeof user.email === "string" ? user.email : email) || email,
      displayName:
        typeof user.displayName === "string" ? user.displayName : "",
      phone: typeof user.phone === "string" ? user.phone : "",
      whatsapp: typeof user.whatsapp === "string" ? user.whatsapp : "",
      photoURL: typeof user.photoURL === "string" ? user.photoURL : "",
      timezone:
        typeof user.timezone === "string" ? user.timezone : "Asia/Kolkata",
      language: typeof user.language === "string" ? user.language : "en",
      theme: typeof user.theme === "string" ? user.theme : "system",
      workspaceId,
      notificationSettings,
      security: {
        ...(typeof twoFactorEnabled === "boolean" ? { twoFactorEnabled } : {}),
      },
    };

    return NextResponse.json({
      user: outUser,
      membership,
      safetyControls,
      securitySnapshot,
    });
  } catch (e: unknown) {
    const status = e instanceof HttpError ? e.status : 500;
    const msg = e instanceof Error ? e.message : "Failed to load profile";
    return NextResponse.json({ error: msg }, { status });
  }
}

/* ------------------------------------------------------------------ */
/* PATCH /api/profile */
/* ------------------------------------------------------------------ */

export async function PATCH(req: NextRequest) {
  try {
    const { uid } = await requireUid(req);
    const db = adminDb;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    const patch: Record<string, unknown> = {
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    // Basic profile fields
    const displayName = safeString(body.displayName, 60);
    const phone = safeString(body.phone, 24);
    const whatsapp = safeString(body.whatsapp, 24);
    const timezone = safeString(body.timezone, 60);
    const language = safeString(body.language, 10);
    const photoURL = safeString(body.photoURL, 300);

    if (displayName !== undefined) patch.displayName = displayName;
    if (phone !== undefined) patch.phone = phone;
    if (whatsapp !== undefined) patch.whatsapp = whatsapp;
    if (timezone !== undefined) patch.timezone = timezone;
    if (language !== undefined) patch.language = language;
    if (photoURL !== undefined) patch.photoURL = photoURL;

    // Notification settings (Settings page uses this)
    if (body.notificationSettings !== undefined) {
      const ns = safeObject(body.notificationSettings);
      if (!ns) throw new HttpError(400, "notificationSettings must be an object");

      const nextNotif: NotificationSettings = {
        email: safeBool(ns.email) ?? DEFAULT_NOTIF.email,
        securityAlerts:
          safeBool(ns.securityAlerts) ?? DEFAULT_NOTIF.securityAlerts,
        dailySummary: safeBool(ns.dailySummary) ?? DEFAULT_NOTIF.dailySummary,
        productUpdates:
          safeBool(ns.productUpdates) ?? DEFAULT_NOTIF.productUpdates,
      };

      patch.notificationSettings = nextNotif;
    }

    // Security UI flags (Auth is truth, Firestore is UI-only)
    if (body.security !== undefined) {
      const sec = safeObject(body.security);
      if (!sec) throw new HttpError(400, "security must be an object");

      const tfa = safeBool(sec.twoFactorEnabled);
      if (tfa !== undefined) {
        patch["security.twoFactorEnabled"] = tfa;
      }
    }

    await db.collection("users").doc(uid).set(patch, { merge: true });

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const status = e instanceof HttpError ? e.status : 500;
    const msg = e instanceof Error ? e.message : "Failed to update profile";
    return NextResponse.json({ error: msg }, { status });
  }
}
