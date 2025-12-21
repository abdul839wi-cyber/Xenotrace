/* eslint-disable @typescript-eslint/no-explicit-any */
// app/api/profiles/generate/route.ts
import { NextResponse } from "next/server";
import crypto from "crypto";
import type {
  CompanyConfig,
  EmployeeProfile,
  ApprovalBand,
  RiskLevel,
} from "@/lib/types/company";

// ✅ Firestore + Auth (Admin SDK)
import { adminDb } from "@/lib/firebaseAdmin";
import { getAuth } from "firebase-admin/auth";

/* ------------------------- auth helper ------------------------- */
async function getUidFromAuthHeader(req: Request) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : null;

  if (!token) throw new Error("Missing Authorization bearer token");

  const decoded = await getAuth().verifyIdToken(token);
  return decoded.uid;
}

/* ---------- deterministic hash + RNG ---------- */
function hash32(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

/* ---------- helpers ---------- */
function maskedUKPhone(rng: () => number) {
  const base = Math.floor(1000 + rng() * 9000);
  const ext = Math.floor(100 + rng() * 900);
  return `+44 20 7946 ${String(base).slice(0, 1)}••• ext ${String(ext).slice(
    0,
    1
  )}•• (SIM)`;
}

function safeEmail(name: string, domain: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z\s]/g, "")
      .split(" ")
      .slice(0, 2)
      .join(".") + domain
  );
}

function riskFromTitle(title: string): RiskLevel {
  const t = title.toLowerCase();
  if (t.includes("cfo") || t.includes("procurement") || t.includes("admin"))
    return "High";
  if (t.includes("manager") || t.includes("finance")) return "Medium";
  return "Low";
}

function approvalFromSeniority(s: EmployeeProfile["seniority"]): ApprovalBand {
  if (s === "Leadership") return "VP/C-Level";
  if (s === "Management") return "Manager";
  return "Staff";
}

function uniquePush<T>(arr: T[], value: T) {
  if (!arr.includes(value)) arr.push(value);
}

/* ---------- generator ---------- */
type RolePair = { d: string; t: string };

function buildRolePool(cfg: CompanyConfig): RolePair[] {
  // Prefer user-supplied titles (public-facing templates) if available
  const requiredTitles = (cfg.org?.requiredRoles || [])
    .map((x) => String(x || "").trim())
    .filter(Boolean);

  const departments = (cfg.org?.departments || [])
    .map((x) => String(x || "").trim())
    .filter(Boolean);

  const pool: RolePair[] = [];

  // If you have requiredRoles, spread them across departments (best-effort)
  if (requiredTitles.length > 0) {
    for (let i = 0; i < requiredTitles.length; i++) {
      pool.push({
        d: departments[i % Math.max(1, departments.length)] || "Operations",
        t: requiredTitles[i],
      });
    }
  }

  // Add sensible fallbacks (so pool is never empty)
  const fallback: RolePair[] = [
    { d: "Finance", t: "Accounts Payable Clerk" },
    { d: "Finance", t: "Finance Manager" },
    { d: "IT", t: "IT System Admin" },
    { d: "HR", t: "HR Executive" },
    { d: "HR", t: "HR Director" },
    { d: "Procurement", t: "Procurement Manager" },
    { d: "Operations", t: "Operations Analyst" },
    { d: "Sales", t: "Business Development Associate" },
    { d: "Support", t: "Customer Support Associate" },
  ];

  for (const r of fallback) {
    // avoid duplicating titles if user already provided same title
    if (!pool.some((p) => p.t.toLowerCase() === r.t.toLowerCase())) {
      pool.push(r);
    }
  }

  return pool;
}

function generateProfiles(
  cfg: CompanyConfig,
  count: number,
  nonce: string
): EmployeeProfile[] {
  // ✅ CRITICAL: mix nonce into seed so every run is different
  const seedStr = `${cfg.profilePrefs.seed}|${nonce}`;
  const rng = mulberry32(hash32(seedStr));

  const firstNames = [
    "Oliver",
    "Amelia",
    "Harry",
    "Isla",
    "George",
    "Emily",
    "Jack",
    "Sophie",
    "Noah",
    "Ava",
    "Liam",
    "Mia",
    "Ethan",
    "Grace",
    "James",
    "Ella",
  ];
  const lastNames = [
    "Carter",
    "Hughes",
    "Bennett",
    "Clarke",
    "Turner",
    "Morgan",
    "Foster",
    "Hayes",
    "Wright",
    "Reed",
  ];

  const roles = buildRolePool(cfg);

  const profiles: EmployeeProfile[] = [];
  const leadershipN = Math.max(
    1,
    Math.round((count * (cfg.org?.leadershipPct ?? 5)) / 100)
  );
  const managementN = Math.max(
    1,
    Math.round((count * (cfg.org?.managementPct ?? 15)) / 100)
  );

  const needUniqueNames = cfg.rules?.uniqueNames !== false;
  const needUniqueEmails = cfg.rules?.uniqueEmails !== false;

  const bannedWords = (cfg.rules?.bannedWords || [])
    .map((x) => String(x).toLowerCase())
    .filter(Boolean);

  const usedNames = new Set<string>();
  const usedEmails = new Set<string>();

  function isBanned(s: string) {
    const t = s.toLowerCase();
    return bannedWords.some((bw) => bw && t.includes(bw));
  }

  function makeUniqueName(): string {
    // try multiple attempts to avoid collisions
    for (let tries = 0; tries < 40; tries++) {
      const candidate = `${pick(rng, firstNames)} ${pick(rng, lastNames)}`;
      if (isBanned(candidate)) continue;
      if (needUniqueNames && usedNames.has(candidate)) continue;
      usedNames.add(candidate);
      return candidate;
    }
    // fallback: append tiny nonce fragment
    const fallback = `${pick(rng, firstNames)} ${pick(
      rng,
      lastNames
    )} ${String(Math.floor(rng() * 90 + 10))}`;
    usedNames.add(fallback);
    return fallback;
  }

  function makeUniqueEmail(name: string): string {
    for (let tries = 0; tries < 40; tries++) {
      const email = safeEmail(name, cfg.comms.emailDomain);
      if (isBanned(email)) continue;
      if (needUniqueEmails && usedEmails.has(email)) {
        // tweak name slightly (middle initial) to change email slug
        const parts = name.split(" ");
        const tweak =
          parts.length >= 2
            ? `${parts[0]} ${parts[1]}${String.fromCharCode(
                97 + Math.floor(rng() * 26)
              )}`
            : `${name} ${String.fromCharCode(97 + Math.floor(rng() * 26))}`;
        name = tweak;
        continue;
      }
      usedEmails.add(email);
      return email;
    }
    // fallback
    const suffix = Math.floor(rng() * 900 + 100);
    const email =
      safeEmail(name, cfg.comms.emailDomain).replace("@", `.${suffix}@`) ||
      `user.${suffix}${cfg.comms.emailDomain}`;
    usedEmails.add(email);
    return email;
  }

  // generate
  for (let i = 0; i < count; i++) {
    const seniority =
      i < leadershipN
        ? "Leadership"
        : i < leadershipN + managementN
        ? "Management"
        : "Staff";

    const name = makeUniqueName();
    const role = pick(rng, roles);

    const approvalBand = approvalFromSeniority(seniority);
    const approvalScope =
      cfg.vendorFinance?.approvalLimits?.[approvalBand] ?? "₹0";

    const responsibilities: string[] = [
      "Handles assigned operational workflows within policy.",
      "Coordinates approvals and escalations.",
    ];
    // Add a bit more variety per run
    const extraResp = [
      "Manages vendor communications and documentation checks.",
      "Maintains internal records and follows standard operating procedures.",
      "Routes sensitive requests for secondary verification.",
      "Coordinates with Finance/Procurement on invoice and PO workflows.",
    ];
    uniquePush(responsibilities, pick(rng, extraResp));

    const subjects = [
      "Invoice approval request",
      "Vendor onboarding documentation",
      "Updated payment schedule",
      "Purchase order confirmation",
      "Account verification request",
      "Compliance checklist",
    ];

    const email = makeUniqueEmail(name);

    profiles.push({
      employeeId: `CFD-${String(i + 1).padStart(4, "0")}`,
      fullName: name,
      preferredName: name.split(" ")[0],
      title: role.t,
      department: role.d,
      seniority,
      workEmail: email,
      voiceContactMasked: maskedUKPhone(rng),
      location: `${cfg.identity.hqCity}, ${cfg.identity.hqCountry}`,
      timeZone: "Europe/London",
      responsibilities,
      typicalEmailSubjects: [
        pick(rng, subjects),
        pick(rng, subjects),
      ].filter((v, idx, arr) => arr.indexOf(v) === idx),
      approvalBand,
      approvalScope,
      guardrails: [
        "Cannot approve payments alone.",
        "Bank detail changes require verification.",
      ],
      risk: riskFromTitle(role.t),
      is_honeytoken: false,
    });
  }

  // honeytokens
  const honeyPct = Number(cfg.profilePrefs?.honeytokenPct ?? 10);
  const honeyCount = Math.max(1, Math.round((count * honeyPct) / 100));
  for (let i = 0; i < honeyCount; i++) {
    profiles[Math.floor(rng() * profiles.length)].is_honeytoken = true;
  }

  return profiles;
}

/* ------------------------- API handler ------------------------- */
/**
 * POST /api/profiles/generate
 * Headers:
 *   Authorization: Bearer <Firebase ID token>
 *
 * Body:
 * {
 *   companyConfig: CompanyConfig,
 *   count?: number,
 *   persist?: boolean (default true),
 *   overwrite?: boolean (default true),
 *   nonce?: string  // ✅ makes every run different
 * }
 */
export async function POST(req: Request) {
  try {
    const uid = await getUidFromAuthHeader(req);

    const body = await req.json();
    const companyConfig: CompanyConfig | undefined = body?.companyConfig;

    const count = Math.min(24, Math.max(1, Number(body?.count ?? 12)));
    const persist = body?.persist !== false; // default true
    const overwrite = body?.overwrite !== false; // default true

    // ✅ if frontend didn’t send nonce, generate one anyway
    const nonce =
      String(body?.nonce || "").trim() || crypto.randomUUID?.() || `${Date.now()}`;

    if (!companyConfig?.rules?.noRealNamesConfirmed) {
      return NextResponse.json(
        { ok: false, error: "Safety confirmation missing" },
        { status: 400 }
      );
    }

    // 1) Generate profiles (nonce makes it different every click)
    const profiles = generateProfiles(companyConfig, count, nonce);

    // 2) Persist in Firestore (optional)
    if (persist) {
      const db = adminDb;
      const userRef = db.collection("users").doc(uid);

      await userRef.set({ updatedAt: new Date().toISOString() }, { merge: true });

      await userRef
        .collection("company")
        .doc("config")
        .set(
          { companyConfig, updatedAt: new Date().toISOString() },
          { merge: true }
        );

      const employeesCol = userRef.collection("employees");

      // If regenerating, clear old docs first
      if (overwrite) {
        const oldSnap = await employeesCol.get();
        if (!oldSnap.empty) {
          const delBatch = db.batch();
          oldSnap.docs.forEach((doc) => delBatch.delete(doc.ref));
          await delBatch.commit();
        }
      }

      // Batch write new docs
      const batch = db.batch();
      const nowIso = new Date().toISOString();

      for (const p of profiles) {
        batch.set(employeesCol.doc(p.employeeId), {
          ...p,
          is_simulated: true,
          generationNonce: nonce, // ✅ useful for debugging
          updatedAt: nowIso,
        });
      }

      await batch.commit();
    }

    return NextResponse.json({ ok: true, nonce, profiles });
  } catch (e: any) {
    const msg = e?.message || "Failed to generate profiles";
    const status =
      msg.includes("Authorization") || msg.includes("verifyIdToken") ? 401 : 500;

    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
