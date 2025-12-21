import { NextRequest, NextResponse } from "next/server";

/**
 * Xenotrace: scan/discover
 * Goal: Return URLs that are actually useful for "employee scam exposure" analysis.
 *
 * Key upgrades vs your current version:
 * ✅ De-duplicates by SITE (origin) and prefers "site-level" pages (company/about/contact/team/careers/vendor/login)
 * ✅ Avoids personal LinkedIn profiles (/in/) by default (they aren't "site wide" + often block crawling)
 * ✅ Uses Serper knowledge graph + organic results + sitelinks (when present)
 * ✅ Stronger filters to avoid YouTube/PDF/blog spam
 * ✅ Optional strict=false for broader exploration
 */

type DiscoverRequest = {
  seedQuery?: string;
  country?: string; // e.g. "in"
  maxUrls?: number; // total returned urls (final)
  strict?: boolean; // default true
  maxSites?: number; // cap unique origins
  preferCompanyPages?: boolean; // default true: prefer /company /about /contact etc
};

// Hard block obviously irrelevant / noisy sources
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

const BLOCKED_EXTENSIONS = [
  ".pdf",
  ".ppt",
  ".pptx",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".zip",
  ".rar",
];

const ALLOWED_DOMAIN_HINTS = [
  // pro networks / business directories
  "linkedin.com",
  // job portals
  "indeed.",
  "naukri.",
  "monster.",
  "glassdoor.",
  "hirist.",
  "cutshort.",
  // vendor/supplier/portal-ish domains
  "supplier",
  "vendor",
  "procure",
  "procurement",
  "purchase",
  "portal",
  "onboarding",
  "registration",
  "login",
  "careers",
  "jobs",
];

// We prefer these paths because your analyzer is SITE-level (origin + internal crawl)
const PREFERRED_PATH_SIGNALS = [
  "/company/",
  "/about",
  "/contact",
  "/team",
  "/people",
  "/leadership",
  "/directory",
  "/staff",
  "/careers",
  "/jobs",
  "/recruit",
  "/vendor",
  "/supplier",
  "/procurement",
  "/purchase",
  "/accounts-payable",
  "/finance",
  "/portal",
  "/onboarding",
  "/registration",
  "/signup",
  "/login",
];

function normalizeUrl(u: string) {
  try {
    const url = new URL(u);
    url.hash = "";
    // normalize trailing slash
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

function hasBlockedExtension(u: string) {
  const lower = u.toLowerCase();
  return BLOCKED_EXTENSIONS.some((ext) => lower.includes(ext));
}

function isBlockedDomain(u: string) {
  const lower = u.toLowerCase();
  return BLOCKED_DOMAINS.some((d) => lower.includes(d));
}

// Avoid personal LinkedIn profiles by default (your analyzer wants "site-level")
function isLikelyPersonalProfile(u: string) {
  const lower = u.toLowerCase();
  // LinkedIn personal: /in/...
  if (lower.includes("linkedin.com/in/")) return true;
  // Some job portals user profiles too (very noisy)
  if (lower.includes("/users/") || lower.includes("/profile/")) return true;
  return false;
}

function scoreUrl(u: string, preferCompanyPages: boolean) {
  const lower = u.toLowerCase();
  let score = 0;

  // Prefer site-level surfaces
  if (preferCompanyPages && PREFERRED_PATH_SIGNALS.some((p) => lower.includes(p))) score += 6;

  // Vendor/procurement surfaces are very relevant
  if (["vendor", "supplier", "procure", "procurement", "accounts-payable", "finance"].some((k) => lower.includes(k)))
    score += 4;

  // Contact/team/careers are identity-harvest surfaces
  if (["contact", "team", "leadership", "people", "directory", "careers", "jobs"].some((k) => lower.includes(k)))
    score += 3;

  // Penalize personal profiles
  if (isLikelyPersonalProfile(lower)) score -= 6;

  // Slightly prefer HTTPS
  if (lower.startsWith("https://")) score += 1;

  return score;
}

function looksRelevant(u: string, strict: boolean) {
  const lower = u.toLowerCase();

  if (!lower.startsWith("http")) return false;
  if (isBlockedDomain(lower)) return false;
  if (hasBlockedExtension(lower)) return false;

  if (!strict) return true;

  // strict: needs domain hints OR preferred path hints
  const domainOk = ALLOWED_DOMAIN_HINTS.some((h) => lower.includes(h));
  const pathOk = PREFERRED_PATH_SIGNALS.some((k) => lower.includes(k));

  // Require at least one strong signal
  return domainOk || pathOk;
}

async function serperSearch(q: string, country?: string) {
  const key = process.env.SERPER_API_KEY;
  if (!key) throw new Error("Missing SERPER_API_KEY");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload: any = { q, num: 10 };
  if (country) payload.gl = country;

  const res = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "X-API-KEY": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Serper error ${res.status}: ${t}`);
  }

  return res.json();
}

function pushCandidate(
  candidates: { url: string; score: number; q: string }[],
  url: string,
  score: number,
  q: string
) {
  const norm = normalizeUrl(url);
  if (!norm.startsWith("http")) return;
  candidates.push({ url: norm, score, q });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as DiscoverRequest;

  const seed = (body.seedQuery || "").trim();
  const country = (body.country || "in").trim();
  const strict = body.strict ?? true;
  const maxUrls = Math.min(body.maxUrls ?? 25, 50);
  const maxSites = Math.min(body.maxSites ?? 12, 30);
  const preferCompanyPages = body.preferCompanyPages ?? true;

  /**
   * Strategy:
   * - Don’t just pull random links; pull links that are likely to be:
   *   company/about/contact/team/careers/vendor/login.
   * - Minimize LinkedIn personal profiles.
   * - Give your analyzer "site-level" targets (origins) it can crawl.
   */
  const queries = seed
    ? [
        // SITE LEVEL ORG PAGES
        `${seed} ("contact" OR "team" OR "leadership" OR "people" OR "careers")`,
        `${seed} ("vendor portal" OR "supplier portal" OR procurement) (login OR registration)`,
        `${seed} ("accounts payable" OR finance OR procurement) (email OR contact)`,
        // TARGET: companies on LinkedIn (not /in/)
        `${seed} site:linkedin.com/company`,
        // optionally include job portals (often useful but noisy)
        `${seed} site:indeed.com/company`,
        `${seed} site:glassdoor.com Overview`,
        `${seed} site:naukri.com "Company Profile"`,
      ]
    : [
        // Default MSME-ish exposure surfaces (India context)
        `"procurement" OR "accounts payable" "contact"`,
        `"vendor portal" OR "supplier portal" (login OR registration)`,
        `"supplier registration" portal (login OR signup OR registration)`,
        `"accounts payable" email contact`,
        `"procurement" email contact`,
        // company pages on linkedin (not personal profiles)
        `site:linkedin.com/company procurement OR finance OR vendor`,
      ];

  const candidates: { url: string; score: number; q: string }[] = [];
  const debugRejected: { url: string; reason: string }[] = [];

  for (const q of queries) {
    const data = await serperSearch(q, country);

    // 1) Knowledge graph / panel website (often the real official domain)
    const kgWebsite = data?.knowledgeGraph?.website;
    if (typeof kgWebsite === "string") {
      const norm = normalizeUrl(kgWebsite);
      if (!isBlockedDomain(norm) && !hasBlockedExtension(norm)) {
        pushCandidate(candidates, norm, 9, q);
      }
    }

    // 2) Organic results
    const organic = Array.isArray(data?.organic) ? data.organic : [];
    for (const r of organic) {
      const link = r?.link;
      if (typeof link !== "string") continue;

      const normalized = normalizeUrl(link);

      if (isBlockedDomain(normalized)) {
        debugRejected.push({ url: normalized, reason: "blocked_domain" });
        continue;
      }
      if (hasBlockedExtension(normalized)) {
        debugRejected.push({ url: normalized, reason: "blocked_extension" });
        continue;
      }
      if (!looksRelevant(normalized, strict)) {
        debugRejected.push({ url: normalized, reason: "not_relevant_strict_filter" });
        continue;
      }
      // Avoid personal profiles by default because analyzer needs site-level
      if (preferCompanyPages && isLikelyPersonalProfile(normalized)) {
        debugRejected.push({ url: normalized, reason: "personal_profile_filtered" });
        continue;
      }

      pushCandidate(candidates, normalized, scoreUrl(normalized, preferCompanyPages), q);

      // 3) Sitelinks (if present) — often contain /about /contact /careers
      const sitelinks = r?.sitelinks?.inline;
      if (Array.isArray(sitelinks)) {
        for (const s of sitelinks) {
          const sl = s?.link;
          if (typeof sl !== "string") continue;

          const slNorm = normalizeUrl(sl);
          if (isBlockedDomain(slNorm) || hasBlockedExtension(slNorm)) continue;
          if (!looksRelevant(slNorm, strict)) continue;
          if (preferCompanyPages && isLikelyPersonalProfile(slNorm)) continue;

          pushCandidate(candidates, slNorm, scoreUrl(slNorm, preferCompanyPages) + 2, q);
        }
      }
    }
  }

  // Sort candidates by score desc, then dedupe by origin first (site-level),
  // then return best URLs per site.
  candidates.sort((a, b) => b.score - a.score);

  const chosenSites = new Set<string>();
  const chosenUrls: string[] = [];
  const chosenBySite: Record<string, string[]> = {};

  for (const c of candidates) {
    const o = originOf(c.url);
    if (!o) continue;
    if (isBlockedDomain(o)) continue;

    // cap unique sites
    if (!chosenSites.has(o) && chosenSites.size >= maxSites) continue;

    // prefer a few good URLs per site, but keep total maxUrls
    if (!chosenSites.has(o)) chosenSites.add(o);

    if (!chosenBySite[o]) chosenBySite[o] = [];
    if (!chosenBySite[o].includes(c.url)) chosenBySite[o].push(c.url);

    // flatten with a "maxUrls" global cap
    // we add only the first 2 URLs per site to keep things site-level
    if (chosenBySite[o].length <= 2 && !chosenUrls.includes(c.url)) {
      chosenUrls.push(c.url);
    }

    if (chosenUrls.length >= maxUrls) break;
  }

  return NextResponse.json({
    ok: true,
    seedQuery: seed || null,
    strict,
    country,
    preferCompanyPages,
    queries,
    // these are the URLs you'll pass into /scan/analyze
    urls: chosenUrls,
    // useful for debugging
    sites: [...chosenSites],
    urlsBySite: chosenBySite,
    rejectedSample: debugRejected.slice(0, 25),
  });
}
