/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import admin from "firebase-admin";
import { adminDb } from "@/lib/firebaseAdmin"; // Xenotrace admin Firestore
import { decoyDb } from "@/lib/decoyAdmin";
import type { XenotraceEmployee } from "@/types/employee";

function getBearer(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer (.+)$/i);
  return m?.[1] ?? null;
}

export async function POST(req: Request) {
  try {
    const token = getBearer(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Missing Bearer token" },
        { status: 401 }
      );
    }

    // ✅ verify Xenotrace user
    const decoded = await admin.auth().verifyIdToken(token);
    const uid = decoded.uid;

    const body = await req.json().catch(() => ({}));
    /**
     * overwrite=true  => replace doc (merge:false)
     * overwrite=false => merge doc  (merge:true)
     */
    const overwrite: boolean = body?.overwrite !== false;

    // 1) Read Xenotrace employees for this user
    const snap = await adminDb
      .collection("users")
      .doc(uid)
      .collection("employees")
      .get();

    const profiles: XenotraceEmployee[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as any),
    }));

    if (profiles.length === 0) {
      return NextResponse.json({ ok: true, published: 0 });
    }

    // 2) Write into Decoy Firestore (Admin SDK → bypasses Decoy rules)
    const db = decoyDb();
    const batch = db.batch();

    // Publish log (decoy project)
    const publishId = `${uid}_${Date.now()}`;
    batch.set(db.collection("decoy_publish_logs").doc(publishId), {
      source: "xenotrace",
      sourceUid: uid,
      count: profiles.length,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const col = db.collection("decoy_employees");

    for (const p of profiles) {
      const stableId = (p.employeeId ?? p.id ?? "").toString();
      if (!stableId) continue;

      const docId = `${uid}_${stableId}`;
      const ref = col.doc(docId);

      // ✅ IMPORTANT:
      // Some decoy UIs sort by createdAt. If createdAt is missing, they won't show.
      // So always write createdAt + updatedAt.
      //
      // If you want createdAt to remain stable across republishes, we can change
      // this to preserve existing createdAt via a transaction. For now: keep it simple.

      const payload = {
        // identity
        employeeId: stableId,
        fullName: p.fullName ?? (p as any).name ?? "Employee",
        title: p.title ?? "Staff",
        dept: (p as any).dept ?? (p as any).department ?? "Operations",
        status: (p as any).status ?? "Active",

        // contacts (safe-decoy)
        email: (p as any).workEmail ?? (p as any).email ?? "",
        phoneMasked: (p as any).maskedPhone ?? (p as any).phoneMasked ?? "",

        // extras
        responsibilities: (p as any).responsibilities ?? [],
        risk: (p as any).risk ?? "medium",

        // decoy markers
        is_simulated: true,
        is_honeytoken: true,
        publishedFrom: "xenotrace",
        publishedFromUid: uid,

        // ✅ timestamps (this is what many UIs depend on)
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      batch.set(ref, payload, { merge: !overwrite });
    }

    await batch.commit();

    return NextResponse.json({
      ok: true,
      published: profiles.length,
      decoySiteUrl:
        process.env.DECOY_SITE_URL ?? "https://xenotrace-decoy.web.app",
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "Publish failed" },
      { status: 500 }
    );
  }
}
