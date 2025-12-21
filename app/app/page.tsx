/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useTheme } from "../app/theme-context";

export default function DashboardPage() {
  const router = useRouter();
  const [timeRange, setTimeRange] = useState<"24h" | "custom">("24h");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // ---------------- AI WEB BROWSE SCAN ----------------
  const [browseSeed, setBrowseSeed] = useState("msme vendor onboarding portal");
  const [browsing, setBrowsing] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);
  const [browseResults, setBrowseResults] = useState<any[] | null>(null);

  async function runAIBrowseScan() {
    setBrowsing(true);
    setBrowseError(null);
    setBrowseResults(null);

    try {
      // 1) Discover URLs (site-level)
      const dRes = await fetch("/api/scan/discover", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          seedQuery: browseSeed,
          maxUrls: 20,
          strict: true,
          preferCompanyPages: true,
        }),
      });

      const d = await dRes.json();
      if (!dRes.ok || !d.ok) {
        throw new Error(d?.error || "Discovery failed");
      }

      // 2) Analyze URLs (site-level crawl + OpenAI verdict)
      const aRes = await fetch("/api/scan/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          urls: d.urls,
          maxPages: 10,
          timeoutMs: 8000,
          internalCap: 6,
          aiOptional: true,
        }),
      });

      const a = await aRes.json();
      if (!aRes.ok || !a.ok) {
        throw new Error(a?.error || "Analyze failed");
      }

      setBrowseResults(a.results ?? []);
    } catch (e: any) {
      setBrowseError(String(e?.message ?? e));
    } finally {
      setBrowsing(false);
    }
  }

  const rangeDescription =
    timeRange === "24h"
      ? "Showing  honeypot data for the last 24 hours."
      : "Showing a  custom window (last 7 days).";

  return (
    <div className={`space-y-6 ${isDark ? "text-slate-200" : "text-slate-900"}`}>
      {/* Compact workspace strip */}
      <WorkspaceStrip isDark={isDark} />

      <section>
        {/* Top title + range controls */}
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Threat overview
            </h1>
            <p
              className={`mt-1 text-xs sm:text-[13px] ${
                isDark ? "text-slate-400" : "text-slate-600"
              }`}
            >
              Live honeypot activity for this workspace. All data below is ed
              for preview.
            </p>
            <p className={`mt-1 text-[11px] ${isDark ? "text-slate-500" : "text-slate-500"}`}>
              {rangeDescription}
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <button
              onClick={() => setTimeRange("24h")}
              className={`rounded-full border px-3 py-1 transition ${
                timeRange === "24h"
                  ? "border-sky-400 bg-sky-500 text-slate-950 shadow-sm shadow-sky-500/40"
                  : isDark
                  ? "border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-900/90"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Last 24 hours
            </button>
            <button
              onClick={() => setTimeRange("custom")}
              className={`rounded-full border px-3 py-1 transition ${
                timeRange === "custom"
                  ? "border-sky-400 bg-sky-500 text-slate-950 shadow-sm shadow-sky-500/40"
                  : isDark
                  ? "border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-900/90"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Custom range
            </button>
          </div>
        </div>

        <div className="space-y-5 pb-8">
          {/* HERO SNAPSHOT */}
          <FadeInCard delay={0}>
            <HeroSnapshot isDark={isDark} />
          </FadeInCard>

          {/* AI WEB BROWSE → HONEYPOT CANDIDATE FINDER */}
          <FadeInCard delay={0.045}>
            <AIBrowseScanCard
              isDark={isDark}
              browseSeed={browseSeed}
              setBrowseSeed={setBrowseSeed}
              browsing={browsing}
              browseError={browseError}
              browseResults={browseResults}
              onRun={runAIBrowseScan}
            />
          </FadeInCard>

          {/* STATS ROW */}
          <FadeInCard delay={0.07}>
            <StatsRow isDark={isDark} />
          </FadeInCard>

          {/* CHARTS ROW */}
          <FadeInCard delay={0.14}>
            <ChartsRow isDark={isDark} />
          </FadeInCard>

          {/* RECENT LISTS WITH WORKING VIEW-ALL */}
          <FadeInCard delay={0.21}>
            <RecentListsRow
              isDark={isDark}
              onIncidentsViewAll={() => router.push("/app/attacks")}
              onComplaintsViewAll={() => router.push("/app/complaints")}
              onTrendsViewAll={() => router.push("/app/trends")}
            />
          </FadeInCard>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           AI BROWSE SCAN CARD                               */
/* -------------------------------------------------------------------------- */

function hostFromSite(siteOrUrl: string) {
  try {
    const u = new URL(siteOrUrl);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return siteOrUrl;
  }
}

function prettyPaths(urls: string[], max = 4) {
  const out: string[] = [];
  for (const u of urls || []) {
    try {
      const uu = new URL(u);
      const p = uu.pathname || "/";
      if (!out.includes(p)) out.push(p);
    } catch {
      // ignore
    }
    if (out.length >= max) break;
  }
  return out;
}

function AIBrowseScanCard({
  isDark,
  browseSeed,
  setBrowseSeed,
  browsing,
  browseError,
  browseResults,
  onRun,
}: {
  isDark: boolean;
  browseSeed: string;
  setBrowseSeed: (v: string) => void;
  browsing: boolean;
  browseError: string | null;
  browseResults: any[] | null;
  onRun: () => void;
}) {
  const pillBase = isDark
    ? "bg-slate-900/70 text-slate-300 border-slate-800"
    : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <div
      className={`rounded-2xl border p-4 ${
        isDark
          ? "border-slate-800 bg-slate-950/80"
          : "border-slate-200 bg-white/90 shadow-sm shadow-sky-100"
      }`}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
            AI Web Browse Scan
          </p>
          <p className={`mt-1 text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
            Real-time discovery (search → crawl → signals → AI verdict). Safe scanning only: no exploitation.
          </p>
        </div>

        <button
          onClick={onRun}
          disabled={browsing}
          className={`rounded-xl border px-4 py-2 text-[12px] font-medium transition ${
            browsing
              ? isDark
                ? "border-slate-800 bg-slate-900/60 text-slate-400"
                : "border-slate-200 bg-slate-100 text-slate-500"
              : "border-sky-400 bg-sky-500 text-slate-950 shadow-sm shadow-sky-500/40 hover:opacity-95"
          }`}
          type="button"
        >
          {browsing ? "Browsing & scanning..." : "Run scan"}
        </button>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
        <div>
          <p className="text-[11px] text-slate-500">Discovery query</p>
          <input
            value={browseSeed}
            onChange={(e) => setBrowseSeed(e.target.value)}
            className={`mt-2 w-full rounded-xl border px-3 py-2 text-[12px] outline-none ${
              isDark
                ? "border-slate-800 bg-slate-950/60 text-slate-100 placeholder:text-slate-600"
                : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
            }`}
            placeholder='e.g. "supplier registration portal login"'
          />
          <p className="mt-2 text-[10px] text-slate-500">
            Tip: Try “vendor portal login”, “accounts payable contact”, “procurement team email”, “HR careers page”.
          </p>

          <div className="mt-3 flex flex-wrap gap-2 text-[10px]">
            <span className={`rounded-full border px-2.5 py-1 ${pillBase}`}>Signals: login/forms</span>
            <span className={`rounded-full border px-2.5 py-1 ${pillBase}`}>Signals: exposed emails</span>
            <span className={`rounded-full border px-2.5 py-1 ${pillBase}`}>Signals: missing CSP/HSTS/XFO</span>
            <span className={`rounded-full border px-2.5 py-1 ${pillBase}`}>Signals: people/vendor/jobs hints</span>
          </div>
        </div>

        <div>
          <p className="text-[11px] text-slate-500">Report output</p>

          {browseError && (
            <div
              className={`mt-2 rounded-xl border p-3 text-[12px] ${
                isDark ? "border-red-900/40 bg-red-950/40 text-red-200" : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {browseError}
            </div>
          )}

          {!browseError && !browseResults && (
            <div
              className={`mt-2 rounded-xl border p-3 text-[12px] ${
                isDark ? "border-slate-800 bg-slate-950/40 text-slate-400" : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              Press <span className="font-semibold">Run scan</span> to generate a live exposure report.
            </div>
          )}

          {browseResults && (
            <div className="mt-2 max-h-[320px] space-y-3 overflow-auto pr-1">
              {browseResults.map((r, idx) => {
                const v = r?.verdict || {};
                const agg = r?.aggregated || {};
                const site = r?.site || agg?.site || r?.url || "Unknown site";
                const siteName = hostFromSite(site);

                const risk = v?.risk_level ?? "unknown";
                const conf =
                  typeof v?.confidence === "number" ? Math.round(v.confidence * 100) : null;

                const pagesScanned =
                  typeof r?.pages_scanned === "number"
                    ? r.pages_scanned
                    : typeof agg?.pages_scanned === "number"
                    ? agg.pages_scanned
                    : null;

                // Build “substance” bullets from REAL scanner signals (not generic text)
                const factualFindings: string[] = [];

                if (agg?.hasPeopleHints) factualFindings.push("Public people/team/directory style pages detected (higher impersonation risk).");
                if (agg?.hasJobsHints) factualFindings.push("Careers/jobs surfaces detected (scammers can impersonate HR/recruiters).");
                if (agg?.hasVendorHints) factualFindings.push("Vendor/procurement/onboarding language detected (common vendor fraud vector).");
                if (agg?.hasLoginSurface) factualFindings.push("Login surface detected (credential-harvesting targeting risk).");
                if (agg?.hasContactSurface) factualFindings.push("Contact/support form detected (social-engineering entry point).");

                const emails = Array.isArray(agg?.exposedEmails) ? agg.exposedEmails : [];
                if (emails.length) factualFindings.push(`Exposed emails found on public pages (${emails.length}).`);

                const missing = agg?.missingHeadersCount || {};
                const missingCount =
                  (missing?.CSP || 0) + (missing?.HSTS || 0) + (missing?.XFO || 0);
                if (missingCount) {
                  const bits: string[] = [];
                  if (missing?.CSP) bits.push(`CSP missing on ${missing.CSP} page(s)`);
                  if (missing?.HSTS) bits.push(`HSTS missing on ${missing.HSTS} page(s)`);
                  if (missing?.XFO) bits.push(`X-Frame-Options missing on ${missing.XFO} page(s)`);
                  factualFindings.push(`Basic security headers weak/absent: ${bits.join(" · ") || `count=${missingCount}`}.`);
                }

                const internalLinks = Array.isArray(r?.internal_links) ? r.internal_links : [];
                const paths = prettyPaths(internalLinks, 4);
                if (paths.length) factualFindings.push(`High-signal pages discovered: ${paths.join(", ")}.`);

                // AI reasons (keep, but we’ll prioritize “scanner facts” so it’s not generic)
                const aiReasons = Array.isArray(v?.reasons) ? v.reasons : [];
                const bullets = [
                  ...factualFindings,
                  ...aiReasons.filter((x: any) => typeof x === "string"),
                ].slice(0, 6);

                const showEmails = emails.slice(0, 4);

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-3 ${
                      isDark ? "border-slate-800 bg-slate-950/40" : "border-slate-200 bg-white"
                    }`}
                  >
                    {/* SITE NAME ON TOP (what you asked for) */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className={`text-[13px] font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                          {siteName}
                        </p>
                        <p className={`mt-0.5 text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                          {site}
                          {pagesScanned ? ` · Pages scanned: ${pagesScanned}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 text-[11px]">
                        <span className={`rounded-full border px-2.5 py-1 ${pillBase}`}>
                          Risk: {risk}
                        </span>
                        <span className={`rounded-full border px-2.5 py-1 ${pillBase}`}>
                          Conf: {conf ?? "—"}%
                        </span>
                      </div>
                    </div>

                    {v?.error ? (
                      <p className={`mt-2 text-[11px] ${isDark ? "text-red-300" : "text-red-700"}`}>
                        {v.error}
                      </p>
                    ) : (
                      <>
                        <ul
                          className={`mt-2 list-disc space-y-1.5 pl-4 text-[11px] ${
                            isDark ? "text-slate-300" : "text-slate-700"
                          }`}
                        >
                          {bullets.length ? (
                            bullets.map((x: string, i: number) => <li key={i}>{x}</li>)
                          ) : (
                            <li className={isDark ? "text-slate-400" : "text-slate-600"}>
                              No meaningful signals extracted from public HTML (may be blocked, JS-heavy, or non-HTML).
                            </li>
                          )}
                        </ul>

                        {/* Small “evidence” strip so it doesn’t feel generic */}
                        <div className="mt-2 space-y-1">
                          {showEmails.length > 0 && (
                            <p className="text-[10px] text-slate-500">
                              Exposed emails (sample):{" "}
                              <span className={isDark ? "text-slate-300" : "text-slate-700"}>
                                {showEmails.join(", ")}
                                {emails.length > showEmails.length ? "…" : ""}
                              </span>
                            </p>
                          )}

                          {Array.isArray(agg?.notes) && agg.notes.length > 0 && (
                            <p className="text-[10px] text-slate-500">
                              Header notes:{" "}
                              <span className={isDark ? "text-slate-300" : "text-slate-700"}>
                                {agg.notes.slice(0, 3).join(" · ")}
                                {agg.notes.length > 3 ? "…" : ""}
                              </span>
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           WORKSPACE HEADER STRIP                           */
/* -------------------------------------------------------------------------- */

function WorkspaceStrip({ isDark }: { isDark: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
        isDark
          ? "border-slate-800 bg-slate-950/80"
          : "border-slate-200 bg-white/90 shadow-sm shadow-sky-100"
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Placeholder logo for SAMPLE COMPANY, not Xenotrace */}
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold ${
            isDark ? "bg-sky-500/15 text-sky-300" : "bg-sky-100 text-sky-700"
          }`}
        >
          AL
        </div>
        <div className="leading-tight">
          <p
            className={`text-[11px] uppercase tracking-[0.18em] ${
              isDark ? "text-slate-500" : "text-slate-400"
            }`}
          >
            Workspace
          </p>
          <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
            Acme Logistics LLP
          </p>
        </div>
      </div>

      <span
        className={`hidden items-center gap-1 rounded-full border px-3 py-1 text-[11px] md:inline-flex ${
          isDark
            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
            : "border-emerald-200 bg-emerald-50 text-emerald-700"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Honeypots healthy
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               SMALL BUILDING BLOCKS                        */
/* -------------------------------------------------------------------------- */

function FadeInCard({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               HERO SNAPSHOT                                */
/* -------------------------------------------------------------------------- */

function HeroSnapshot({ isDark }: { isDark: boolean }) {
  const events = [
    { title: "Vendor fraud attempt", meta: "Email · 4 min ago", strong: true },
    { title: "OTP vishing call", meta: "Voice · 23 min ago" },
    { title: "Refund scam link", meta: "WhatsApp · 1 hr ago" },
    { title: "Benign supplier mail", meta: "Safe · 2 hr ago" },
  ];

  return (
    <div
      className={`rounded-2xl border p-4 shadow-[0_18px_60px_rgba(8,47,73,0.4)] ${
        isDark
          ? "border-sky-500/30 bg-gradient-to-br from-slate-950 via-slate-950 to-slate-950/90"
          : "border-sky-200 bg-gradient-to-br from-sky-50 via-white to-slate-50 shadow-sky-200/70"
      }`}
    >
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="lg:w-1/2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">
            Live honeypot feed
          </p>
          <h2 className={`mt-1 text-lg font-semibold sm:text-xl ${isDark ? "text-slate-50" : "text-slate-900"}`}>
            Scammers are talking to your s, not your staff.
          </h2>
          <p className={`mt-2 text-[13px] ${isDark ? "text-slate-300" : "text-slate-600"}`}>
            Xenotrace monitors dedicated honeypot employees and captures every
            fraud attempt with headers, call notes and artefacts ready for
            complaints.
          </p>

          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            <HeroPill isDark={isDark} icon="🛡️" label="3 honeypot employees active" />
            <HeroPill isDark={isDark} icon="⏱️" label="Detection window: last 24 hours" />
            <HeroPill isDark={isDark} icon="📡" label="Multi-channel: email · voice · WhatsApp" />
          </div>
        </div>

        <div className="lg:w-1/2">
          <div className={`rounded-2xl p-3 ${isDark ? "bg-slate-950/80" : "bg-slate-50"}`}>
            <div className="mb-2 flex items-center text-xs">
              <span className={`font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                Latest honeypot events
              </span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-500">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Live
              </span>
            </div>

            <div className="mt-2 space-y-2">
              {events.map((e, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div className={e.strong ? "h-2 w-2 rounded-full bg-sky-400" : "h-2 w-2 rounded-full bg-slate-500"} />
                    {idx !== events.length - 1 && <div className="mt-1 h-6 w-[1px] bg-slate-700/60" />}
                  </div>
                  <div className="flex-1">
                    <p className={`text-[12px] font-medium ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                      {e.title}
                    </p>
                    <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                      {e.meta}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroPill({
  icon,
  label,
  isDark,
}: {
  icon: string;
  label: string;
  isDark: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
        isDark ? "border-slate-700/80 bg-slate-900/70 text-slate-200" : "border-slate-200 bg-white text-slate-700"
      }`}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 STATS ROW                                  */
/* -------------------------------------------------------------------------- */

function StatsRow({ isDark }: { isDark: boolean }) {
  const cards = [
    {
      label: "Total attacks detected",
      value: "128",
      chip: "+12 today",
      color: "from-cyan-400 to-cyan-500",
      chipColorDark: "text-cyan-300 bg-cyan-500/15",
      chipColorLight: "text-cyan-700 bg-cyan-100",
    },
    {
      label: "Blocked at honeypot",
      value: "94%",
      chip: "Before staff saw it",
      color: "from-violet-400 to-violet-500",
      chipColorDark: "text-violet-300 bg-violet-500/15",
      chipColorLight: "text-violet-700 bg-violet-100",
    },
    {
      label: "Open complaints",
      value: "7",
      chip: "3 escalated",
      color: "from-rose-400 to-rose-500",
      chipColorDark: "text-rose-300 bg-rose-500/15",
      chipColorLight: "text-rose-700 bg-rose-100",
    },
  ] as const;

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`rounded-2xl border p-4 ${
            isDark ? "border-slate-800 bg-slate-950/80" : "border-slate-200 bg-white/90 shadow-sm shadow-sky-100"
          }`}
        >
          <p className={`text-[12px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>{card.label}</p>
          <div className="mt-2 flex items-end gap-2">
            <p className={`text-2xl font-semibold ${isDark ? "text-slate-50" : "text-slate-900"}`}>{card.value}</p>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${isDark ? card.chipColorDark : card.chipColorLight}`}>
              {card.chip}
            </span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full bg-gradient-to-r ${card.color} opacity-80`} />
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 CHARTS ROW                                 */
/* -------------------------------------------------------------------------- */

function ChartsRow({ isDark }: { isDark: boolean }) {
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <ChartCard isDark={isDark} title="Channel breakdown" subtitle=" data · last 30 days" type="pill" />
      <ChartCard isDark={isDark} title="Daily attacks" subtitle=" volume · last 2 weeks" type="sparkline" />
    </div>
  );
}

type ChartType = "pill" | "sparkline";

function ChartCard({
  title,
  subtitle,
  type,
  isDark,
}: {
  title: string;
  subtitle: string;
  type: ChartType;
  isDark: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        isDark ? "border-slate-800 bg-slate-950/80" : "border-slate-200 bg-white/90 shadow-sm shadow-sky-100"
      }`}
    >
      <div className="mb-3">
        <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>{title}</p>
        <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>{subtitle}</p>
      </div>
      <div className="aspect-[2.2]">{type === "pill" ? <PillBars isDark={isDark} /> : <Sparkline isDark={isDark} />}</div>
    </div>
  );
}

function PillBars({ isDark }: { isDark: boolean }) {
  const data = [
    { label: "Phishing email", ratio: 0.68, color: "from-cyan-400 to-cyan-500" },
    { label: "Vishing (voice)", ratio: 0.42, color: "from-amber-400 to-amber-500" },
    { label: "Vendor fraud", ratio: 0.54, color: "from-violet-400 to-violet-500" },
    { label: "Other", ratio: 0.2, color: "from-emerald-400 to-emerald-500" },
  ];

  return (
    <div className="flex h-full flex-col justify-around gap-2 text-[11px]">
      {data.map((d) => (
        <div key={d.label} className="flex items-center gap-2">
          <div className={`w-32 ${isDark ? "text-slate-300" : "text-slate-700"}`}>{d.label}</div>
          <div className="flex-1">
            <div className={`h-2 w-full rounded-full ${isDark ? "bg-slate-900" : "bg-slate-100"}`} />
            <div className={`-mt-2 h-2 rounded-full bg-gradient-to-r ${d.color}`} style={{ width: `${Math.round(d.ratio * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Sparkline({ isDark }: { isDark: boolean }) {
  const values = [6, 8, 4, 10, 12, 7, 9, 5, 11, 13, 9, 8, 6, 7];
  const maxVal = Math.max(...values);

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-1 items-end gap-1">
        {values.map((v, i) => (
          <div key={i} className="flex-1">
            <div
              className="mx-auto w-2 rounded-full bg-gradient-to-t from-cyan-400 to-violet-500"
              style={{ height: `${(v / maxVal) * 80}%` }}
            />
          </div>
        ))}
      </div>
      <p className={`mt-2 text-right text-[10px] ${isDark ? "text-slate-500" : "text-slate-500"}`}>
         data · spikes = scam campaigns
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               RECENT LISTS                                 */
/* -------------------------------------------------------------------------- */

type RecentItem = {
  title: string;
  meta: string;
  color: string;
};

type RecentListProps = {
  title: string;
  subtitle: string;
  items: RecentItem[];
};

type RecentListsRowProps = {
  isDark: boolean;
  onIncidentsViewAll: () => void;
  onComplaintsViewAll: () => void;
  onTrendsViewAll: () => void;
};

function RecentListsRow({
  isDark,
  onIncidentsViewAll,
  onComplaintsViewAll,
  onTrendsViewAll,
}: RecentListsRowProps) {
  const lists: RecentListProps[] = [
    {
      title: "Recent incidents",
      subtitle: "Activity flowing into honeypots",
      items: [
        {
          title: "Vendor payment fraud attempt – finance@honeypot",
          meta: "Flagged · Email · 4 min ago",
          color: "from-rose-400 to-rose-500",
        },
        {
          title: "OTP request over phone claiming to be HR partner",
          meta: "High risk · Voice · 23 min ago",
          color: "from-amber-400 to-amber-500",
        },
        {
          title: "GST refund link sent to director@honeypot WhatsApp",
          meta: "Medium risk · WhatsApp · 1 hr ago",
          color: "from-cyan-400 to-cyan-500",
        },
      ],
    },
    {
      title: "Complaint tracking",
      subtitle: " cybercrime report status",
      items: [
        {
          title: "XT-2025-014 · Vendor impersonation",
          meta: "Under review · Cyber cell Mumbai",
          color: "from-violet-400 to-violet-500",
        },
        {
          title: "XT-2025-013 · OTP vishing – payroll",
          meta: "Acknowledged · Ticket #88421",
          color: "from-cyan-400 to-cyan-500",
        },
        {
          title: "XT-2025-012 · Fake HR onboarding emails",
          meta: "Closed · Action taken",
          color: "from-emerald-400 to-emerald-500",
        },
      ],
    },
    {
      title: "Trend highlights",
      subtitle: "Patterns across Xenotrace tenants ()",
      items: [
        {
          title: "Rise in WhatsApp payment link scams",
          meta: "+32% week-on-week",
          color: "from-amber-400 to-amber-500",
        },
        {
          title: "New GST refund template spotted in 6 cities",
          meta: "Trending across logistics MSMEs",
          color: "from-cyan-400 to-cyan-500",
        },
        {
          title: "Owners targeted directly for bank changes",
          meta: "Seen in 11% of incidents this month",
          color: "from-rose-400 to-rose-500",
        },
      ],
    },
  ];

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <RecentListCard isDark={isDark} {...lists[0]} onViewAll={onIncidentsViewAll} />
      <RecentListCard isDark={isDark} {...lists[1]} onViewAll={onComplaintsViewAll} />
      <RecentListCard isDark={isDark} {...lists[2]} onViewAll={onTrendsViewAll} />
    </div>
  );
}

type RecentListCardProps = RecentListProps & {
  isDark: boolean;
  onViewAll?: () => void;
};

function RecentListCard({
  title,
  subtitle,
  items,
  onViewAll,
  isDark,
}: RecentListCardProps) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        isDark ? "border-slate-800 bg-slate-950/80" : "border-slate-200 bg-white/90 shadow-sm shadow-sky-100"
      }`}
    >
      <div className="mb-3 flex items-start gap-2">
        <div>
          <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
            {title}
          </p>
          <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
            {subtitle}
          </p>
        </div>
        <button
          className={`ml-auto text-[11px] ${isDark ? "text-sky-400 hover:text-sky-300" : "text-sky-600 hover:text-sky-500"}`}
          onClick={onViewAll}
          type="button"
        >
          View all
        </button>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.title} className="flex gap-2">
            <div className={`h-8 w-1 rounded-full bg-gradient-to-b ${item.color}`} />
            <div className="flex-1">
              <p className={`text-[12px] font-medium ${isDark ? "text-slate-100" : "text-slate-900"}`}>
                {item.title}
              </p>
              <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                {item.meta}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
