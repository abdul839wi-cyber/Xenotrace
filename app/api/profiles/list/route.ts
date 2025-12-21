/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { getAuth } from "firebase-admin/auth";

async function getUidFromAuthHeader(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) throw new Error("Missing Authorization bearer token");

  const decoded = await getAuth().verifyIdToken(token);
  return decoded.uid;
}

export async function GET(req: Request) {
  try {
    const uid = await getUidFromAuthHeader(req);
    const db = adminDb;

    const snap = await db
      .collection("users")
      .doc(uid)
      .collection("employees")
      .orderBy("employeeId", "asc")
      .get();

    const profiles = snap.docs.map((d) => d.data());
    return NextResponse.json({ ok: true, profiles });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Failed to list profiles" },
      { status: 401 }
    );
  }
}
