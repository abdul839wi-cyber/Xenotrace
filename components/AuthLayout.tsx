/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo, useState, useEffect, FormEvent, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useTheme } from "next-themes";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,

  // MFA (login)
  RecaptchaVerifier,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  getMultiFactorResolver,
  type MultiFactorResolver,
  type MultiFactorInfo,
} from "firebase/auth";

import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

type AuthMode = "login" | "signup";

interface AuthLayoutProps {
  mode: AuthMode;
}

type UserDoc = {
  email?: string | null;
  displayName?: string;
  organisationName?: string;
  provider?: "password" | "google";
};

function isFirebaseErrorWithCode(e: unknown): e is { code: string; message?: string } {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return !!e && typeof e === "object" && "code" in e && typeof (e as any).code === "string";
}

function getErrorMessage(err: unknown) {
  if (isFirebaseErrorWithCode(err)) return `${err.code}${err.message ? `: ${err.message}` : ""}`;
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return "Something went wrong. Please try again.";
}

export default function AuthLayout({ mode }: AuthLayoutProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const effectiveTheme = mounted ? (resolvedTheme ?? "light") : "light";
  const isDark = effectiveTheme === "dark";
  const isSignup = mode === "signup";

  // form state
  const [fullName, setFullName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* ------------------------------------------------------------------ */
  /* MFA state (LOGIN ONLY) */
  /* ------------------------------------------------------------------ */
  const [mfaOpen, setMfaOpen] = useState(false);
  const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);
  const [mfaHints, setMfaHints] = useState<MultiFactorInfo[]>([]);
  const [mfaSelectedIndex, setMfaSelectedIndex] = useState(0);
  const [mfaVerificationId, setMfaVerificationId] = useState<string | null>(null);
  const [mfaOtp, setMfaOtp] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaMsg, setMfaMsg] = useState<string | null>(null);

  // keep verifier instance stable
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const {
    title,
    subtitle,
    primaryLabel,
    footerText,
    footerActionLabel,
    bullets,
  } = useMemo(() => {
    if (isSignup) {
      return {
        title: "Create your Xenotrace account",
        subtitle: "Set up honeypot protection for your organisation.",
        primaryLabel: "Create account",
        footerText: "Already have an account?",
        footerActionLabel: "Sign in",
        bullets: [
          "Onboard in minutes with a guided setup.",
          "Create honeypot employees that take the hit instead of your staff.",
          "Track incidents and complaint status in a single dashboard.",
        ],
      };
    }
    return {
      title: "Sign in to your account",
      subtitle: "Securely access your Xenotrace workspace.",
      primaryLabel: "Sign in",
      footerText: "New to Xenotrace?",
      footerActionLabel: "Create account",
      bullets: [
        "Catch phishing before it hits real inboxes.",
        "Protect owners, finance, and HR from payment fraud calls.",
        "Turn scam attempts into complaint-ready reports.",
      ],
    };
  }, [isSignup]);

  const footerHref = isSignup ? "/login" : "/signup";

  const pageBg = isDark ? "bg-slate-950 text-slate-50" : "bg-slate-50 text-slate-900";
  const subtleText = isDark ? "text-slate-300" : "text-slate-600";
  const cardBg = isDark ? "bg-slate-950/90 border-slate-800" : "bg-white/90 border-slate-200";
  const cardShadow = isDark
    ? "shadow-[0_24px_80px_rgba(15,23,42,0.9)]"
    : "shadow-[0_24px_80px_rgba(15,23,42,0.14)]";

  const heroGlow = isDark
    ? "radial-gradient(900px 420px at 55% 10%, rgba(56,189,248,0.22), transparent 55%), radial-gradient(900px 420px at 20% 85%, rgba(16,185,129,0.12), transparent 60%)"
    : "radial-gradient(900px 420px at 55% 10%, rgba(56,189,248,0.18), transparent 55%), radial-gradient(900px 420px at 20% 85%, rgba(16,185,129,0.10), transparent 60%)";

  const topBarGlow = isDark
    ? "linear-gradient(90deg, rgba(56,189,248,0.18), rgba(59,130,246,0.10), rgba(16,185,129,0.10))"
    : "linear-gradient(90deg, rgba(56,189,248,0.22), rgba(59,130,246,0.14), rgba(16,185,129,0.12))";

  const toggleTheme = () => {
    const current = mounted ? (resolvedTheme ?? "light") : "light";
    setTheme(current === "dark" ? "light" : "dark");
  };

  const ensureUserDoc = async (uid: string, data: UserDoc) => {
    await setDoc(
      doc(db, "users", uid),
      {
        ...data,
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );
  };

  /* ------------------------------------------------------------------ */
  /* MFA helpers */
  /* ------------------------------------------------------------------ */

  const resetMfaState = () => {
    setMfaOpen(false);
    setMfaResolver(null);
    setMfaHints([]);
    setMfaSelectedIndex(0);
    setMfaVerificationId(null);
    setMfaOtp("");
    setMfaBusy(false);
    setMfaMsg(null);

    try {
      recaptchaRef.current?.clear();
    } catch {}
    recaptchaRef.current = null;
  };

  const ensureRecaptcha = async () => {
    if (recaptchaRef.current) return recaptchaRef.current;

    const el = document.getElementById("mfa-recaptcha");
    if (!el) throw new Error("reCAPTCHA container missing.");

    // Correct modular usage: new RecaptchaVerifier(auth, containerId, params)
    recaptchaRef.current = new RecaptchaVerifier(auth, "mfa-recaptcha", {
      size: "invisible",
    });

    await recaptchaRef.current.render();
    return recaptchaRef.current;
  };

  const sendMfaOtp = async () => {
    if (!mfaResolver) return;
    const hint = mfaHints[mfaSelectedIndex];
    if (!hint) return;

    setMfaMsg(null);
    setMfaBusy(true);

    try {
      const verifier = await ensureRecaptcha();
      const phoneAuthProvider = new PhoneAuthProvider(auth);

      const verificationId = await phoneAuthProvider.verifyPhoneNumber(
        {
          multiFactorHint: hint,
          session: mfaResolver.session,
        },
        verifier
      );

      setMfaVerificationId(verificationId);
      setMfaMsg("OTP sent. Check your phone.");
    } catch (e: unknown) {
      // reCAPTCHA tokens are one-time-use; allow re-init on retry
      try {
        recaptchaRef.current?.clear();
      } catch {}
      recaptchaRef.current = null;

      setMfaMsg(getErrorMessage(e));
    } finally {
      setMfaBusy(false);
    }
  };

  const verifyMfaOtp = async () => {
    if (!mfaResolver) return;
    if (!mfaVerificationId) return setMfaMsg("Send OTP first.");
    if (!mfaOtp.trim() || mfaOtp.trim().length < 4) return setMfaMsg("Enter the OTP.");

    setMfaMsg(null);
    setMfaBusy(true);

    try {
      const cred = PhoneAuthProvider.credential(mfaVerificationId, mfaOtp.trim());
      const assertion = PhoneMultiFactorGenerator.assertion(cred);

      await mfaResolver.resolveSignIn(assertion);

      resetMfaState();
      router.push("/app");
    } catch (e: unknown) {
      setMfaMsg(getErrorMessage(e));
    } finally {
      setMfaBusy(false);
    }
  };

  // Auto-send OTP once modal opens (DOM exists)
  useEffect(() => {
    if (!mfaOpen) return;
    // only auto-send if we don't already have a verificationId
    if (!mfaVerificationId) {
      sendMfaOtp().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mfaOpen]);

  /* ------------------------------------------------------------------ */
  /* Submit */
  /* ------------------------------------------------------------------ */

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isSignup) {
        if (!fullName.trim()) throw new Error("Please enter your full name.");
        if (!orgName.trim()) throw new Error("Please enter your organisation name.");
        if (!email.trim()) throw new Error("Please enter your email.");
        if (password.length < 6) throw new Error("Password must be at least 6 characters.");

        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: fullName.trim() });

        await ensureUserDoc(cred.user.uid, {
          email: cred.user.email,
          displayName: fullName.trim(),
          organisationName: orgName.trim(),
          provider: "password",
        });

        router.push("/app");
        return;
      }

      // LOGIN
      if (!email.trim()) throw new Error("Please enter your email.");
      if (!password) throw new Error("Please enter your password.");

      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        router.push("/app");
      } catch (e: unknown) {
        if (isFirebaseErrorWithCode(e) && e.code === "auth/multi-factor-auth-required") {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const resolver = getMultiFactorResolver(auth, e as any);

          setMfaResolver(resolver);
          setMfaHints((resolver.hints ?? []) as MultiFactorInfo[]);
          setMfaSelectedIndex(0);
          setMfaVerificationId(null);
          setMfaOtp("");
          setMfaMsg(null);
          setMfaOpen(true);
          return;
        }
        throw e;
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);

      await ensureUserDoc(cred.user.uid, {
        email: cred.user.email,
        displayName: cred.user.displayName ?? "",
        organisationName: orgName.trim() || "",
        provider: "google",
      });

      router.push("/app");
    } catch (err: unknown) {
      if (isFirebaseErrorWithCode(err) && err.code === "auth/multi-factor-auth-required") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const resolver = getMultiFactorResolver(auth, err as any);

        setMfaResolver(resolver);
        setMfaHints((resolver.hints ?? []) as MultiFactorInfo[]);
        setMfaSelectedIndex(0);
        setMfaVerificationId(null);
        setMfaOtp("");
        setMfaMsg(null);
        setMfaOpen(true);

        setLoading(false);
        return;
      }

      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`relative min-h-screen ${pageBg}`} suppressHydrationWarning>
      {/* background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0" style={{ backgroundImage: heroGlow }} />
        <div
          className="absolute inset-0"
          style={{
            opacity: isDark ? 0.16 : 0.22,
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(56,189,248,0.20) 1px, transparent 0)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="absolute inset-x-0 top-0 h-20" style={{ backgroundImage: topBarGlow }} />
      </div>

      {/* top bar */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <div className="relative h-8 w-8">
            <div
              className="absolute inset-0 rounded-xl blur-[7px]"
              style={{
                background: "linear-gradient(135deg, rgba(56,189,248,0.25), rgba(16,185,129,0.18))",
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
          <span className="text-sm font-semibold tracking-tight sm:text-base">Xenotrace</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/"
            className={isDark ? "text-xs text-slate-300 hover:text-slate-100" : "text-xs text-slate-600 hover:text-slate-900"}
          >
            Back to website
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className={
              isDark
                ? "inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800"
                : "inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-700 hover:bg-slate-100"
            }
            aria-label="Toggle theme"
          >
            <span className={isDark ? "text-base leading-none" : "text-base leading-none text-amber-500"}>
              {isDark ? "🌙" : "☀️"}
            </span>
            <span>{isDark ? "Dark" : "Light"}</span>
          </button>
        </div>
      </header>

      {/* main */}
      <main className="relative z-10 flex items-center justify-center px-4 pb-12 pt-2 sm:px-6 lg:px-8">
        <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          {/* info panel */}
          <section className="hidden flex-col justify-center lg:flex">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {isSignup ? "Stay ahead of social engineering scams" : "  shield from real scammers"}
            </h1>

            <p className={`mt-3 max-w-md text-sm ${subtleText}`}>
              Xenotrace talks to scammers through honeypot employees so your real team never has to.
            </p>

            <div className="mt-6 space-y-3 text-sm">
              {bullets.map((b) => (
                <div key={b} className="flex items-start gap-2">
                  <span
                    className={
                      isDark
                        ? "mt-[2px] inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/10 text-[13px] text-sky-400"
                        : "mt-[2px] inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-[13px] text-sky-600"
                    }
                  >
                    ✓
                  </span>
                  <p className={isDark ? "text-slate-300" : "text-slate-700"}>{b}</p>
                </div>
              ))}
            </div>

            <div
              className={
                isDark
                  ? "mt-8 rounded-2xl border border-sky-500/30 bg-slate-950/60 p-4 text-xs text-slate-300 shadow-[0_18px_45px_rgba(8,47,73,0.7)] backdrop-blur"
                  : "mt-8 rounded-2xl border border-sky-200/70 bg-white/70 p-4 text-xs text-slate-700 shadow-[0_18px_45px_rgba(15,23,42,0.10)] backdrop-blur"
              }
            >
              <p className={isDark ? "font-medium text-sky-300" : "font-medium text-sky-700"}>What you get</p>
              <ul className="mt-2 space-y-1.5">
                <li>• Honeypot employee identities mapped to your business</li>
                <li>• Centralised incident and complaint status for each scam</li>
                <li>• No security team required — built for MSMEs</li>
              </ul>
            </div>
          </section>

          {/* auth card */}
          <section className="flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="w-full"
            >
              <div className={`rounded-3xl border p-6 backdrop-blur sm:p-7 ${cardBg} ${cardShadow}`}>
                <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{title}</h2>
                <p className={`mt-1 text-xs sm:text-[13px] ${subtleText}`}>{subtitle}</p>

                {error && (
                  <div
                    className={
                      isDark
                        ? "mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                        : "mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                    }
                  >
                    {error}
                  </div>
                )}

                <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
                  {isSignup && (
                    <>
                      <AuthField label="Full name" type="text" autoComplete="name" isDark={isDark} value={fullName} onChange={setFullName} />
                      <AuthField label="Organisation name" type="text" autoComplete="organization" isDark={isDark} value={orgName} onChange={setOrgName} />
                    </>
                  )}

                  <AuthField label="Work email" type="email" autoComplete="email" isDark={isDark} value={email} onChange={setEmail} />
                  <AuthField label="Password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} isDark={isDark} value={password} onChange={setPassword} />

                  <button
                    disabled={loading}
                    type="submit"
                    className={`mt-1 inline-flex w-full items-center justify-center rounded-full bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-sky-500/30 hover:bg-sky-400 ${
                      loading ? "opacity-70 cursor-not-allowed" : ""
                    }`}
                  >
                    {loading ? "Please wait..." : primaryLabel}
                  </button>

                  <div className="flex items-center gap-3 pt-2 text-[11px] text-slate-400">
                    <div className={isDark ? "h-px flex-1 bg-slate-700/70" : "h-px flex-1 bg-slate-200"} />
                    <span>or</span>
                    <div className={isDark ? "h-px flex-1 bg-slate-700/70" : "h-px flex-1 bg-slate-200"} />
                  </div>

                  <button
                    disabled={loading}
                    type="button"
                    onClick={handleGoogle}
                    className={
                      isDark
                        ? `inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-700 bg-slate-950/60 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-900/80 ${
                            loading ? "opacity-70 cursor-not-allowed" : ""
                          }`
                        : `inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/70 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 ${
                            loading ? "opacity-70 cursor-not-allowed" : ""
                          }`
                    }
                  >
                    <span className="text-lg leading-none">G</span>
                    <span>{isSignup ? "Sign up with Google" : "Continue with Google"}</span>
                  </button>
                </form>

                <div className={`mt-5 flex justify-center text-[12px] ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                  <span>{footerText}&nbsp;</span>
                  <Link
                    href={footerHref}
                    className={isDark ? "font-semibold text-sky-400 hover:text-sky-300" : "font-semibold text-sky-600 hover:text-sky-500"}
                  >
                    {footerActionLabel}
                  </Link>
                </div>

                <div className={`mt-6 space-y-2 text-[11px] lg:hidden ${subtleText}`}>
                  {bullets.map((b) => (
                    <div key={b} className="flex items-start gap-2">
                      <span
                        className={
                          isDark
                            ? "mt-[2px] inline-flex h-4 w-4 items-center justify-center rounded-full bg-sky-500/15 text-[10px] text-sky-400"
                            : "mt-[2px] inline-flex h-4 w-4 items-center justify-center rounded-full bg-sky-100 text-[10px] text-sky-600"
                        }
                      >
                        ✓
                      </span>
                      <p>{b}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </section>
        </div>
      </main>

      {/* MFA modal */}
      {mfaOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={resetMfaState} />
          <div
            className={`relative w-full max-w-md rounded-2xl border p-5 backdrop-blur ${
              isDark ? "border-slate-800 bg-slate-950/90 text-slate-100" : "border-slate-200 bg-white/95 text-slate-900"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">2-step verification</p>
                <p className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                  Enter the OTP sent to your enrolled phone number.
                </p>
              </div>
              <button
                type="button"
                onClick={resetMfaState}
                className={isDark ? "text-xs text-slate-300 hover:text-white" : "text-xs text-slate-600 hover:text-slate-900"}
                aria-label="Close MFA"
              >
                Close
              </button>
            </div>

            {mfaHints.length > 1 && (
              <div className="mt-4">
                <label className="text-xs text-slate-500" htmlFor="mfa-factor">
                  Choose a phone
                </label>
                <select
                  id="mfa-factor"
                  value={mfaSelectedIndex}
                  onChange={(e) => {
                    setMfaSelectedIndex(Number(e.target.value));
                    setMfaVerificationId(null);
                    setMfaOtp("");
                    setMfaMsg(null);
                  }}
                  className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                    isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-white"
                  }`}
                >
                  {mfaHints.map((h, idx) => (
                    <option key={(h as any).uid ?? idx} value={idx}>
                      {(h as any).displayName ? `${(h as any).displayName} • ` : ""}
                      {(h as any).phoneNumber ?? "Phone"}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-4">
              <label className="text-xs text-slate-500" htmlFor="mfa-otp">
                OTP
              </label>
              <input
                id="mfa-otp"
                value={mfaOtp}
                onChange={(e) => setMfaOtp(e.target.value)}
                placeholder="123456"
                className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                  isDark
                    ? "border-slate-800 bg-slate-950/60 text-slate-100 placeholder:text-slate-600"
                    : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                }`}
              />
            </div>

            {mfaMsg && (
              <div className={`mt-3 text-xs ${mfaMsg.includes("auth/") ? "text-red-400" : isDark ? "text-slate-300" : "text-slate-700"}`}>
                {mfaMsg}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={mfaBusy}
                onClick={sendMfaOtp}
                className={`flex-1 rounded-xl border px-4 py-2 text-sm transition ${
                  isDark ? "border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800" : "border-slate-200 bg-white text-slate-900 hover:bg-slate-50"
                } ${mfaBusy ? "opacity-60" : ""}`}
              >
                {mfaBusy ? "Sending…" : "Resend OTP"}
              </button>

              <button
                type="button"
                disabled={mfaBusy}
                onClick={verifyMfaOtp}
                className={`flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  isDark ? "bg-sky-500/90 text-white hover:bg-sky-500" : "bg-sky-600 text-white hover:bg-sky-700"
                } ${mfaBusy ? "opacity-60" : ""}`}
              >
                {mfaBusy ? "Verifying…" : "Verify & sign in"}
              </button>
            </div>

            {/* reCAPTCHA mount point (invisible) */}
            <div id="mfa-recaptcha" className="mt-3" />
            <p className="mt-2 text-[11px] text-slate-500">
              If sending OTP fails: check AdBlock/Tracking prevention, Authorized domains, reCAPTCHA config, and Blaze billing.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function AuthField({
  label,
  type,
  autoComplete,
  isDark,
  value,
  onChange,
}: {
  label: string;
  type: string;
  autoComplete?: string;
  isDark: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className={isDark ? "block text-xs text-slate-200" : "block text-xs text-slate-700"}>
      <span className="mb-1 inline-block">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        type={type}
        autoComplete={autoComplete}
        className={
          isDark
            ? "mt-0.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-slate-50 outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-1 focus:ring-sky-500/60"
            : "mt-0.5 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-1 focus:ring-sky-500/25"
        }
        placeholder=""
      />
    </label>
  );
}
