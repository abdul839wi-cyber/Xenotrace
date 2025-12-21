/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";

/**
 * Xenotrace: scan/analyze (SITE-LEVEL)
 * - Treat each URL as a "site" (origin)
 * - Fetch homepage + a few internal pages (contact/about/team/people/careers/vendor...)
 * - Aggregate signals across the site
 * - Ask OpenAI ONCE per site for a verdict (STRICT JSON)
 *
 * Improvements:
 * - Adds site_name + host for UI display
 * - Sends EVIDENCE to the model (pages, which headers missing, which emails found, which pages contain forms)
 * - Forces a structured "findings" array with concrete evidence per item
 * - Normalizes confidence (0..1) and removes suggested surfaces completely
 */

const BLOCKED_DOMAINS = [
  "youtube.com",
  "youtu.be",
  "google.com",
  "webcache.googleusercontent.com",
  "support.google.com",
  "docs.google.com",
  "drive.google.com",
  "maps.google.",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
  "pinterest.com",
  "medium.com",
  "reddit.com",
  "quora.com",
];

const BLOCKED_EXTENSIONS = [".pdf", ".ppt", ".pptx", ".doc", ".docx", ".xls", ".xlsx", ".zip", ".rar"];

const INTERNAL_PAGE_KEYWORDS = [
  "contact",
  "about",
  "team",
  "people",
  "leadership",
  "directory",
  "staff",
  "careers",
  "jobs",
  "recruit",
  "vendor",
  "supplier",
  "procurement",
  "purchase",
  "accounts-payable",
  "finance",
  "portal",
  "onboarding",
  "registration",
  "signup",
  "login",
];

/* -------------------------------------------------------------------------- */
/*                                  UTIL                                      */
/* -------------------------------------------------------------------------- */

function clamp01(v: any) {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return 0.5;
  return Math.max(0, Math.min(1, n));
}

function isBlocked(url: string) {
  const u = url.toLowerCase();
  if (BLOCKED_DOMAINS.some((d) => u.includes(d))) return true;
  if (BLOCKED_EXTENSIONS.some((e) => u.includes(e))) return true;
  return false;
}

function normalizeUrl(u: string) {
  try {
    const url = new URL(u);
    url.hash = "";
    const s = url.toString();
    return s.endsWith("/") ? s.slice(0, -1) : s;
  } catch {
    return u;
  }
}

function originOf(u: string) {
  try {
    return new URL(u).origin;
  } catch {
    return "";
  }
}

function hostOf(origin: string) {
  try {
    return new URL(origin).hostname.replace(/^www\./, "");
  } catch {
    return origin;
  }
}

function siteNameFromOrigin(siteOrigin: string) {
  try {
    const host = hostOf(siteOrigin).toLowerCase();
    const known: Record<string, string> = {
      "linkedin.com": "LinkedIn",
      "indeed.com": "Indeed",
      "naukri.com": "Naukri",
      "glassdoor.com": "Glassdoor",
      "monster.com": "Monster",
      "cutshort.io": "Cutshort",
      "hirist.com": "Hirist",
    };
    for (const k of Object.keys(known)) {
      if (host === k || host.endsWith(`.${k}`)) return known[k];
    }
    const base = host.split(".")[0] || host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return "Website";
  }
}

/* -------------------------------------------------------------------------- */
/*                               HTML HELPERS                                 */
/* -------------------------------------------------------------------------- */

function extractTitle(html: string) {
  const m = html.match(/<title[^>]*>(.*?)<\/title>/i);
  return m ? m[1].trim().slice(0, 120) : undefined;
}

function findEmails(html: string) {
  const re = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const found = html.match(re) ?? [];
  return [...new Set(found)].slice(0, 25);
}

function getSecurityHeaders(headers: Headers) {
  const pick = (k: string) => headers.get(k);
  return {
    "strict-transport-security": pick("strict-transport-security"),
    "content-security-policy": pick("content-security-policy"),
    "x-frame-options": pick("x-frame-options"),
    "x-content-type-options": pick("x-content-type-options"),
    "referrer-policy": pick("referrer-policy"),
    "permissions-policy": pick("permissions-policy"),
  };
}

function extractSignals(pageUrl: string, status: number, html: string, headers: Headers) {
  const lower = html.toLowerCase();

  const hasPasswordField = /type\s*=\s*["']password["']/i.test(html);
  const hasLoginForm =
    hasPasswordField ||
    (/<form[\s>]/i.test(html) && ["login", "sign in", "signin", "password", "account"].some((x) => lower.includes(x)));

  const hasContactForm =
    /<form[\s>]/i.test(html) && ["contact", "support", "help", "message", "inquiry", "submit"].some((x) => lower.includes(x));

  const exposedEmails = findEmails(html);
  const securityHeaders = getSecurityHeaders(headers);

  const notes: string[] = [];
  if (!securityHeaders["content-security-policy"]) notes.push("Missing CSP");
  if (!securityHeaders["strict-transport-security"]) notes.push("Missing HSTS");
  if (!securityHeaders["x-frame-options"]) notes.push("Missing X-Frame-Options");

  const hasVendorHints = ["vendor", "supplier", "procurement", "onboarding", "invoice", "purchase order", "accounts payable", "ap@"].some((x) =>
    lower.includes(x)
  );
  const hasJobsHints = ["careers", "jobs", "openings", "apply", "hiring"].some((x) => lower.includes(x));
  const hasPeopleHints = ["team", "leadership", "people", "directory", "staff"].some((x) => lower.includes(x));

  return {
    pageUrl,
    status,
    title: extractTitle(html),
    hasPasswordField,
    hasLoginForm,
    hasContactForm,
    hasPeopleHints,
    hasEmailExposed: exposedEmails.length > 0,
    exposedEmails,
    hasVendorHints,
    hasJobsHints,
    securityHeaders,
    notes,
  };
}

function isHtmlContentType(ct: string) {
  return (ct || "").toLowerCase().includes("text/html");
}

async function fetchHtml(url: string, timeoutMs: number) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        "user-agent": "XenotracePrototypeScanner/1.0 (+hackathon)",
        accept: "text/html,*/*",
      },
    });

    const ct = res.headers.get("content-type") || "";
    if (!isHtmlContentType(ct)) {
      return { res, html: "", skipped: true, reason: `Non-HTML content-type: ${ct}` };
    }

    const html = await res.text();
    return { res, html, skipped: false, reason: null as string | null };
  } finally {
    clearTimeout(t);
  }
}

/* -------------------------------------------------------------------------- */
/*                               CRAWLING LINKS                               */
/* -------------------------------------------------------------------------- */

function extractInternalLinks(baseOrigin: string, html: string, cap = 6) {
  const links = new Set<string>();
  const re = /href\s*=\s*["']([^"']+)["']/gi;

  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const raw = (m[1] || "").trim();
    if (!raw || raw.startsWith("#") || raw.startsWith("mailto:") || raw.startsWith("tel:")) continue;

    try {
      const abs = new URL(raw, baseOrigin).toString();
      const norm = normalizeUrl(abs);
      if (!norm.startsWith(baseOrigin)) continue;
      if (isBlocked(norm)) continue;

      const low = norm.toLowerCase();
      const pathOk = INTERNAL_PAGE_KEYWORDS.some((k) => low.includes(k));
      if (!pathOk) continue;

      links.add(norm);
      if (links.size >= cap) break;
    } catch {
      // ignore
    }
  }

  return [...links];
}

/* -------------------------------------------------------------------------- */
/*                             AGGREGATION (EVIDENCE)                          */
/* -------------------------------------------------------------------------- */

function aggregateSignals(site: string, pageSignals: any[]) {
  const emails = new Set<string>();
  const notes = new Set<string>();

  const pagesWithLogin: string[] = [];
  const pagesWithContact: string[] = [];
  const pagesWithPeople: string[] = [];
  const pagesWithVendor: string[] = [];
  const pagesWithJobs: string[] = [];
  const pagesMissingCSP: string[] = [];
  const pagesMissingHSTS: string[] = [];
  const pagesMissingXFO: string[] = [];

  for (const s of pageSignals) {
    (s.exposedEmails || []).forEach((e: string) => emails.add(e));
    (s.notes || []).forEach((n: string) => notes.add(n));

    if (s.hasLoginForm) pagesWithLogin.push(s.pageUrl);
    if (s.hasContactForm) pagesWithContact.push(s.pageUrl);
    if (s.hasPeopleHints) pagesWithPeople.push(s.pageUrl);
    if (s.hasVendorHints) pagesWithVendor.push(s.pageUrl);
    if (s.hasJobsHints) pagesWithJobs.push(s.pageUrl);

    if ((s.notes || []).includes("Missing CSP")) pagesMissingCSP.push(s.pageUrl);
    if ((s.notes || []).includes("Missing HSTS")) pagesMissingHSTS.push(s.pageUrl);
    if ((s.notes || []).includes("Missing X-Frame-Options")) pagesMissingXFO.push(s.pageUrl);
  }

  const exposedEmails = [...emails].slice(0, 25);

  return {
    site,
    pages_scanned: pageSignals.length,

    // high-level booleans for UI quick chips
    hasLoginSurface: pagesWithLogin.length > 0,
    hasContactSurface: pagesWithContact.length > 0,
    hasPeopleHints: pagesWithPeople.length > 0,
    hasVendorHints: pagesWithVendor.length > 0,
    hasJobsHints: pagesWithJobs.length > 0,

    exposedEmails,
    notes: [...notes],

    evidence: {
      pagesWithLogin: pagesWithLogin.slice(0, 8),
      pagesWithContact: pagesWithContact.slice(0, 8),
      pagesWithPeople: pagesWithPeople.slice(0, 8),
      pagesWithVendor: pagesWithVendor.slice(0, 8),
      pagesWithJobs: pagesWithJobs.slice(0, 8),

      missingHeaders: {
        CSP: pagesMissingCSP.slice(0, 8),
        HSTS: pagesMissingHSTS.slice(0, 8),
        XFO: pagesMissingXFO.slice(0, 8),
      },

      emailSamples: exposedEmails.slice(0, 10),
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                              OPENAI VERDICT                                */
/* -------------------------------------------------------------------------- */

let CACHED_OPENAI_MODEL: string | null = null;
const OPENAI_MODEL_CANDIDATES = ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o", "gpt-4.1"];

const OPENAI_SYSTEM = `
You are Xenotrace Risk Analysis AI.

You are given ONLY PUBLIC signals we collected by safely fetching a website (no exploitation).
Your job is to produce a NON-GENERIC, EVIDENCE-BASED risk summary.

IMPORTANT:
- Every claim must reference evidence (a URL, a count, or a detected signal).
- If there is not enough evidence, say so explicitly and lower confidence.
- No hacking, bypass, illegal steps, credential theft, or exploitation.

Return STRICT JSON ONLY with this schema:

{
  "risk_level": "low" | "medium" | "high",
  "honeypot_suitability": "low" | "medium" | "high",
  "confidence": number,           // 0..1 only
  "site_name": string,            // e.g. "LinkedIn"
  "host": string,                 // e.g. "linkedin.com"
  "findings": [
    {
      "title": string,
      "severity": "low" | "medium" | "high",
      "evidence": string[],        // URLs and short facts like "Missing CSP on /contact"
      "impact": string
    }
  ]
}

Rules for findings:
- 3 to 8 items
- Use concrete evidence from the payload: specific page URLs, header missing pages, email samples count, etc.
- Do NOT include "suggested surfaces".
`;

function safeJsonParse(text: string) {
  const s = text.indexOf("{");
  const e = text.lastIndexOf("}");
  if (s === -1 || e === -1 || e <= s) return null;
  const chunk = text.slice(s, e + 1);
  try {
    return JSON.parse(chunk);
  } catch {
    return null;
  }
}

function normalizeVerdict(v: any, site_name: string, host: string) {
  const out: any = v && typeof v === "object" ? { ...v } : {};

  const rl = String(out.risk_level || "unknown").toLowerCase();
  const hs = String(out.honeypot_suitability || "unknown").toLowerCase();
  out.risk_level = rl === "low" || rl === "medium" || rl === "high" ? rl : "unknown";
  out.honeypot_suitability = hs === "low" || hs === "medium" || hs === "high" ? hs : "unknown";

  out.confidence = clamp01(out.confidence);

  out.site_name = String(out.site_name || site_name);
  out.host = String(out.host || host);

  if (!Array.isArray(out.findings)) out.findings = [];
  out.findings = out.findings
    .map((f: any) => ({
      title: String(f?.title ?? "Finding"),
      severity: ["low", "medium", "high"].includes(String(f?.severity ?? "").toLowerCase())
        ? String(f.severity).toLowerCase()
        : "medium",
      evidence: Array.isArray(f?.evidence) ? f.evidence.map((x: any) => String(x)).slice(0, 6) : [],
      impact: String(f?.impact ?? ""),
    }))
    .slice(0, 8);

  // hard remove any old key
  delete out.recommended_honeypot_surface;

  return out;
}

async function callOpenAI(model: string, payload: any) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY");

  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: OPENAI_SYSTEM },
        { role: "user", content: JSON.stringify(payload) },
      ],
    }),
  });

  const raw = await resp.text();
  if (!resp.ok) throw new Error(`OpenAI error ${resp.status}: ${raw}`);

  const data = JSON.parse(raw);
  const text = data?.choices?.[0]?.message?.content ?? "";
  const parsed = safeJsonParse(text);
  if (!parsed) throw new Error("OpenAI returned non-JSON output");
  return parsed;
}

async function openaiVerdict(payload: any) {
  if (CACHED_OPENAI_MODEL) return callOpenAI(CACHED_OPENAI_MODEL, payload);

  let lastErr: any = null;
  for (const model of OPENAI_MODEL_CANDIDATES) {
    try {
      const out = await callOpenAI(model, payload);
      CACHED_OPENAI_MODEL = model;
      return out;
    } catch (e: any) {
      lastErr = e;
      continue;
    }
  }

  throw new Error(`No working OpenAI model. Last error: ${String(lastErr?.message ?? lastErr)}`);
}

/* -------------------------------------------------------------------------- */
/*                                   ROUTE                                    */
/* -------------------------------------------------------------------------- */

type AnalyzeRequest = {
  urls: string[];
  maxPages?: number; // number of "sites" from urls[]
  timeoutMs?: number;
  internalCap?: number;
  aiOptional?: boolean; // if AI fails, return a minimal heuristic structure
};

function heuristicAsFindings(agg: any, site_name: string, host: string) {
  const findings: any[] = [];

  const ev = agg?.evidence || {};
  const missing = ev?.missingHeaders || {};

  if (agg?.exposedEmails?.length) {
    findings.push({
      title: `Public emails exposed (${agg.exposedEmails.length})`,
      severity: "high",
      evidence: [
        `Email samples: ${String((ev.emailSamples || []).slice(0, 5).join(", ")) || "n/a"}`,
      ],
      impact: "Scammers can directly target finance/procurement/HR inboxes and impersonate vendors.",
    });
  }

  if ((ev.pagesWithPeople || []).length) {
    findings.push({
      title: "People/team surfaces detected",
      severity: "medium",
      evidence: (ev.pagesWithPeople || []).slice(0, 4),
      impact: "Public role/name pages enable impersonation (HR, procurement, management).",
    });
  }

  if ((ev.pagesWithVendor || []).length) {
    findings.push({
      title: "Vendor/procurement surfaces detected",
      severity: "high",
      evidence: (ev.pagesWithVendor || []).slice(0, 4),
      impact: "Vendor onboarding/payment workflows are common targets for invoice and bank-change fraud.",
    });
  }

  if ((ev.pagesWithLogin || []).length) {
    findings.push({
      title: "Login surface detected",
      severity: "medium",
      evidence: (ev.pagesWithLogin || []).slice(0, 4),
      impact: "Login pages attract credential phishing and fake portal lookalikes.",
    });
  }

  const missList: string[] = [];
  if ((missing.CSP || []).length) missList.push(`CSP missing on ${missing.CSP.length} page(s)`);
  if ((missing.HSTS || []).length) missList.push(`HSTS missing on ${missing.HSTS.length} page(s)`);
  if ((missing.XFO || []).length) missList.push(`XFO missing on ${missing.XFO.length} page(s)`);

  if (missList.length) {
    findings.push({
      title: "Basic security headers missing on some pages",
      severity: "low",
      evidence: [
        ...missList,
        ...(missing.CSP || []).slice(0, 2),
        ...(missing.HSTS || []).slice(0, 2),
        ...(missing.XFO || []).slice(0, 2),
      ].slice(0, 6),
      impact: "Not directly social-engineering, but increases general web hardening concerns.",
    });
  }

  // levels
  const risk_score =
    (agg?.exposedEmails?.length ? 3 : 0) +
    ((ev.pagesWithVendor || []).length ? 3 : 0) +
    ((ev.pagesWithPeople || []).length ? 2 : 0) +
    ((ev.pagesWithLogin || []).length ? 1 : 0) +
    ((ev.pagesWithContact || []).length ? 1 : 0);

  const risk_level = risk_score >= 6 ? "high" : risk_score >= 3 ? "medium" : "low";
  const honeypot_suitability = risk_score >= 6 ? "high" : risk_score >= 2 ? "medium" : "low";

  return normalizeVerdict(
    {
      risk_level,
      honeypot_suitability,
      confidence: 0.55,
      site_name,
      host,
      findings: findings.slice(0, 8),
      fallback: true,
    },
    site_name,
    host
  );
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as AnalyzeRequest | null;
  if (!body?.urls?.length) {
    return NextResponse.json({ ok: false, error: "Missing urls[]" }, { status: 400 });
  }

  const maxSites = Math.min(body.maxPages ?? 10, 30);
  const timeoutMs = Math.min(body.timeoutMs ?? 8000, 15000);
  const internalCap = Math.min(body.internalCap ?? 5, 8);
  const aiOptional = body.aiOptional ?? true;

  // URLs -> unique sites (origins)
  const siteSet = new Set<string>();
  for (const u of body.urls) {
    const o = originOf(u);
    if (!o) continue;
    if (isBlocked(o)) continue;
    siteSet.add(o);
    if (siteSet.size >= maxSites) break;
  }

  const sites = [...siteSet];
  const results: any[] = [];

  for (const site of sites) {
    const site_name = siteNameFromOrigin(site);
    const host = hostOf(site);

    try {
      const home = await fetchHtml(site, timeoutMs);
      if (home.skipped) {
        results.push({ site, site_name, host, skipped: true, reason: home.reason || "Skipped homepage (non-HTML)" });
        continue;
      }

      const pageSignals: any[] = [];
      pageSignals.push(extractSignals(site, home.res.status, home.html, home.res.headers));

      const internalLinks = extractInternalLinks(site, home.html, internalCap);
      for (const link of internalLinks) {
        try {
          const page = await fetchHtml(link, timeoutMs);
          if (page.skipped) continue;
          pageSignals.push(extractSignals(link, page.res.status, page.html, page.res.headers));
        } catch {
          // ignore
        }
      }

      const aggregated = aggregateSignals(site, pageSignals);

      let verdict: any;
      try {
        const ai = await openaiVerdict({
          site,
          site_name,
          host,
          aggregated_signals: aggregated,
          // keep pages lean but informative
          pages: pageSignals.map((p) => ({
            pageUrl: p.pageUrl,
            status: p.status,
            title: p.title,
            hasLoginForm: p.hasLoginForm,
            hasContactForm: p.hasContactForm,
            hasPeopleHints: p.hasPeopleHints,
            hasVendorHints: p.hasVendorHints,
            hasJobsHints: p.hasJobsHints,
            hasEmailExposed: p.hasEmailExposed,
            emailsCount: (p.exposedEmails || []).length,
            notes: p.notes,
          })),
        });

        verdict = normalizeVerdict(ai, site_name, host);
      } catch (e: any) {
        const errMsg = String(e?.message ?? e);
        verdict = aiOptional
          ? { ...heuristicAsFindings(aggregated, site_name, host), ai_error: errMsg }
          : { error: errMsg, site_name, host };
      }

      results.push({
        site,
        site_name,
        host,
        pages_scanned: pageSignals.length,
        internal_links: internalLinks,
        aggregated,
        verdict,
      });
    } catch (e: any) {
      results.push({ site, site_name, host, error: String(e?.message ?? e) });
    }
  }

  return NextResponse.json({ ok: true, scanned: results.length, results });
}
