"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useTheme } from "../theme-context";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { apiFetch } from "../../../lib/apiClient";

/* ------------------------------------------------------------------ */
/* Types expected from /api/profile */
/* ------------------------------------------------------------------ */

type Membership = { role: string; access: string };

type SafetyControls = {
  noRealHrNames: boolean;
  syntheticPhonesOnly: boolean;
  noLinkedinDirectMatch: boolean;
};

type SecuritySnapshot = {
  lastLoginAt?: string | number;
  lastIp?: string;
  lastLocation?: string;   // ✅ string (matches snapshot route + profile route)
  lastDevice?: string;     // ✅ string
  lastBrowser?: string;    // ✅ string
  lastPlatform?: string;   // ✅ string
  riskLevel?: string;
  riskReason?: string;
};

type ProfileUser = {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  whatsapp?: string;
  photoURL?: string;
  timezone: string;
  language?: string;
  theme?: "light" | "dark" | "system";
  workspaceId: string;
};

type ProfileResponse = {
  user: ProfileUser;
  membership: Membership;
  safetyControls: SafetyControls;
  securitySnapshot: SecuritySnapshot | null;
  workspace?: { name?: string };
};

/* ------------------------------------------------------------------ */
/* Helpers */
/* ------------------------------------------------------------------ */

function maskIp(ip?: string) {
  if (!ip) return "—";
  const parts = ip.split(".");
  if (parts.length === 4) return `${parts[0]}.***.***.${parts[3]}`;
  if (ip.includes(":")) {
    const chunks = ip.split(":").filter(Boolean);
    if (chunks.length >= 2) return `${chunks[0]}:****:****:${chunks[chunks.length - 1]}`;
  }
  return ip;
}

function formatWhen(v?: string | number) {
  if (!v) return "—";
  const d = typeof v === "number" ? new Date(v) : new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

function locationLabel(loc?: string) {
  return loc && loc.trim() ? loc : "—";
}

function deviceLabel(snap?: SecuritySnapshot | null) {
  if (!snap) return "—";

  // Prefer lastDevice, otherwise compose from platform+browser
  if (snap.lastDevice && snap.lastDevice.trim()) return snap.lastDevice;

  const bits = [snap.lastPlatform, snap.lastBrowser].filter((x) => typeof x === "string" && x.trim());
  return bits.length ? bits.join(" • ") : "—";
}

function errMsg(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback;
}

/* ------------------------------------------------------------------ */
/* Page */
/* ------------------------------------------------------------------ */

export default function ProfilePage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const pageBg = isDark ? "bg-[#05070F] text-slate-50" : "bg-slate-50 text-slate-900";
  const cardBg = isDark ? "bg-white/5 border-white/10" : "bg-white border-slate-200";
  const subtle = isDark ? "text-slate-400" : "text-slate-500";
  const subText = isDark ? "text-slate-300/85" : "text-slate-600";

  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState<string | null>(null);

  const [form, setForm] = useState({
    displayName: "",
    phone: "",
    whatsapp: "",
    timezone: "Asia/Kolkata",
    language: "en",
  });

  // Load profile ONLY after Firebase Auth is ready
  useEffect(() => {
    let alive = true;
    const auth = getAuth();

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!alive) return;

      if (!user) {
        setLoading(false);
        setLoadErr("Not authenticated. Redirecting to login…");
        router.replace("/login");
        return;
      }

      setLoading(true);
      setLoadErr(null);

      try {
        // ✅ apiFetch returns JSON directly
        const full = await apiFetch<ProfileResponse>("/api/profile", { method: "GET" });
        if (!alive) return;

        setData(full);
        setForm({
          displayName: full.user?.displayName ?? "",
          phone: full.user?.phone ?? "",
          whatsapp: full.user?.whatsapp ?? "",
          timezone: full.user?.timezone ?? "Asia/Kolkata",
          language: full.user?.language ?? "en",
        });
      } catch (e: unknown) {
        if (!alive) return;
        setLoadErr(errMsg(e, "Unable to load profile"));
      } finally {
        if (alive) setLoading(false);
      }
    });

    return () => {
      alive = false;
      unsub();
    };
  }, [router]);

  const initials = useMemo(() => {
    const name = form.displayName?.trim() || data?.user?.displayName?.trim() || "";
    const parts = name.split(" ").filter(Boolean);
    const a = parts[0]?.[0]?.toUpperCase() || "U";
    const b = parts.length > 1 ? parts[parts.length - 1]?.[0]?.toUpperCase() : "";
    return `${a}${b}`.slice(0, 2);
  }, [form.displayName, data?.user?.displayName]);

  const dirty = useMemo(() => {
    if (!data) return false;
    return (
      (form.displayName ?? "") !== (data.user.displayName ?? "") ||
      (form.phone ?? "") !== (data.user.phone ?? "") ||
      (form.whatsapp ?? "") !== (data.user.whatsapp ?? "") ||
      (form.timezone ?? "") !== (data.user.timezone ?? "") ||
      (form.language ?? "") !== (data.user.language ?? "en")
    );
  }, [form, data]);

  const canSave = !loading && !!data && dirty && !saving;

  async function onSave() {
    if (!data) return;

    setSaving(true);
    setSaveErr(null);
    setSaveOk(null);

    try {
      if (!form.displayName.trim()) throw new Error("Display name is required.");
      if (form.phone && form.phone.trim().length > 0 && form.phone.trim().length < 8) {
        throw new Error("Phone looks too short.");
      }

      // ✅ PATCH (apiFetch throws if not ok)
      await apiFetch<{ ok: boolean }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: form.displayName.trim(),
          phone: form.phone.trim(),
          whatsapp: form.whatsapp.trim(),
          timezone: form.timezone.trim(),
          language: form.language.trim(),
        }),
      });

      // ✅ Refresh
      const refreshed = await apiFetch<ProfileResponse>("/api/profile", { method: "GET" });
      setData(refreshed);

      setSaveOk("Saved successfully.");
      window.setTimeout(() => setSaveOk(null), 2500);
    } catch (e: unknown) {
      setSaveErr(errMsg(e, "Save failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`min-h-[calc(100vh-0px)] ${pageBg}`}>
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

      {/* header */}
      <div
        className="sticky top-0 z-20 border-b backdrop-blur"
        style={{
          borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(148,163,184,0.35)",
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
              <div className="text-sm font-semibold leading-none">Profile</div>
              <div className={`text-[11px] ${subtle}`}>
                {loading
                  ? "Loading your profile…"
                  : loadErr
                  ? "Couldn’t load profile"
                  : "Personal details • Security snapshot • Workspace safety controls"}
              </div>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {saveOk ? (
              <span className={isDark ? "text-[12px] text-emerald-300" : "text-[12px] text-emerald-700"}>
                {saveOk}
              </span>
            ) : saveErr ? (
              <span className={isDark ? "text-[12px] text-rose-300" : "text-[12px] text-rose-700"}>
                {saveErr}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {loadErr ? (
          <div className={`rounded-3xl border p-5 ${cardBg}`}>
            <div className="text-sm font-semibold">Profile unavailable</div>
            <div className={`mt-1 text-[12px] ${subText}`}>{loadErr}</div>
            <div className="mt-4">
              <button
                onClick={() => window.location.reload()}
                className={
                  isDark
                    ? "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    : "rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                }
              >
                Reload
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
            {/* Left: Profile card */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className={`rounded-3xl border p-5 sm:p-6 ${cardBg}`}
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-base font-semibold text-sky-400">
                  {initials}
                </div>

                <div className="flex-1">
                  <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                    {loading ? "…" : form.displayName || "Unnamed user"}
                  </h1>

                  <p className={`mt-1 text-[12px] ${subText}`}>
                    {data?.membership?.role ? `${data.membership.role} · ` : ""}
                    {data?.workspace?.name ? data.workspace.name : "Workspace"}
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <InfoRow label="Role" value={data?.membership?.role || "—"} dark={isDark} />
                    <InfoRow label="Access" value={data?.membership?.access || "—"} dark={isDark} />
                    <InfoRow label="Email" value={data?.user?.email || "—"} dark={isDark} />
                    <InfoRow label="Workspace ID" value={data?.user?.workspaceId || "—"} dark={isDark} />
                  </div>
                </div>
              </div>

              {/* Editable form */}
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <Field
                  dark={isDark}
                  label="Display name"
                  value={form.displayName}
                  placeholder="Your name"
                  disabled={loading || saving}
                  onChange={(v) => setForm((p) => ({ ...p, displayName: v }))}
                />
                <Field
                  dark={isDark}
                  label="Phone"
                  value={form.phone}
                  placeholder="+91…"
                  disabled={loading || saving}
                  onChange={(v) => setForm((p) => ({ ...p, phone: v }))}
                />
                <Field
                  dark={isDark}
                  label="WhatsApp (optional)"
                  value={form.whatsapp}
                  placeholder="+91…"
                  disabled={loading || saving}
                  onChange={(v) => setForm((p) => ({ ...p, whatsapp: v }))}
                />
                <Field
                  dark={isDark}
                  label="Timezone"
                  value={form.timezone}
                  placeholder="Asia/Kolkata"
                  disabled={loading || saving}
                  onChange={(v) => setForm((p) => ({ ...p, timezone: v }))}
                />
                <Field
                  dark={isDark}
                  label="Language"
                  value={form.language}
                  placeholder="en"
                  disabled={loading || saving}
                  onChange={(v) => setForm((p) => ({ ...p, language: v }))}
                />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <button
                  onClick={onSave}
                  disabled={!canSave}
                  className={
                    !canSave
                      ? isDark
                        ? "cursor-not-allowed rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-400"
                        : "cursor-not-allowed rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-400"
                      : isDark
                      ? "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                      : "rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  }
                  type="button"
                >
                  {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
                </button>

                <Link
                  href="/app"
                  className="rounded-full bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-sky-500/25 hover:bg-sky-400"
                >
                  Continue →
                </Link>

                {dirty ? (
                  <span className={isDark ? "text-[11px] text-slate-400" : "text-[11px] text-slate-500"}>
                    Unsaved changes
                  </span>
                ) : null}
              </div>
            </motion.section>

            {/* Right: Security + safety controls */}
            <motion.aside
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05, ease: "easeOut" }}
              className="space-y-6"
            >
              <div className={`rounded-3xl border p-5 ${cardBg}`}>
                <h2 className="text-sm font-semibold">Security snapshot</h2>
                <p className={`mt-1 text-[12px] ${subText}`}>
                  Last login signals captured for account protection.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  <StatPill label="Last login" value={formatWhen(data?.securitySnapshot?.lastLoginAt)} dark={isDark} />
                  <StatPill label="IP address" value={maskIp(data?.securitySnapshot?.lastIp)} dark={isDark} />
                  <StatPill label="Location" value={locationLabel(data?.securitySnapshot?.lastLocation)} dark={isDark} />
                  <StatPill label="Device" value={deviceLabel(data?.securitySnapshot)} dark={isDark} />
                  <StatPill label="Risk" value={data?.securitySnapshot?.riskLevel ?? "—"} dark={isDark} />
                </div>

                {data?.securitySnapshot?.riskReason ? (
                  <div className={isDark ? "mt-3 text-[12px] text-slate-300/85" : "mt-3 text-[12px] text-slate-600"}>
                    {data.securitySnapshot.riskReason}
                  </div>
                ) : null}
              </div>

              <div className={`rounded-3xl border p-5 ${cardBg}`}>
                <h2 className="text-sm font-semibold">Safety controls</h2>
                <p className={`mt-1 text-[12px] ${subText}`}>Workspace policies (managed in Company Settings).</p>

                <div className="mt-4 space-y-2 text-[12px]">
                  <Badge text="No real names from HR lists" enabled={!!data?.safetyControls?.noRealHrNames} dark={isDark} />
                  <Badge text="Synthetic phone ranges only" enabled={!!data?.safetyControls?.syntheticPhonesOnly} dark={isDark} />
                  <Badge text="No direct matching of LinkedIn URLs" enabled={!!data?.safetyControls?.noLinkedinDirectMatch} dark={isDark} />
                </div>

                <div className="mt-4">
                  <Link
                    href="/app/company"
                    className={
                      isDark
                        ? "inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                        : "inline-flex rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    }
                  >
                    Manage in Company Settings →
                  </Link>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* UI Bits */
/* ------------------------------------------------------------------ */

function Field({
  label,
  value,
  placeholder,
  disabled,
  onChange,
  dark,
}: {
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (v: string) => void;
  dark: boolean;
}) {
  return (
    <div
      className={
        dark
          ? "rounded-2xl border border-white/10 bg-white/5 px-3 py-2"
          : "rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2"
      }
    >
      <div className={dark ? "text-[10px] text-slate-400" : "text-[10px] text-slate-500"}>{label}</div>
      <input
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={
          dark
            ? "mt-1 w-full bg-transparent text-[12px] text-slate-200 outline-none placeholder:text-slate-500"
            : "mt-1 w-full bg-transparent text-[12px] text-slate-800 outline-none placeholder:text-slate-400"
        }
      />
    </div>
  );
}

function InfoRow({ label, value, dark }: { label: string; value: string; dark: boolean }) {
  return (
    <div
      className={
        dark
          ? "rounded-2xl border border-white/10 bg-white/5 px-3 py-2"
          : "rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2"
      }
    >
      <div className={dark ? "text-[10px] text-slate-400" : "text-[10px] text-slate-500"}>{label}</div>
      <div className={dark ? "text-[12px] text-slate-200" : "text-[12px] text-slate-800"}>{value}</div>
    </div>
  );
}

function StatPill({ label, value, dark }: { label: string; value: string; dark: boolean }) {
  return (
    <div
      className={
        dark
          ? "rounded-2xl border border-white/10 bg-black/20 px-3 py-2"
          : "rounded-2xl border border-slate-200 bg-white px-3 py-2"
      }
    >
      <div className={dark ? "text-[10px] text-slate-400" : "text-[10px] text-slate-500"}>{label}</div>
      <div className={dark ? "text-[12px] text-slate-200" : "text-[12px] text-slate-800"}>{value}</div>
    </div>
  );
}

function Badge({ text, enabled, dark }: { text: string; enabled: boolean; dark: boolean }) {
  return (
    <div
      className={
        dark
          ? "inline-flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[12px] text-slate-200"
          : "inline-flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-700"
      }
    >
      <span className={enabled ? "text-emerald-400" : "text-slate-500"}>{enabled ? "✓" : "—"}</span>
      <span className={enabled ? "" : dark ? "text-slate-400" : "text-slate-500"}>{text}</span>
    </div>
  );
}
