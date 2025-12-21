"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Moon, Sun, User, Shield, Bell, Globe, Mail } from "lucide-react";
import { useTheme } from "../theme-context";

import {
  onAuthStateChanged,
  signOut,
  type User as FirebaseUser,
  sendEmailVerification,
} from "firebase/auth";
import {
  RecaptchaVerifier,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  multiFactor,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { apiFetch } from "@/lib/apiClient";
import { useRouter } from "next/navigation";

/* -------------------------------------------------------------------------- */
/*                               SETTINGS PAGE                                */
/* -------------------------------------------------------------------------- */

type NotificationSettings = {
  email: boolean;
  securityAlerts: boolean;
  dailySummary: boolean;
  productUpdates?: boolean;
};

type ProfileUserShape = {
  uid?: string;
  displayName?: string;
  email?: string;
  role?: string;
  profile?: { name?: string };
  notificationSettings?: Partial<NotificationSettings>;
};

type ProfileResponse = {
  user: ProfileUserShape;
  membership?: { role?: string; access?: string };
  safetyControls?: unknown;
  securitySnapshot?: unknown;
};

export default function SettingsPage() {
  const router = useRouter();

  // ✅ keep theme behavior exactly as-is
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<ProfileUserShape | null>(null);

  // Email verification UI state
  const [emailVerified, setEmailVerified] = useState<boolean>(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  // Notifications
  const [notif, setNotif] = useState<NotificationSettings>({
    email: true,
    securityAlerts: true,
    dailySummary: false,
    productUpdates: false,
  });
  const [notifSaving, setNotifSaving] = useState<null | "saving" | "saved" | "error">(null);

  // 2FA status + flow
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [twoFaPanelOpen, setTwoFaPanelOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [twoFaStep, setTwoFaStep] = useState<"idle" | "code_sent" | "enrolling">("idle");
  const [twoFaError, setTwoFaError] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [twoFaBusy, setTwoFaBusy] = useState(false);

  // Delete workspace
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // reCAPTCHA
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const displayName = useMemo(() => {
    return (
      me?.profile?.name ||
      me?.displayName ||
      auth.currentUser?.displayName ||
      "Workspace owner"
    );
  }, [me]);

  const displayEmail = useMemo(() => {
    return me?.email || auth.currentUser?.email || "—";
  }, [me]);

  const displayRole = useMemo(() => {
    return me?.role || "Workspace owner";
  }, [me]);

  /* ------------------------------ load profile ----------------------------- */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }

      try {
        setLoading(true);

        // Always reload once to get fresh emailVerified status
        await user.reload().catch(() => {});
        setEmailVerified(Boolean(user.emailVerified));

        // ✅ GET /api/profile returns { user: {...}, membership, ... }
        const data = await apiFetch<ProfileResponse>("/api/profile", { method: "GET" });
        setMe(data.user);

        // ✅ hydrate notification settings (defaults preserved)
        const ns = data.user?.notificationSettings ?? {};
        setNotif((prev) => ({
          email: typeof ns.email === "boolean" ? ns.email : prev.email,
          securityAlerts:
            typeof ns.securityAlerts === "boolean" ? ns.securityAlerts : prev.securityAlerts,
          dailySummary:
            typeof ns.dailySummary === "boolean" ? ns.dailySummary : prev.dailySummary,
          productUpdates:
            typeof ns.productUpdates === "boolean" ? ns.productUpdates : prev.productUpdates,
        }));

        // ✅ MFA status
        const enrolled = multiFactor(user).enrolledFactors ?? [];
        setTwoFaEnabled(enrolled.length > 0);
      } catch {
        setMe(null);

        // still compute MFA status from auth
        const enrolled = multiFactor(user).enrolledFactors ?? [];
        setTwoFaEnabled(enrolled.length > 0);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, [router]);

  /* ---------------------------- init recaptcha ---------------------------- */
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    if (recaptchaRef.current) return;

    const el = document.getElementById("xeno-recaptcha");
    if (!el) return;

    try {
      recaptchaRef.current = new RecaptchaVerifier(auth, "xeno-recaptcha", {
        size: "invisible",
      });
    } catch {
      // ignore; can be recreated when panel opens
    }
  }, [loading, twoFaPanelOpen]);

  /* ----------------------- email verification actions ---------------------- */
  async function resendVerificationEmail() {
    const user = auth.currentUser as FirebaseUser | null;
    if (!user) return;

    setVerifyMsg(null);
    setVerifyBusy(true);

    try {
      // Optional: set your post-verify redirect URL
      // Must be an authorized domain in Firebase Auth settings.
      await sendEmailVerification(user, {
        url: "http://localhost:3000/app/settings",
        handleCodeInApp: false,
      });

      setVerifyMsg("Verification email sent. Check inbox/spam.");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setVerifyMsg(e?.message || "Failed to send verification email.");
    } finally {
      setVerifyBusy(false);
    }
  }

  async function refreshEmailVerified() {
    const user = auth.currentUser as FirebaseUser | null;
    if (!user) return;

    setVerifyBusy(true);
    setVerifyMsg(null);

    try {
      await user.reload();
      setEmailVerified(Boolean(user.emailVerified));
      setVerifyMsg(user.emailVerified ? "Email verified ✅" : "Not verified yet.");
    } catch {
      setVerifyMsg("Could not refresh status.");
    } finally {
      setVerifyBusy(false);
    }
  }

  /* ------------------------- save notifications (PATCH) ------------------------- */
  async function saveNotifications(next: NotificationSettings) {
    setNotif(next);
    setNotifSaving("saving");

    try {
      await apiFetch("/api/profile", {
        method: "PATCH",
        // apiFetch should stringify in apiClient; if your apiClient doesn't,
        // change it there. This works with the updated apiClient we discussed.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        body: { notificationSettings: next } as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);

      setNotifSaving("saved");
      window.setTimeout(() => setNotifSaving(null), 900);
    } catch {
      setNotifSaving("error");
      window.setTimeout(() => setNotifSaving(null), 1200);
    }
  }

  /* ---------------------------- 2FA: enable flow --------------------------- */
  async function ensureRecaptcha() {
    if (recaptchaRef.current) return recaptchaRef.current;

    const el = document.getElementById("xeno-recaptcha");
    if (!el) throw new Error("reCAPTCHA container missing.");

    recaptchaRef.current = new RecaptchaVerifier(auth, "xeno-recaptcha", {
      size: "invisible",
    });

    return recaptchaRef.current;
  }

  async function send2faCode() {
    setTwoFaError(null);

    const user = auth.currentUser as FirebaseUser | null;
    if (!user) return setTwoFaError("Not signed in.");

    // MFA requires email verified (Firebase enforces this)
    if (!user.emailVerified) {
      return setTwoFaError("Verify your email first to enable 2FA.");
    }

    if (!phone.trim() || !phone.startsWith("+")) {
      return setTwoFaError("Enter phone in E.164 format, like +91XXXXXXXXXX.");
    }

    try {
      setTwoFaBusy(true);

      const mfaSession = await multiFactor(user).getSession();
      const verifier = await ensureRecaptcha();

      const provider = new PhoneAuthProvider(auth);
      const vid = await provider.verifyPhoneNumber(
        { phoneNumber: phone.trim(), session: mfaSession },
        verifier
      );

      setVerificationId(vid);
      setTwoFaStep("code_sent");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setTwoFaError(
        e?.message ||
          "Failed to send OTP. Check Billing, MFA enable, and reCAPTCHA/Auth domain settings."
      );
    } finally {
      setTwoFaBusy(false);
    }
  }

  async function enroll2fa() {
    setTwoFaError(null);

    const user = auth.currentUser as FirebaseUser | null;
    if (!user) return setTwoFaError("Not signed in.");

    if (!verificationId) return setTwoFaError("Send OTP first.");
    if (!otp.trim() || otp.trim().length < 4) return setTwoFaError("Enter the OTP.");

    try {
      setTwoFaBusy(true);
      setTwoFaStep("enrolling");

      const cred = PhoneAuthProvider.credential(verificationId, otp.trim());
      const assertion = PhoneMultiFactorGenerator.assertion(cred);

      await multiFactor(user).enroll(assertion, "Primary phone");

      const enrolled = multiFactor(user).enrolledFactors ?? [];
      setTwoFaEnabled(enrolled.length > 0);

      // reset panel
      setTwoFaPanelOpen(false);
      setPhone("");
      setOtp("");
      setVerificationId(null);
      setTwoFaStep("idle");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setTwoFaError(e?.message || "Failed to enroll 2FA. Try again.");
      setTwoFaStep("code_sent");
    } finally {
      setTwoFaBusy(false);
    }
  }

  async function disable2fa() {
    setTwoFaError(null);

    const user = auth.currentUser as FirebaseUser | null;
    if (!user) return setTwoFaError("Not signed in.");

    const factors = multiFactor(user).enrolledFactors ?? [];
    if (factors.length === 0) return;

    try {
      setTwoFaBusy(true);
      await multiFactor(user).unenroll(factors[0].uid);
      setTwoFaEnabled(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setTwoFaError(e?.message || "Failed to disable 2FA.");
    } finally {
      setTwoFaBusy(false);
    }
  }

  /* --------------------------- delete workspace ---------------------------- */
  async function deleteWorkspace() {
    setDeleteError(null);

    if (deleteText.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Type "DELETE" to confirm.');
      return;
    }

    try {
      setDeleteBusy(true);

      await apiFetch("/api/account/delete", { method: "POST" });

      await signOut(auth);
      router.replace("/goodbye");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      setDeleteError(e?.message || "Delete failed. Ensure /api/account/delete exists.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className={`p-6 pb-16 md:p-8 ${isDark ? "text-slate-200" : "text-slate-900"}`}>
      <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Settings</h1>

      <p className={`mt-1 text-sm ${isDark ? "text-slate-400" : "text-slate-600"}`}>
        Configure your workspace preferences.
      </p>

      <div className="mt-10 max-w-2xl space-y-6">
        {/* APPEARANCE ------------------------------------------------------ */}
        <SettingsCard title="Appearance" icon={<Globe size={18} />} isDark={isDark}>
          <p className={`text-sm ${isDark ? "text-slate-400" : "text-slate-600"}`}>
            Switch between light and dark mode for the Xenotrace app.
          </p>

          <button
            onClick={toggleTheme}
            type="button"
            aria-label="Toggle dark or light theme"
            className={`mt-4 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-md transition ${
              isDark
                ? "border-slate-800 bg-slate-950/70 text-slate-100 shadow-slate-900/40 hover:bg-slate-900"
                : "border-slate-200 bg-white text-slate-900 shadow-sky-200/60 hover:bg-slate-50"
            }`}
          >
            {isDark ? (
              <>
                <Moon size={18} className="text-sky-400" />
                <span>Dark mode enabled</span>
              </>
            ) : (
              <>
                <Sun size={18} className="text-amber-400" />
                <span>Light mode enabled</span>
              </>
            )}
          </button>
        </SettingsCard>

        {/* ACCOUNT --------------------------------------------------------- */}
        <SettingsCard title="Account" icon={<User size={18} />} isDark={isDark}>
          <RowItem label="Name" value={loading ? "Loading..." : displayName} isDark={isDark} />
          <RowItem label="Role" value={loading ? "Loading..." : displayRole} isDark={isDark} />
          <RowItem label="Email" value={loading ? "Loading..." : displayEmail} last isDark={isDark} />
        </SettingsCard>

        {/* EMAIL VERIFICATION --------------------------------------------- */}
        <SettingsCard title="Email verification" icon={<Mail size={18} />} isDark={isDark}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                Status
              </p>
              <p className="text-xs text-slate-500">
                {emailVerified ? "Verified ✅" : "Not verified"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Required before enabling SMS 2FA.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={refreshEmailVerified}
                className={`rounded-xl border px-4 py-2 text-sm transition ${
                  isDark
                    ? "border-slate-800 bg-slate-950/60 text-slate-200 hover:bg-slate-900"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                } ${verifyBusy ? "opacity-60" : ""}`}
              >
                Refresh
              </button>

              {!emailVerified && (
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={resendVerificationEmail}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    isDark ? "bg-sky-500/90 text-white hover:bg-sky-500" : "bg-sky-600 text-white hover:bg-sky-700"
                  } ${verifyBusy ? "opacity-60" : ""}`}
                >
                  {verifyBusy ? "Sending…" : "Send verification email"}
                </button>
              )}
            </div>
          </div>

          {verifyMsg && <p className="mt-3 text-xs text-slate-500">{verifyMsg}</p>}
        </SettingsCard>

        {/* NOTIFICATIONS --------------------------------------------------- */}
        <SettingsCard title="Notifications" icon={<Bell size={18} />} isDark={isDark}>
          <ToggleRow
            label="Email alerts for honeypot attacks"
            on={notif.email}
            isDark={isDark}
            onToggle={(v) => saveNotifications({ ...notif, email: v })}
          />
          <ToggleRow
            label="High-risk escalation alerts"
            on={notif.securityAlerts}
            isDark={isDark}
            onToggle={(v) => saveNotifications({ ...notif, securityAlerts: v })}
          />
          <ToggleRow
            label="Daily summary report"
            on={notif.dailySummary}
            isDark={isDark}
            onToggle={(v) => saveNotifications({ ...notif, dailySummary: v })}
          />
          <ToggleRow
            label="Product updates"
            on={Boolean(notif.productUpdates)}
            isDark={isDark}
            onToggle={(v) => saveNotifications({ ...notif, productUpdates: v })}
          />

          <div className="mt-3 flex items-center justify-between">
            <p className="text-xs text-slate-500">Saved to Firestore in your user profile.</p>
            {notifSaving && (
              <span
                className={`text-xs ${
                  notifSaving === "saving"
                    ? isDark
                      ? "text-slate-400"
                      : "text-slate-600"
                    : notifSaving === "saved"
                    ? "text-emerald-500"
                    : "text-red-500"
                }`}
              >
                {notifSaving === "saving"
                  ? "Saving…"
                  : notifSaving === "saved"
                  ? "Saved"
                  : "Save failed"}
              </span>
            )}
          </div>
        </SettingsCard>

        {/* SECURITY -------------------------------------------------------- */}
        <SettingsCard title="Security" icon={<Shield size={18} />} isDark={isDark}>
          <div
            className={`flex items-center justify-between py-3 ${
              isDark ? "border-b border-slate-800" : "border-b border-slate-100"
            }`}
          >
            <div>
              <p className={`text-sm ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                2-factor authentication
              </p>
              <p className="text-xs text-slate-500">
                {twoFaEnabled ? "Enabled (Firebase MFA)" : "Disabled"}
              </p>
              {!emailVerified && (
                <p className="mt-1 text-xs text-amber-400">
                  Verify email first to enable 2FA.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {twoFaEnabled ? (
                <button
                  type="button"
                  disabled={twoFaBusy}
                  onClick={disable2fa}
                  className={`rounded-lg border px-3 py-1 text-xs transition ${
                    isDark
                      ? "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                      : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  } ${twoFaBusy ? "opacity-60" : ""}`}
                >
                  Disable
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTwoFaPanelOpen((v) => !v);
                    setTwoFaError(null);
                    setTwoFaStep("idle");
                    setVerificationId(null);
                    setOtp("");
                  }}
                  className={`rounded-lg border px-3 py-1 text-xs transition ${
                    isDark
                      ? "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                      : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {twoFaPanelOpen ? "Close" : "Set up"}
                </button>
              )}
            </div>
          </div>

          {!twoFaEnabled && twoFaPanelOpen && (
            <div
              className={`mt-4 rounded-2xl border p-4 ${
                isDark ? "border-slate-800" : "border-slate-200"
              }`}
            >
              <p className={`text-sm ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                Enable 2FA using SMS OTP (Firebase Multi-Factor Authentication).
              </p>

              <div className="mt-3 space-y-3">
                <div>
                  <label className="text-xs text-slate-500">Phone number (E.164)</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91XXXXXXXXXX"
                    className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                      isDark
                        ? "border-slate-800 bg-slate-950/60 text-slate-100 placeholder:text-slate-600"
                        : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                    }`}
                  />
                </div>

                {twoFaStep !== "idle" && (
                  <div>
                    <label className="text-xs text-slate-500">OTP</label>
                    <input
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="123456"
                      className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                        isDark
                          ? "border-slate-800 bg-slate-950/60 text-slate-100 placeholder:text-slate-600"
                          : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                      }`}
                    />
                  </div>
                )}

                {twoFaError && <p className="text-xs text-red-500">{twoFaError}</p>}

                <div className="flex items-center gap-2">
                  {twoFaStep === "idle" ? (
                    <button
                      type="button"
                      disabled={twoFaBusy}
                      onClick={send2faCode}
                      className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                        isDark
                          ? "bg-sky-500/90 text-white hover:bg-sky-500"
                          : "bg-sky-600 text-white hover:bg-sky-700"
                      } ${twoFaBusy ? "opacity-60" : ""}`}
                    >
                      {twoFaBusy ? "Sending…" : "Send OTP"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={twoFaBusy}
                      onClick={enroll2fa}
                      className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                        isDark
                          ? "bg-sky-500/90 text-white hover:bg-sky-500"
                          : "bg-sky-600 text-white hover:bg-sky-700"
                      } ${twoFaBusy ? "opacity-60" : ""}`}
                    >
                      {twoFaBusy ? "Enabling…" : "Enable 2FA"}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={twoFaBusy}
                    onClick={() => {
                      setTwoFaPanelOpen(false);
                      setPhone("");
                      setOtp("");
                      setTwoFaError(null);
                      setTwoFaStep("idle");
                      setVerificationId(null);
                    }}
                    className={`rounded-xl border px-4 py-2 text-sm transition ${
                      isDark
                        ? "border-slate-800 bg-slate-950/60 text-slate-200 hover:bg-slate-900"
                        : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                    } ${twoFaBusy ? "opacity-60" : ""}`}
                  >
                    Cancel
                  </button>
                </div>

                <div id="xeno-recaptcha" />
                <p className="text-xs text-slate-500">
                  If OTP fails: enable Blaze billing + Auth reCAPTCHA + MFA SMS in Firebase Console.
                </p>
              </div>
            </div>
          )}
        </SettingsCard>

        {/* DANGER ZONE ----------------------------------------------------- */}
        <DangerZone
          isDark={isDark}
          open={deleteOpen}
          setOpen={setDeleteOpen}
          deleteText={deleteText}
          setDeleteText={setDeleteText}
          busy={deleteBusy}
          error={deleteError}
          onDelete={deleteWorkspace}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                UI PIECES                                   */
/* -------------------------------------------------------------------------- */

function SettingsCard({
  title,
  icon,
  children,
  isDark,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  isDark: boolean;
}) {
  return (
    <motion.div
      whileHover={{ scale: 1.01, y: -2 }}
      transition={{ type: "spring", stiffness: 240, damping: 18 }}
      className={`rounded-3xl border p-5 shadow-lg backdrop-blur ${
        isDark
          ? "border-slate-800 bg-slate-950/70 shadow-slate-900/50"
          : "border-slate-200 bg-white/90 shadow-sky-200/60"
      }`}
    >
      <div className="mb-4 flex items-center gap-3">
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl text-sky-400 ${
            isDark ? "bg-slate-900" : "bg-slate-100"
          }`}
        >
          {icon}
        </div>
        <h2 className={`text-lg font-semibold ${isDark ? "text-slate-100" : "text-slate-900"}`}>
          {title}
        </h2>
      </div>
      {children}
    </motion.div>
  );
}

function RowItem({
  label,
  value,
  last = false,
  isDark,
}: {
  label: string;
  value: string;
  last?: boolean;
  isDark: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-3 ${
        last ? "" : isDark ? "border-b border-slate-800" : "border-b border-slate-100"
      }`}
    >
      <div>
        <p className={`text-sm ${isDark ? "text-slate-200" : "text-slate-800"}`}>{label}</p>
        <p className="text-xs text-slate-500">{value}</p>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  on,
  isDark,
  onToggle,
}: {
  label: string;
  on: boolean;
  isDark: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <div
      className={`flex items-center justify-between py-3 ${
        isDark ? "border-b border-slate-800 last:border-b-0" : "border-b border-slate-100 last:border-b-0"
      }`}
    >
      <p className={`text-sm ${isDark ? "text-slate-200" : "text-slate-800"}`}>{label}</p>

      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={on}
        onClick={() => onToggle(!on)}
        className={`relative flex h-6 w-11 items-center rounded-full transition ${
          on
            ? "bg-sky-500 shadow-[0_0_0_1px_rgba(56,189,248,0.35)]"
            : isDark
            ? "bg-slate-700"
            : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute h-5 w-5 rounded-full bg-white shadow transition ${
            on ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

function DangerZone({
  isDark,
  open,
  setOpen,
  deleteText,
  setDeleteText,
  busy,
  error,
  onDelete,
}: {
  isDark: boolean;
  open: boolean;
  setOpen: (v: boolean) => void;
  deleteText: string;
  setDeleteText: (v: string) => void;
  busy: boolean;
  error: string | null;
  onDelete: () => void;
}) {
  return (
    <motion.div
      whileHover={{ scale: 1.01, y: -2 }}
      transition={{ type: "spring", stiffness: 240, damping: 18 }}
      className={`rounded-3xl border p-5 backdrop-blur ${
        isDark
          ? "border-red-900/60 bg-red-950/40 shadow-[0_18px_45px_rgba(220,38,38,0.25)]"
          : "border-red-200 bg-red-50 shadow-[0_18px_45px_rgba(220,38,38,0.18)]"
      }`}
    >
      <h2 className={`text-lg font-semibold ${isDark ? "text-red-400" : "text-red-600"}`}>
        Danger zone
      </h2>
      <p className={`mt-1 text-sm ${isDark ? "text-red-300/80" : "text-red-700/80"}`}>
        Irreversible actions for workspace administration.
      </p>

      <div className="mt-4 space-y-3">
        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full rounded-xl bg-red-600/90 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-red-600"
          >
            Delete workspace
          </button>
        ) : (
          <div className={`rounded-2xl border p-4 ${isDark ? "border-red-900/50" : "border-red-200"}`}>
            <p className={`text-sm ${isDark ? "text-red-200" : "text-red-800"}`}>
              This will delete your account and all workspace data. Type{" "}
              <span className="font-semibold">DELETE</span> to confirm.
            </p>

            <input
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              placeholder='Type "DELETE"'
              className={`mt-3 w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                isDark
                  ? "border-red-900/40 bg-slate-950/60 text-slate-100 placeholder:text-slate-600"
                  : "border-red-200 bg-white text-slate-900 placeholder:text-slate-400"
              }`}
            />

            {error && <p className="mt-2 text-xs text-red-500">{error}</p>}

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onDelete}
                className={`flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-red-700 ${
                  busy ? "opacity-60" : ""
                }`}
              >
                {busy ? "Deleting…" : "Confirm delete"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDeleteText("");
                  setOpen(false);
                }}
                className={`rounded-xl border px-4 py-2 text-sm transition ${
                  isDark
                    ? "border-slate-800 bg-slate-950/60 text-slate-200 hover:bg-slate-900"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                } ${busy ? "opacity-60" : ""}`}
              >
                Cancel
              </button>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              Requires backend route: <span className="font-mono">POST /api/account/delete</span>
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
