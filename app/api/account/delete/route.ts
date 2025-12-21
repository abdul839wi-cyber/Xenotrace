import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requireUid(req: NextRequest): Promise<{ uid: string }> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) throw new HttpError(401, "Missing Authorization token");

  const decoded = await adminAuth.verifyIdToken(token).catch(() => null);
  if (!decoded?.uid) throw new HttpError(401, "Invalid token");

  return { uid: decoded.uid };
}

/**
 * POST /api/account/delete
 *
 * Deletes:
 * - Firestore document users/{uid} (and ALL its subcollections via recursiveDelete)
 * - Firebase Auth user account
 *
 * This is irreversible.
 */
export async function POST(req: NextRequest) {
  try {
    const { uid } = await requireUid(req);

    // (Optional) Require an explicit confirmation payload
    // const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    // if (String(body.confirm ?? "").toUpperCase() !== "DELETE") {
    //   throw new HttpError(400, 'Missing confirmation. Send { "confirm": "DELETE" }.');
    // }

    const userRef = adminDb.doc(`users/${uid}`);

    // 1) Delete Firestore data (profile + subcollections like securitySnapshot, etc.)
    await adminDb.recursiveDelete(userRef);

    // 2) Delete Auth user
    await adminAuth.deleteUser(uid);

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const status = e instanceof HttpError ? e.status : 500;
    const msg =
      e instanceof Error ? e.message : "Failed to delete workspace/account";
    return NextResponse.json({ error: msg }, { status });
  }
}
