// lib/apiClient.ts
import { getAuth } from "firebase/auth";

/**
 * Allows passing a plain object as `body` and we JSON.stringify automatically.
 * Also supports FormData (keeps it as-is and does NOT set Content-Type).
 */
export type ApiFetchOptions = Omit<RequestInit, "body"> & {
  /**
   * Body can be:
   * - object  -> JSON.stringify
   * - string/Blob/FormData/etc -> sent as-is
   */
  body?: unknown;

  /**
   * If true, retries once after forcing a fresh token when server returns 401.
   * Default: true
   */
  retryOn401?: boolean;

  /**
   * If true, return raw Response instead of parsed JSON.
   * Default: false
   */
  raw?: boolean;
};

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

function isBodyInit(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body) ||
    body instanceof URLSearchParams
  );
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

async function parseResponse(res: Response) {
  const contentType = res.headers.get("content-type") || "";
  const rawText = await res.text();
  const isJson = contentType.includes("application/json");

  if (isJson) {
    try {
      const data = rawText ? JSON.parse(rawText) : null;
      return { data, rawText, isJson: true };
    } catch {
      return { data: null, rawText, isJson: true };
    }
  }

  return { data: null, rawText, isJson: false };
}

/**
 * Client-side fetch wrapper that attaches Firebase ID token:
 * Authorization: Bearer <token>
 *
 * ✅ Returns parsed JSON by default (NOT Response).
 * ✅ Throws readable errors if server returns HTML (like "<!DOCTYPE ...").
 * ✅ Accepts object bodies and JSON.stringifys them.
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  // ✅ IMPORTANT: pull `body` OUT so it never leaks into fetch init as `unknown`
  const { retryOn401 = true, raw = false, body, ...init } = options;

  const auth = getAuth();
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Not authenticated. Please login again.");
  }

  const headers = new Headers(init.headers);

  // Always prefer JSON responses from our API routes
  if (!headers.has("Accept")) headers.set("Accept", "application/json");

  // Build body correctly:
  // - FormData => as-is, do NOT set content-type
  // - BodyInit (string/blob/etc) => as-is
  // - Plain object => JSON.stringify + set content-type if missing
  let bodyToSend: BodyInit | undefined = undefined;

  const hasBody = body !== undefined && body !== null;
  if (hasBody) {
    if (isFormData(body)) {
      bodyToSend = body;
      // Let browser set multipart boundary
      if (headers.has("Content-Type")) headers.delete("Content-Type");
    } else if (isBodyInit(body)) {
      bodyToSend = body;
      // caller can set Content-Type manually if needed
    } else if (isPlainObject(body)) {
      bodyToSend = JSON.stringify(body);
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    } else {
      // fallback: attempt JSON stringify for unknown types
      bodyToSend = JSON.stringify(body);
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    }
  }

  // Attach token
  const token = await user.getIdToken();
  headers.set("Authorization", `Bearer ${token}`);

  const doFetch = (h: Headers) =>
    fetch(url, {
      ...init,
      headers: h,
      ...(hasBody ? { body: bodyToSend } : {}),
    });

  let res = await doFetch(headers);

  // Retry once with a fresh token if unauthorized
  if (res.status === 401 && retryOn401) {
    const freshToken = await user.getIdToken(true);
    const retryHeaders = new Headers(headers);
    retryHeaders.set("Authorization", `Bearer ${freshToken}`);
    res = await doFetch(retryHeaders);
  }

  // If caller wants raw Response
  if (raw) return res as unknown as T;

  const { data, rawText, isJson } = await parseResponse(res);

  if (!res.ok) {
    // If API returned JSON error shape: { error: "..." }
    if (isJson && data && typeof data === "object" && "error" in data) {
      const errObj = data as { error?: unknown };
      throw new Error(typeof errObj.error === "string" ? errObj.error : "API error");
    }

    // If it returned HTML or plain text, surface it cleanly
    const snippet = (rawText || "").slice(0, 220);
    throw new Error(
      `API ${res.status} ${res.statusText} at ${url}. ` +
        (isJson ? `Invalid/empty JSON. ` : `Non-JSON response. `) +
        (snippet ? `Body: ${snippet}` : "")
    );
  }

  // Successful response must be JSON for our API routes
  if (!isJson) {
    const snippet = (rawText || "").slice(0, 220);
    throw new Error(
      `Expected JSON from ${url} but got non-JSON response. ` +
        (snippet ? `Body: ${snippet}` : "")
    );
  }

  return data as T;
}

/**
 * ✅ Call once per browser session to write:
 * users/{uid}/securitySnapshot/current
 *
 * This prevents spamming Firestore on every route change.
 */
export async function postSecuritySnapshotOnce() {
  if (typeof window === "undefined") return;

  const key = "xeno_security_snapshot_done";
  if (sessionStorage.getItem(key) === "1") return;

  try {
    const out = await apiFetch<{ ok?: boolean }>("/api/security/snapshot", {
      method: "POST",
    });

    if (out?.ok) sessionStorage.setItem(key, "1");
  } catch {
    // ignore - don't block UI
  }
}
