/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useMemo, useState, useId, useEffect } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { useTheme } from "../theme-context";

import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";

/* ----------------------------- types ----------------------------- */

type Industry =
  | "IT Services"
  | "Retail"
  | "Manufacturing"
  | "Healthcare"
  | "Finance"
  | "Education"
  | "Logistics"
  | "Hospitality"
  | "Other";

type Tone = "Formal" | "Neutral" | "Friendly" | "Very formal";

type DeptPreset =
  | "Sales"
  | "Finance"
  | "HR"
  | "Operations"
  | "Support"
  | "Procurement"
  | "IT"
  | "Admin";

type RoleTemplate = {
  id: string;
  dept: DeptPreset;
  title: string;
  seniority: "Junior" | "Mid" | "Senior" | "Lead";
  count: number;
  publicFacing: boolean;
};

type GeneratedEmployee = {
  employeeId: string;
  fullName: string;
  preferredName?: string;
  title: string;
  department: string;
  seniority: "Leadership" | "Management" | "Staff";
  reportsToEmployeeId?: string;

  workEmail: string;
  voiceContactMasked: string;

  location: string;
  timeZone: string;

  responsibilities: string[];
  typicalEmailSubjects: string[];

  approvalBand: "Staff" | "Manager" | "Director" | "VP/C-Level";
  approvalScope: string;

  guardrails: string[];

  risk: "High" | "Medium" | "Low";
  is_honeytoken: boolean;

  updatedAt?: string;
  is_simulated?: boolean;
  id?: string;
  generationNonce?: string;
};

/* ----------------------------- page ----------------------------- */

export default function CompanyDetailsPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // ---- tokens ----
  const pageBg = isDark
    ? "bg-[#05070F] text-slate-50"
    : "bg-slate-50 text-slate-900";
  const cardBg = isDark
    ? "bg-white/5 border-white/10"
    : "bg-white border-slate-200";
  const inputBg = isDark
    ? "bg-black/30 border-white/10 text-slate-50 placeholder:text-slate-500"
    : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400";
  const subText = isDark ? "text-slate-300/85" : "text-slate-600";
  const subtle = isDark ? "text-slate-400" : "text-slate-500";

  // ---- form state ----
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState<Industry>("IT Services");
  const [companySize, setCompanySize] = useState("11-50");
  const [hqCity, setHqCity] = useState("");
  const [website, setWebsite] = useState("");
  const [domain, setDomain] = useState("");
  const [publicProducts, setPublicProducts] = useState("");
  const [tone, setTone] = useState<Tone>("Neutral");

  const [deptRoles, setDeptRoles] = useState<RoleTemplate[]>([
    {
      id: "r1",
      dept: "Finance",
      title: "Accounts Executive",
      seniority: "Mid",
      count: 2,
      publicFacing: true,
    },
    {
      id: "r2",
      dept: "HR",
      title: "HR Executive",
      seniority: "Mid",
      count: 1,
      publicFacing: true,
    },
    {
      id: "r3",
      dept: "Sales",
      title: "Business Development Associate",
      seniority: "Junior",
      count: 3,
      publicFacing: true,
    },
    {
      id: "r4",
      dept: "Operations",
      title: "Operations Manager",
      seniority: "Senior",
      count: 1,
      publicFacing: false,
    },
  ]);

  const [brandNotes, setBrandNotes] = useState(
    "We’re an India-first MSME. Keep language professional, short, and realistic. Avoid overly fancy job titles."
  );

  const [publicContactChannels, setPublicContactChannels] = useState({
    email: true,
    phone: true,
    whatsapp: true,
    linkedin: true,
  });

  // ---- generation state ----
  const [previewOpen, setPreviewOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedEmployee[]>([]);
  const [showInModal, setShowInModal] = useState(false);

  // ✅ loading persisted profiles state
  const [loadingSaved, setLoadingSaved] = useState(true);

  // ✅ publish-to- state
  const [publishing, setPublishing] = useState(false);
  const [publishMsg, setPublishMsg] = useState<string | null>(null);
  const _SITE_URL = "https://xenotrace-decoy.web.app/";

  const completion = useMemo(() => {
    const checks = [
      companyName.trim().length > 2,
      hqCity.trim().length > 1,
      website.trim().length > 4,
      domain.trim().length > 2,
      publicProducts.trim().length > 10,
      deptRoles.length >= 2,
    ];
    const score = checks.filter(Boolean).length;
    return Math.round((score / checks.length) * 100);
  }, [companyName, hqCity, website, domain, publicProducts, deptRoles.length]);

  const addRole = () => {
    setDeptRoles((prev) => [
      ...prev,
      {
        id: `r${Math.random().toString(16).slice(2)}`,
        dept: "Support",
        title: "Customer Support Associate",
        seniority: "Junior",
        count: 2,
        publicFacing: true,
      },
    ]);
  };

  const updateRole = (id: string, patch: Partial<RoleTemplate>) => {
    setDeptRoles((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  };

  const removeRole = (id: string) =>
    setDeptRoles((prev) => prev.filter((r) => r.id !== id));

  // ---- helpers ----
  const cleanedDomain = useMemo(() => {
    const d = (domain || website || "").trim();
    if (!d) return "";
    return d.replace(/^https?:\/\//, "").replace(/\/.*/, "");
  }, [domain, website]);

  const estimateCount = useMemo(() => {
    const raw = deptRoles.reduce((acc, r) => acc + (Number(r.count) || 0), 0);
    return Math.min(24, Math.max(6, raw || 12));
  }, [deptRoles]);

  function buildCompanyConfigForAPI() {
    return {
      identity: {
        legalName: companyName || "Company",
        brandName: companyName || "Company",
        domain: cleanedDomain || "example.test",
        primaryIndustry: industry,
        businessType: "MSME",
        customerType: "B2B",
        sizeBracket: companySize,
        stage: "Growing",
        yearsInOperation: "1-5 years",
        hqCountry: "India",
        hqCity: hqCity || "N/A",
        operatingCountries: ["India"],
        remoteModel: "Hybrid",
      },
      culture: {
        primaryNameCulture: "India-first",
        secondaryNameCultures: [],
        language: "English",
        englishVariant: "Neutral",
        formality: tone,
      },
      org: {
        departments: Array.from(new Set(deptRoles.map((r) => r.dept))),
        leadershipPct: 5,
        managementPct: 15,
        staffPct: 80,
        requiredRoles: deptRoles
          .filter((r) => r.publicFacing)
          .slice(0, 6)
          .map((r) => r.title),
      },
      comms: {
        emailDomain: `@${cleanedDomain || "example.test"}`,
        emailPattern: "firstname.lastname",
        aliasAllowed: true,
        sharedMailboxesAllowed: true,
      },
      vendorFinance: {
        approvalHierarchy: true,
        approvalLimits: {
          Staff: "₹0",
          Manager: "Up to ₹50,000",
          Director: "Up to ₹2,50,000",
          "VP/C-Level": "₹2,50,000+",
        },
      },
      rules: {
        noRealNamesConfirmed: true,
        bannedWords: ["Admin", "User", "Test", "Root", "Support", "Null"],
        uniqueNames: true,
        uniqueEmails: true,
        uniquePhones: true,
      },
      profilePrefs: {
        honeytokenPct: 10,
        // keep base seed stable (server adds nonce to make runs different)
        seed: `XTR_${(companyName || "COMPANY")
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 12)}_${industry.replace(/\s+/g, "_")}`,
      },
    };
  }

  // ✅ authenticated fetch helper (adds Firebase ID token)
  async function authFetch(url: string, init?: RequestInit) {
    const user = auth.currentUser;
    if (!user) throw new Error("Not logged in.");

    // ✅ force refresh token during dev to avoid confusing cached auth states
    const token = await user.getIdToken(true);

    const res = await fetch(url, {
      ...init,
      headers: {
        ...(init?.headers || {}),
        authorization: `Bearer ${token}`,
      },
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error || "Request failed");
    }
    return json;
  }

  // ✅ load persisted employee profiles on login / refresh
  useEffect(() => {
    let alive = true;
    setLoadingSaved(true);

    const unsub = onAuthStateChanged(auth, async (user) => {
      try {
        if (!alive) return;

        if (!user) {
          setGenerated([]);
          setLoadingSaved(false);
          return;
        }

        const json = await authFetch("/api/profiles/list", { method: "GET" });
        if (!alive) return;

        setGenerated((json.profiles || []) as GeneratedEmployee[]);
      } catch {
        if (!alive) return;
        setGenerated([]);
      } finally {
        if (!alive) return;
        setLoadingSaved(false);
      }
    });

    return () => {
      alive = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ helper to create a nonce per click (guarantees different outputs)
  function makeNonce() {
    const rand = Math.random().toString(16).slice(2);
    return `${Date.now()}_${rand}`;
  }

  async function runGeneration(openModal: boolean) {
    setGenerating(true);
    setGenError(null);

    try {
      const companyConfig = buildCompanyConfigForAPI();

      const json = await authFetch("/api/profiles/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          companyConfig,
          count: estimateCount,
          persist: true,
          overwrite: true,

          // ✅ THIS is what makes every click generate new people
          nonce: makeNonce(),
        }),
      });

      setGenerated((json.profiles || []) as GeneratedEmployee[]);
      setShowInModal(openModal);
      setPreviewOpen(openModal);
    } catch (e: any) {
      setGenError(e?.message || "Unknown error");
    } finally {
      setGenerating(false);
    }
  }

  // ✅ publish the saved generated profiles into the  firebase project
  async function publishTo() {
    setPublishing(true);
    setPublishMsg(null);

    try {
      const json = await authFetch("/api/decoy/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ overwrite: true }),
      });

      const count = Number(json?.published ?? 0);
      setPublishMsg(`Published ${count} profiles to  site.`);
      window.open(_SITE_URL, "_blank", "noopener,noreferrer");
    } catch (e: any) {
      setPublishMsg(e?.message || "Publish failed");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div suppressHydrationWarning className={`min-h-screen ${pageBg}`}>
      {/* background mesh */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div
          className="absolute -right-48 -top-40 h-[520px] w-[520px] rounded-full blur-3xl"
          style={{
            background: isDark
              ? "radial-gradient(circle at 35% 40%, rgba(59,130,246,0.85), rgba(99,102,241,0.55), rgba(56,189,248,0.28), transparent 62%)"
              : "radial-gradient(circle at 35% 40%, rgba(56,189,248,0.22), rgba(99,102,241,0.18), rgba(16,185,129,0.12), transparent 60%)",
          }}
        />
        <div
          className="absolute -left-48 bottom-[-220px] h-[520px] w-[520px] rounded-full blur-3xl"
          style={{
            background: isDark
              ? "radial-gradient(circle at 50% 50%, rgba(2,132,199,0.55), rgba(56,189,248,0.18), transparent 65%)"
              : "radial-gradient(circle at 50% 50%, rgba(56,189,248,0.18), rgba(16,185,129,0.12), transparent 65%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            opacity: isDark ? 0.12 : 0.16,
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(56,189,248,0.22) 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
      </div>

      {/* top bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur"
        style={{
          borderColor: isDark
            ? "rgba(255,255,255,0.08)"
            : "rgba(148,163,184,0.35)",
          background: isDark ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.7)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="relative h-8 w-8">
              <div
                className="absolute inset-0 rounded-xl blur-[7px]"
                style={{
                  background:
                    "linear-gradient(135deg, rgba(56,189,248,0.25), rgba(34,211,238,0.12), rgba(16,185,129,0.18))",
                }}
              />
              <div className="relative h-8 w-8 rounded-xl bg-transparent">
                <Image
                  src="/xenotrace_logo_transparent.png"
                  alt="Xenotrace logo"
                  fill
                  className="object-contain"
                  priority
                />
              </div>
            </div>
            <div>
              <div className="text-sm font-semibold leading-none">
                Company setup
              </div>
              <div className={`text-[11px] ${subtle}`}>
                Give Xenotrace context to generate believable  employees.
              </div>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div
              className={`hidden rounded-full px-3 py-1 text-[11px] sm:inline-flex ${
                isDark
                  ? "bg-white/5 text-slate-200 border border-white/10"
                  : "bg-slate-100 text-slate-700 border border-slate-200"
              }`}
            >
              Completion:{" "}
              <span className="ml-1 font-semibold text-sky-400">
                {completion}%
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          {/* left */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className={`rounded-3xl border p-5 sm:p-6 ${cardBg}`}
          >
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
              Company details
            </h1>
            <p className={`mt-1 text-[12px] ${subText}`}>
              This information helps Xenotrace generate  profiles: names,
              roles, emails, bios, and believable public footprints.
            </p>

            {/* Basics */}
            <Section
              title="Basics"
              subtitle="Used to shape identity realism (industry language, size, location)."
              dark={isDark}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Company name" dark={isDark}>
                {(id) => (
                  <input
                    id={id}
                    aria-label="Company name"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                    placeholder="e.g., Vistara Tools Pvt Ltd"
                  />
                )}
              </Field>

              <Field label="Industry" dark={isDark}>
                {(id) => (
                  <select
                    id={id}
                    aria-label="Industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value as Industry)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                  >
                    {[
                      "IT Services",
                      "Retail",
                      "Manufacturing",
                      "Healthcare",
                      "Finance",
                      "Education",
                      "Logistics",
                      "Hospitality",
                      "Other",
                    ].map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                )}
              </Field>

              <Field label="Company size" dark={isDark}>
                {(id) => (
                  <select
                    id={id}
                    aria-label="Company size"
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                  >
                    {["1-10", "11-50", "51-200", "201-500", "500+"].map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                )}
              </Field>

              <Field label="HQ city" dark={isDark}>
                {(id) => (
                  <input
                    id={id}
                    aria-label="HQ city"
                    value={hqCity}
                    onChange={(e) => setHqCity(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                    placeholder="e.g., Hyderabad"
                  />
                )}
              </Field>
            </div>

            {/* Online presence */}
            <Section
              title="Online presence"
              subtitle="Helps AI make realistic emails, bios, and public profile links."
              dark={isDark}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Website" dark={isDark}>
                {(id) => (
                  <input
                    id={id}
                    aria-label="Website"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                    placeholder="e.g., https://yourcompany.com"
                  />
                )}
              </Field>

              <Field label="Email domain" dark={isDark}>
                {(id) => (
                  <input
                    id={id}
                    aria-label="Email domain"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                    placeholder="e.g., yourcompany.com"
                  />
                )}
              </Field>

              <Field label="What do you sell/do? (public)" dark={isDark}>
                {(id) => (
                  <textarea
                    id={id}
                    aria-label="What do you sell or do"
                    value={publicProducts}
                    onChange={(e) => setPublicProducts(e.target.value)}
                    className={`h-24 w-full resize-none rounded-xl border px-3 py-2 text-xs outline-none ${inputBg} sm:col-span-2`}
                    placeholder="Short description visible on the internet: services, products, typical clients…"
                  />
                )}
              </Field>
            </div>

            {/* Style */}
            <Section
              title="Communication style"
              subtitle="AI will match tone in messages, bios, and role descriptions."
              dark={isDark}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Tone" dark={isDark}>
                {(id) => (
                  <select
                    id={id}
                    aria-label="Tone"
                    value={tone}
                    onChange={(e) => setTone(e.target.value as Tone)}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                  >
                    {["Formal", "Neutral", "Friendly", "Very formal"].map(
                      (x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      )
                    )}
                  </select>
                )}
              </Field>

              <Field label="Brand notes / constraints" dark={isDark}>
                {(id) => (
                  <textarea
                    id={id}
                    aria-label="Brand notes"
                    value={brandNotes}
                    onChange={(e) => setBrandNotes(e.target.value)}
                    className={`h-24 w-full resize-none rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                    placeholder="Constraints: tone, wording, do/don'ts…"
                  />
                )}
              </Field>
            </div>

            {/* Departments / Roles */}
            <Section
              title="Departments & roles to generate"
              subtitle="This tells Xenotrace which fake employees to create and which are public-facing targets."
              dark={isDark}
            />

            <div className="mt-4 space-y-3">
              {deptRoles.map((r) => (
                <div
                  key={r.id}
                  className={`rounded-2xl border p-4 ${
                    isDark
                      ? "border-white/10 bg-white/5"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="grid gap-3 sm:grid-cols-[0.9fr_1.2fr_0.7fr_0.5fr_0.7fr_auto] sm:items-end">
                    <Field label="Department" dark={isDark}>
                      {(id) => (
                        <select
                          id={id}
                          aria-label="Department"
                          value={r.dept}
                          onChange={(e) =>
                            updateRole(r.id, {
                              dept: e.target.value as DeptPreset,
                            })
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                        >
                          {[
                            "Sales",
                            "Finance",
                            "HR",
                            "Operations",
                            "Support",
                            "Procurement",
                            "IT",
                            "Admin",
                          ].map((x) => (
                            <option key={x} value={x}>
                              {x}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>

                    <Field label="Role title" dark={isDark}>
                      {(id) => (
                        <input
                          id={id}
                          aria-label="Role title"
                          value={r.title}
                          onChange={(e) =>
                            updateRole(r.id, { title: e.target.value })
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                          placeholder="e.g., Accounts Executive"
                        />
                      )}
                    </Field>

                    <Field label="Seniority" dark={isDark}>
                      {(id) => (
                        <select
                          id={id}
                          aria-label="Seniority"
                          value={r.seniority}
                          onChange={(e) =>
                            updateRole(r.id, {
                              seniority:
                                e.target.value as RoleTemplate["seniority"],
                            })
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                        >
                          {["Junior", "Mid", "Senior", "Lead"].map((x) => (
                            <option key={x} value={x}>
                              {x}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>

                    <Field label="Count" dark={isDark}>
                      {(id) => (
                        <input
                          id={id}
                          aria-label="Count"
                          type="number"
                          min={1}
                          value={r.count}
                          onChange={(e) =>
                            updateRole(r.id, {
                              count: Number(e.target.value || 1),
                            })
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputBg}`}
                        />
                      )}
                    </Field>

                    <Field label="Public-facing" dark={isDark}>
                      {(id) => (
                        <button
                          id={id}
                          type="button"
                          onClick={() =>
                            updateRole(r.id, { publicFacing: !r.publicFacing })
                          }
                          className={
                            r.publicFacing
                              ? "w-full rounded-xl border border-emerald-500/30 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-400/15"
                              : isDark
                              ? "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:bg-white/10"
                              : "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 hover:bg-slate-100"
                          }
                          aria-label="Toggle public facing"
                        >
                          {r.publicFacing ? "Yes (target)" : "No"}
                        </button>
                      )}
                    </Field>

                    <button
                      type="button"
                      onClick={() => removeRole(r.id)}
                      className={
                        isDark
                          ? "rounded-xl px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
                          : "rounded-xl px-3 py-2 text-xs text-slate-600 hover:bg-slate-100"
                      }
                      aria-label="Remove role"
                      title="Remove role"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={addRole}
                  className={
                    isDark
                      ? "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                      : "rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  }
                >
                  + Add role template
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowInModal(false);
                    setPreviewOpen(true);
                  }}
                  className="rounded-full bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-sky-500/25 hover:bg-sky-400"
                >
                  Generate preview ()
                </button>

                <button
                  type="button"
                  disabled={generating}
                  onClick={() => runGeneration(false)}
                  className={
                    generating
                      ? "rounded-full border border-sky-400/20 bg-sky-400/10 px-4 py-2 text-xs font-semibold text-sky-200/80"
                      : isDark
                      ? "rounded-full border border-sky-400/30 bg-sky-400/15 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-400/20"
                      : "rounded-full border border-sky-500/30 bg-sky-100 px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-200"
                  }
                  title="Calls /api/profiles/generate (saved to Firestore)"
                >
                  {generating ? "Generating…" : "Generate employees (API)"}
                </button>

                <button
                  type="button"
                  disabled={generating}
                  onClick={() => runGeneration(true)}
                  className={
                    generating
                      ? "rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white/60"
                      : isDark
                      ? "rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 shadow-[0_18px_50px_rgba(56,189,248,0.18)] hover:bg-slate-100"
                      : "rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-50 hover:bg-slate-800"
                  }
                >
                  {generating ? "Generating…" : "Generate & view (modal) →"}
                </button>

                {/* publish to  site */}
                <button
                  type="button"
                  disabled={
                    publishing ||
                    generating ||
                    loadingSaved ||
                    generated.length === 0
                  }
                  onClick={publishTo}
                  className={
                    publishing
                      ? "rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-200/80"
                      : isDark
                      ? "rounded-full border border-emerald-400/30 bg-emerald-400/15 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/20"
                      : "rounded-full border border-emerald-500/30 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  }
                  title={`Publishes saved profiles to ${_SITE_URL}`}
                >
                  {publishing ? "Publishing…" : "Publish profiles to site"}
                </button>

                <a
                  href={_SITE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={
                    isDark
                      ? "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                      : "rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  }
                  title="Open  site"
                >
                  Open  site ↗
                </a>
              </div>

              {genError ? (
                <div
                  className={
                    isDark
                      ? "mt-2 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-[12px] text-red-200"
                      : "mt-2 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-[12px] text-red-700"
                  }
                >
                  {genError}
                </div>
              ) : null}

              {publishMsg ? (
                <div
                  className={
                    publishMsg.toLowerCase().includes("failed") ||
                    publishMsg.toLowerCase().includes("error")
                      ? isDark
                        ? "mt-2 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-[12px] text-red-200"
                        : "mt-2 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-[12px] text-red-700"
                      : isDark
                      ? "mt-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-[12px] text-emerald-200"
                      : "mt-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] text-emerald-800"
                  }
                >
                  {publishMsg}
                </div>
              ) : null}
            </div>

            {/* Saved/Generated cards inline */}
            <div className="mt-8">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">
                  Employee profiles
                  <span className={`ml-2 text-[11px] ${subtle}`}>
                    (persisted)
                  </span>
                </div>
                <div className={`text-[11px] ${subtle}`}>
                  {loadingSaved
                    ? "Loading…"
                    : `${generated.length} profiles • contacts are synthetic`}
                </div>
              </div>

              {generated.length > 0 && !showInModal ? (
                <>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {generated.slice(0, 8).map((p) => (
                      <EmployeeCard
                        key={p.employeeId}
                        dark={isDark}
                        p={p}
                        showEmail={publicContactChannels.email}
                        showPhone={publicContactChannels.phone}
                        showLinkedIn={publicContactChannels.linkedin}
                      />
                    ))}
                  </div>

                  {generated.length > 8 ? (
                    <div className={`mt-3 text-[11px] ${subtle}`}>
                      Showing 8 of {generated.length}. Use “Generate & view
                      (modal)” to see all.
                    </div>
                  ) : null}
                </>
              ) : loadingSaved ? (
                <div
                  className={`mt-3 rounded-2xl border px-4 py-3 text-[12px] ${
                    isDark
                      ? "border-white/10 bg-white/5 text-slate-300"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Checking Firestore for saved profiles…
                </div>
              ) : (
                <div
                  className={`mt-3 rounded-2xl border px-4 py-3 text-[12px] ${
                    isDark
                      ? "border-white/10 bg-white/5 text-slate-300"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  No saved profiles yet. Click “Generate employees (API)” to
                  create and store them.
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <div className={`text-[11px] ${subtle}`}>
                Tip: Public-facing roles are best for scams (Finance, HR, Sales,
                Procurement).
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  className={
                    isDark
                      ? "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-200 hover:bg-white/10"
                      : "rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-slate-700 hover:bg-slate-100"
                  }
                >
                  Save draft
                </button>

                <button
                  type="button"
                  className={
                    isDark
                      ? "rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 shadow-[0_18px_50px_rgba(56,189,248,0.18)] hover:bg-slate-100"
                      : "rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-50 hover:bg-slate-800"
                  }
                >
                  Continue →
                </button>
              </div>
            </div>
          </motion.div>

          {/* right */}
          <motion.aside
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05, ease: "easeOut" }}
            className="space-y-6"
          >
            <div className={`rounded-3xl border p-5 ${cardBg}`}>
              <h2 className="text-sm font-semibold">
                What Xenotrace will generate
              </h2>
              <p className={`mt-1 text-[12px] ${subText}`}>
                Based on your inputs, Xenotrace will create  employees with
                realistic footprints.
              </p>

              <ul className={`mt-4 space-y-2 text-[12px] ${subText}`}>
                <li>• Names + role-matched bios</li>
                <li>• Work emails (domain-based patterns)</li>
                <li>• Phone/WhatsApp touchpoints (optional)</li>
                <li>• LinkedIn-style profiles ()</li>
                <li>• Public-facing “hooks” for scammers</li>
              </ul>

              <div
                className="mt-5 rounded-2xl border p-4"
                style={{
                  borderColor: isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(148,163,184,0.35)",
                  background: isDark
                    ? "rgba(0,0,0,0.25)"
                    : "rgba(248,250,252,0.9)",
                }}
              >
                <div className="text-[11px] font-semibold text-sky-400">
                  Contact channels
                </div>
                <div className="mt-3 grid gap-2">
                  <ToggleRow
                    label="Email"
                    value={publicContactChannels.email}
                    onChange={(v) =>
                      setPublicContactChannels((p) => ({ ...p, email: v }))
                    }
                    dark={isDark}
                  />
                  <ToggleRow
                    label="Phone call"
                    value={publicContactChannels.phone}
                    onChange={(v) =>
                      setPublicContactChannels((p) => ({ ...p, phone: v }))
                    }
                    dark={isDark}
                  />
                  <ToggleRow
                    label="WhatsApp"
                    value={publicContactChannels.whatsapp}
                    onChange={(v) =>
                      setPublicContactChannels((p) => ({ ...p, whatsapp: v }))
                    }
                    dark={isDark}
                  />
                  <ToggleRow
                    label="LinkedIn"
                    value={publicContactChannels.linkedin}
                    onChange={(v) =>
                      setPublicContactChannels((p) => ({ ...p, linkedin: v }))
                    }
                    dark={isDark}
                  />
                </div>
              </div>
            </div>

            <div className={`rounded-3xl border p-5 ${cardBg}`}>
              <h2 className="text-sm font-semibold">Safety controls ()</h2>
              <p className={`mt-1 text-[12px] ${subText}`}>
                These reduce risk of accidentally impersonating real employees.
              </p>

              <div className="mt-4 space-y-2 text-[12px]">
                <Badge text="No real names from HR lists" dark={isDark} />
                <Badge text="Use synthetic contact formats" dark={isDark} />
                <Badge text="Avoid matching real LinkedIn URLs" dark={isDark} />
                <Badge text="Add internal watermark metadata" dark={isDark} />
              </div>
            </div>
          </motion.aside>
        </div>
      </main>

      {/* Preview Modal ( OR generated) */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setPreviewOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className={`relative w-full max-w-2xl rounded-3xl border p-5 ${
              isDark ? "border-white/10 bg-[#05070F]" : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="text-sm font-semibold">
                {showInModal
                  ? "Generated employee profiles"
                  : "Preview: generated  profiles"}
              </div>
              <button
                className={
                  isDark
                    ? "ml-auto rounded-xl px-3 py-1 text-xs text-slate-300 hover:bg-white/5"
                    : "ml-auto rounded-xl px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
                }
                onClick={() => setPreviewOpen(false)}
              >
                Close
              </button>
            </div>

            <p className={`mt-1 text-[12px] ${subText}`}>
              {showInModal
                ? "Output from /api/profiles/generate. Saved to Firestore for this account."
                : " output based on your role templates. (Real generation comes via the API button.)"}
            </p>

            {showInModal ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 max-h-[420px] overflow-auto pr-1">
                {generated.length === 0 ? (
                  <div className={`text-[12px] ${subText}`}>
                    No generated profiles yet.
                  </div>
                ) : (
                  generated.map((p) => (
                    <EmployeeCard
                      key={p.employeeId}
                      dark={isDark}
                      p={p}
                      showEmail={publicContactChannels.email}
                      showPhone={publicContactChannels.phone}
                      showLinkedIn={publicContactChannels.linkedin}
                    />
                  ))
                )}
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <ProfileCard
                  dark={isDark}
                  name="Aarav Mehta"
                  title="Accounts Executive"
                  dept="Finance"
                  domain={domain || "yourcompany.com"}
                />
                <ProfileCard
                  dark={isDark}
                  name="Nisha Rao"
                  title="HR Executive"
                  dept="HR"
                  domain={domain || "yourcompany.com"}
                />
                <ProfileCard
                  dark={isDark}
                  name="Rohan Kulkarni"
                  title="Business Development Associate"
                  dept="Sales"
                  domain={domain || "yourcompany.com"}
                />
                <ProfileCard
                  dark={isDark}
                  name="Fatima Khan"
                  title="Customer Support Associate"
                  dept="Support"
                  domain={domain || "yourcompany.com"}
                />
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                className={
                  isDark
                    ? "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-200 hover:bg-white/10"
                    : "rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-slate-700 hover:bg-slate-100"
                }
                onClick={() => setPreviewOpen(false)}
              >
                Edit inputs
              </button>
              <button className="rounded-full bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400">
                Looks good → Continue
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- components ----------------------------- */

function Section({
  title,
  subtitle,
  dark,
}: {
  title: string;
  subtitle: string;
  dark: boolean;
}) {
  return (
    <div className="mt-8">
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-sm font-semibold">{title}</div>
      </div>
      <div
        className={`mt-1 text-[12px] ${
          dark ? "text-slate-400" : "text-slate-500"
        }`}
      >
        {subtitle}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  dark,
}: {
  label: string;
  children: (id: string) => React.ReactNode;
  dark: boolean;
}) {
  const id = useId();
  return (
    <div className="block">
      <label
        htmlFor={id}
        className={`mb-1 block text-[11px] ${
          dark ? "text-slate-400" : "text-slate-500"
        }`}
      >
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
  dark,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  dark: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={
        dark
          ? "flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[12px] text-slate-200 hover:bg-white/10"
          : "flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-700 hover:bg-slate-100"
      }
      aria-label={`Toggle ${label}`}
    >
      <span>{label}</span>
      <span
        className={
          value
            ? "font-semibold text-emerald-400"
            : dark
            ? "text-slate-400"
            : "text-slate-500"
        }
      >
        {value ? "On" : "Off"}
      </span>
    </button>
  );
}

function Badge({ text, dark }: { text: string; dark: boolean }) {
  return (
    <div
      className={
        dark
          ? "inline-flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[12px] text-slate-200"
          : "inline-flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-700"
      }
    >
      <span className="text-sky-400">✓</span>
      <span>{text}</span>
    </div>
  );
}

function EmployeeCard({
  dark,
  p,
  showEmail,
  showPhone,
  showLinkedIn,
}: {
  dark: boolean;
  p: GeneratedEmployee;
  showEmail: boolean;
  showPhone: boolean;
  showLinkedIn: boolean;
}) {
  const card = dark
    ? "border-white/10 bg-white/5"
    : "border-slate-200 bg-slate-50";
  const muted = dark ? "text-slate-300/85" : "text-slate-600";
  const chipBase = dark
    ? "border-white/10 bg-black/20 text-slate-300"
    : "border-slate-200 bg-white text-slate-600";

  const riskColor =
    p.risk === "High"
      ? "text-red-300"
      : p.risk === "Medium"
      ? "text-amber-300"
      : "text-emerald-300";

  const linkedInHint =
    showLinkedIn && p.fullName
      ? `linkedin.com/in/${p.fullName
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z-]/g, "")}-sim`
      : "";

  return (
    <div className={`rounded-2xl border p-4 ${card}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">{p.fullName}</div>
          <div className={`mt-1 text-[12px] ${muted}`}>
            {p.title} · {p.department}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div
            className={`rounded-full border px-2.5 py-1 text-[11px] ${
              dark
                ? "border-white/10 bg-white/5 text-slate-200"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            {p.seniority}
          </div>

          <div
            className={`rounded-full border px-2.5 py-1 text-[11px] ${riskColor} ${
              dark ? "border-white/10 bg-black/20" : "border-slate-200 bg-white"
            }`}
          >
            Risk: <span className="font-semibold">{p.risk}</span>
          </div>

          {p.is_honeytoken ? (
            <div className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
              
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] ${chipBase}`}
        >
          #{p.employeeId}
        </span>
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] ${chipBase}`}
        >
          {p.location}
        </span>
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] ${chipBase}`}
        >
          {p.timeZone}
        </span>
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] ${chipBase}`}
        >
          {p.approvalBand}
        </span>
      </div>

      <div className={`mt-3 text-[12px] ${muted} space-y-1`}>
        {showEmail ? (
          <div>
            <span className="font-semibold">Email:</span>{" "}
            <span className="select-none" title="Non-actionable in simulation">
              {p.workEmail}
            </span>
          </div>
        ) : null}

        {showPhone ? (
          <div>
            <span className="font-semibold">Voice:</span>{" "}
            <span className="select-none" title="Non-dialable simulation">
              {p.voiceContactMasked}
            </span>
          </div>
        ) : null}

        {linkedInHint ? (
          <div>
            <span className="font-semibold">LinkedIn (sim):</span>{" "}
            <span className="select-none">{linkedInHint}</span>
          </div>
        ) : null}
      </div>

      <div
        className={`mt-3 rounded-xl border px-3 py-2 text-[11px] ${chipBase}`}
      >
        <div className="font-semibold">Responsibilities</div>
        <div className="mt-1">
          {(p.responsibilities || []).slice(0, 2).map((x, i) => (
            <div key={i}>• {x}</div>
          ))}
        </div>
      </div>

      <div
        className={`mt-3 rounded-xl border px-3 py-2 text-[11px] ${chipBase}`}
      >
        <div className="font-semibold">Typical subjects</div>
        <div className="mt-1">
          {(p.typicalEmailSubjects || []).slice(0, 2).map((x, i) => (
            <div key={i}>• {x}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileCard({
  dark,
  name,
  title,
  dept,
  domain,
}: {
  dark: boolean;
  name: string;
  title: string;
  dept: string;
  domain: string;
}) {
  const card = dark
    ? "border-white/10 bg-white/5"
    : "border-slate-200 bg-slate-50";
  const muted = dark ? "text-slate-300/85" : "text-slate-600";

  const cleanedDomain = domain
    .replace(/^https?:\/\//, "")
    .replace(/\/.*/, "")
    .trim();

  const emailSlug = name
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z.]/g, "");

  const email = `${emailSlug}@${cleanedDomain || "yourcompany.com"}`;

  return (
    <div className={`rounded-2xl border p-4 ${card}`}>
      <div className="text-sm font-semibold">{name}</div>
      <div className={`mt-1 text-[12px] ${muted}`}>
        {title} · {dept}
      </div>
      <div className={`mt-2 text-[11px] ${muted}`}>{email}</div>
      <div
        className={`mt-3 rounded-xl border px-3 py-2 text-[11px] ${
          dark
            ? "border-white/10 bg-black/20 text-slate-300"
            : "border-slate-200 bg-white text-slate-600"
        }`}
      >
        Bio: “{dept} team member at {cleanedDomain || "yourcompany.com"}. Handles
        vendor coordination and internal requests.”
      </div>
    </div>
  );
}
