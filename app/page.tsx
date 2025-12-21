"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, useScroll, useSpring } from "framer-motion";
import { useTheme } from "next-themes";

type NavSection = "overview" | "msmes" | "how" | "resources";

export default function LandingPage() {
  const heroRef = useRef<HTMLElement | null>(null);
  const statsRef = useRef<HTMLElement | null>(null);
  const featuresRef = useRef<HTMLElement | null>(null);
  const howRef = useRef<HTMLElement | null>(null);
  const bottomCtaRef = useRef<HTMLElement | null>(null);

  const [active, setActive] = useState<NavSection>("overview");
  const router = useRouter();

  // ✅ HYDRATION-SAFE THEME (NO mounted state, NO warning)
  const { resolvedTheme, setTheme } = useTheme();

  // Dark-first SSR + initial client render => avoids hydration mismatch.
  // After hydration, next-themes updates resolvedTheme and triggers a rerender.
  const effectiveTheme = resolvedTheme ?? "dark";
  const isDark = effectiveTheme === "dark";

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    mass: 0.2,
  });

  // Track which section is closest to the top
  useEffect(() => {
    const handleScroll = () => {
      const entries: { key: NavSection; el: HTMLElement | null }[] = [
        { key: "overview", el: heroRef.current },
        { key: "msmes", el: statsRef.current },
        { key: "how", el: howRef.current },
        { key: "resources", el: bottomCtaRef.current },
      ];

      const navOffset = 84;
      let best: NavSection = "overview";
      let bestDistance = Infinity;

      for (const entry of entries) {
        if (!entry.el) continue;
        const rect = entry.el.getBoundingClientRect();
        const distance = Math.abs(rect.top - navOffset);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = entry.key;
        }
      }
      setActive(best);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollTo = (ref: RefObject<HTMLElement | null>) => {
    if (!ref.current) return;
    const top = ref.current.offsetTop - 76;
    window.scrollTo({ top, behavior: "smooth" });
  };

  const toggleTheme = () =>
    setTheme(effectiveTheme === "dark" ? "light" : "dark");

  // --- Tokens (NO dark: variants; we choose classes based on isDark) ---
  const pageBg = isDark
    ? "bg-[#05070F] text-slate-50"
    : "bg-slate-50 text-slate-900";

  const headerBorder = isDark ? "border-white/10" : "border-slate-200/70";
  const headerBg = isDark ? "bg-black/30" : "bg-white/70";

  const sectionBorder = isDark ? "border-white/10" : "border-slate-200/60";

  const muted = isDark ? "text-slate-300/85" : "text-slate-700";
  const subtle = isDark ? "text-slate-400" : "text-slate-600";

  const pill = isDark
    ? "border-white/10 bg-white/5 text-slate-200/80"
    : "border-slate-200/80 bg-white/80 text-slate-700";

  const primaryBtn = isDark
    ? "bg-white text-slate-950 shadow-[0_18px_50px_rgba(56,189,248,0.25)] hover:bg-slate-100"
    : "bg-slate-900 text-slate-50 shadow-lg shadow-slate-400/40 hover:bg-slate-800";

  const secondaryBtn = isDark
    ? "border-white/10 text-slate-100 hover:bg-white/5"
    : "border-slate-300 text-slate-800 hover:bg-slate-100";

  return (
    <div suppressHydrationWarning className={`min-h-screen ${pageBg}`}>
      {/* TOP PROGRESS */}
      <motion.div
        className="fixed left-0 right-0 top-0 z-40 h-0.5"
        style={{
          scaleX: progress,
          transformOrigin: "0% 50%",
          background: isDark
            ? "linear-gradient(90deg, rgba(34,211,238,1), rgba(56,189,248,1), rgba(99,102,241,1))"
            : "linear-gradient(90deg, rgba(56,189,248,1), rgba(59,130,246,1), rgba(16,185,129,0.85))",
        }}
      />

      {/* HEADER */}
      <header
        className={`sticky top-0 z-30 border-b ${headerBorder} ${headerBg} backdrop-blur`}
      >
        {/* blue light wash behind top bar */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-16"
          style={{
            background: isDark
              ? "linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.10) 50%, rgba(99,102,241,0) 100%)"
              : "linear-gradient(90deg, rgba(59,130,246,0) 0%, rgba(56,189,248,0.18) 50%, rgba(16,185,129,0) 100%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-16 blur-xl"
          style={{
            background: isDark
              ? "linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.10) 50%, rgba(99,102,241,0) 100%)"
              : "linear-gradient(90deg, rgba(59,130,246,0) 0%, rgba(56,189,248,0.14) 50%, rgba(16,185,129,0) 100%)",
          }}
        />

        <div className="relative mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6 lg:px-8">
          {/* logo + wordmark (NO black background) */}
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

            <span className="text-lg font-semibold tracking-tight">
              Xenotrace
            </span>
          </div>

          <nav className="ml-auto hidden items-center gap-1 text-sm md:flex">
            <NavLink
              label="Overview"
              active={active === "overview"}
              onClick={() => scrollTo(heroRef)}
              dark={isDark}
            />
            <NavLink
              label="How it works"
              active={active === "how"}
              onClick={() => scrollTo(howRef)}
              dark={isDark}
            />
            <NavLink
              label="For MSMEs"
              active={active === "msmes"}
              onClick={() => scrollTo(statsRef)}
              dark={isDark}
            />
            <NavLink
              label="Resources"
              active={active === "resources"}
              onClick={() => scrollTo(bottomCtaRef)}
              dark={isDark}
            />

            <div className="ml-4 flex items-center gap-2">
              <button
                onClick={() => router.push("/login")}
                className={
                  isDark
                    ? "rounded-full px-3 py-1.5 text-xs font-medium text-slate-200/90 hover:bg-white/5"
                    : "rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                }
              >
                Sign in
              </button>

              <button
                onClick={() => router.push("/signup")}
                className={
                  isDark
                    ? "rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-slate-950 shadow-[0_18px_50px_rgba(56,189,248,0.22)] hover:bg-slate-100"
                    : "rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-slate-50 shadow-sm shadow-slate-500/30 hover:bg-slate-800"
                }
              >
                Get started
              </button>

              <button
                onClick={toggleTheme}
                className={
                  isDark
                    ? "ml-2 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                    : "ml-2 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                }
                aria-label="Toggle theme"
              >
                <span
                  className={
                    isDark
                      ? "text-lg leading-none"
                      : "text-lg leading-none text-amber-400"
                  }
                  suppressHydrationWarning
                >
                  {isDark ? "🌙" : "☀️"}
                </span>
                <span suppressHydrationWarning>
                  {isDark ? "Dark" : "Light"}
                </span>
              </button>
            </div>
          </nav>

          {/* mobile */}
          <div className="ml-auto flex items-center gap-3 md:hidden">
            <button
              onClick={toggleTheme}
              className={
                isDark
                  ? "rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200"
                  : "rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700"
              }
              aria-label="Toggle theme"
            >
              <span suppressHydrationWarning>{isDark ? "🌙" : "☀️"}</span>
            </button>

            <button
              onClick={() => router.push("/login")}
              className={
                isDark
                  ? "rounded-full px-3 py-1 text-xs font-medium text-slate-200/90 hover:bg-white/5"
                  : "rounded-full px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              }
            >
              Sign in
            </button>
          </div>
        </div>
      </header>

      <main className="relative overflow-hidden">
        {/* HERO ( infrastructure) — background like your screenshot */}
        <section
          ref={heroRef}
          id="overview"
          className={`relative border-b ${sectionBorder}`}
          style={{
            background: isDark
              ? "radial-gradient(1200px 600px at 20% 25%, rgba(56,189,248,0.14), transparent 60%), radial-gradient(900px 520px at 60% 20%, rgba(99,102,241,0.12), transparent 55%), linear-gradient(180deg, rgba(6,8,15,1) 0%, rgba(7,9,18,1) 55%, rgba(5,7,15,1) 100%)"
              : "linear-gradient(180deg, rgb(248,250,252) 0%, rgb(255,255,255) 55%, rgb(248,250,252) 100%)",
          }}
        >
          {/* extra vignette */}
          {isDark && (
            <div
              className="pointer-events-none absolute inset-0 -z-10"
              style={{
                background:
                  "radial-gradient(900px 520px at 20% 50%, rgba(2,6,23,0.0), rgba(2,6,23,0.85) 78%)",
              }}
            />
          )}

          {/* BIG RIGHT ORB (like screenshot) */}
          {isDark && (
            <div
              className="pointer-events-none absolute right-[-240px] top-[-120px] h-[520px] w-[520px] rounded-full blur-2xl"
              style={{
                background:
                  "radial-gradient(circle at 35% 40%, rgba(59,130,246,0.92), rgba(99,102,241,0.72), rgba(56,189,248,0.40), transparent 62%)",
              }}
            />
          )}

          {/* BOTTOM-LEFT ORB */}
          {isDark && (
            <div
              className="pointer-events-none absolute left-[-220px] bottom-[-220px] h-[420px] w-[420px] rounded-full blur-2xl"
              style={{
                background:
                  "radial-gradient(circle at 50% 50%, rgba(2,132,199,0.55), rgba(56,189,248,0.18), transparent 65%)",
              }}
            />
          )}

          {/* faint grid dots */}
          <div
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              opacity: isDark ? 0.14 : 0.18,
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgba(56,189,248,0.22) 1px, transparent 0)",
              backgroundSize: "28px 28px",
            }}
          />

          <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 pb-16 pt-16 sm:px-6 lg:flex-row lg:items-center lg:gap-16 lg:px-8 lg:pb-24 lg:pt-20">
            {/* left copy */}
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
              className="w-full lg:w-1/2"
            >
              <div
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] backdrop-blur ${pill}`}
              >
                <span
                  className={
                    isDark
                      ? "inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400/10"
                      : "inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100"
                  }
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="font-medium">
                  New · Honeypot-first security for MSMEs
                </span>
              </div>

              <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
                {" "}
                <span className={isDark ? "text-white" : "text-slate-900"}>
                  infrastructure
                </span>{" "}
                <span className="bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 bg-clip-text text-transparent">
                  for real-world scams.
                </span>
              </h1>

              <p
                className={`mt-4 max-w-xl text-sm leading-relaxed sm:text-[15px] ${muted}`}
              >
                Xenotrace creates believable fake employees that scammers love to
                target. Every phishing email, fraud call, or WhatsApp message
                lands in a safe honeypot — while your real team stays invisible.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  onClick={() => router.push("/signup")}
                  className={`rounded-full px-5 py-2.5 text-xs font-semibold ${primaryBtn}`}
                >
                  Start free workspace
                </button>

                <button
                  onClick={() => router.push("/login")}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium ${secondaryBtn}`}
                >
                  <span
                    className={
                      isDark
                        ? "inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/10"
                        : "inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-slate-50"
                    }
                  >
                    ▶
                  </span>
                  View dashboard demo
                </button>
              </div>

              <div className={`mt-5 flex items-center gap-2 text-[11px] ${subtle}`}>
                <span
                  className={
                    isDark
                      ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/10 text-sky-400"
                      : "inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-sky-600"
                  }
                >
                  ✔
                </span>
                <span>No security team required · Built for Indian MSMEs</span>
              </div>
            </motion.div>

            {/* right snapshot */}
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12, ease: "easeOut" }}
              className="w-full lg:w-1/2"
            >
              <HoverScale>
                <div
                  className={
                    isDark
                      ? "mx-auto max-w-md rounded-3xl border border-sky-500/30 bg-black/35 p-4 shadow-[0_30px_120px_rgba(0,0,0,0.45)] backdrop-blur"
                      : "mx-auto max-w-md rounded-3xl border border-sky-200/70 bg-white/90 p-4 shadow-[0_22px_70px_rgba(15,23,42,0.20)] backdrop-blur"
                  }
                >
                  <div className="flex items-center gap-2">
                    <div className="relative h-7 w-7">
                      <div className="absolute inset-0 rounded-2xl bg-sky-500/20 blur-[6px]" />
                      <div className="relative h-7 w-7 rounded-2xl bg-transparent">
                        <Image
                          src="/xenotrace_logo_transparent.png"
                          alt="Xenotrace logo"
                          fill
                          className="object-contain"
                        />
                      </div>
                    </div>

                    <div
                      className={
                        isDark
                          ? "text-xs font-semibold text-slate-200"
                          : "text-xs font-semibold text-slate-800"
                      }
                    >
                      Live threat snapshot
                    </div>

                    <span
                      className={
                        isDark
                          ? "ml-auto rounded-full bg-white/5 px-2.5 py-1 text-[10px] text-slate-300/80"
                          : "ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-[10px] text-slate-600"
                      }
                    >
                      Today
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <MiniStat
                      label="Attacks detected"
                      value="128"
                      trend="+12 vs yesterday"
                      dark={isDark}
                    />
                    <MiniStat
                      label="Blocked at honeypot"
                      value="94%"
                      trend="Before reaching staff"
                      dark={isDark}
                    />
                  </div>

                  <div
                    className={
                      isDark
                        ? "mt-4 rounded-2xl bg-white/5 p-3"
                        : "mt-4 rounded-2xl bg-slate-50 p-3"
                    }
                  >
                    <p
                      className={
                        isDark
                          ? "text-[11px] font-semibold text-slate-200/90"
                          : "text-[11px] font-semibold text-slate-800"
                      }
                    >
                      Recent incidents
                    </p>
                    <div className="mt-3 space-y-2.5">
                      <MiniIncidentRow
                        title="Vendor payment fraud attempt · Finance team"
                        tag="Flagged · Email"
                        dark={isDark}
                      />
                      <MiniIncidentRow
                        title="OTP over phone call claiming to be HR"
                        tag="High risk · Voice"
                        dark={isDark}
                      />
                      <MiniIncidentRow
                        title="Fake GST refund link to owner WhatsApp"
                        tag="Medium risk · WhatsApp"
                        dark={isDark}
                      />
                    </div>
                  </div>
                </div>
              </HoverScale>
            </motion.div>
          </div>
        </section>

        {/* STAT STRIP */}
        <section
          ref={statsRef}
          id="msmes"
          className={`border-b ${sectionBorder}`}
          style={{
            background: isDark
              ? "linear-gradient(180deg, rgba(5,7,15,1), rgba(5,7,15,1))"
              : undefined,
          }}
        >
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="grid gap-6 text-sm sm:grid-cols-3">
              <StripItem
                big="3×"
                small="MSMEs are more likely to be targeted than large firms."
                dark={isDark}
              />
              <StripItem
                big="0"
                small="Real employees exposed to honeypot attacks."
                dark={isDark}
              />
              <StripItem
                big="1"
                small="Unified view of threats, complaints and trends."
                dark={isDark}
              />
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section
          ref={featuresRef}
          className={`border-b ${sectionBorder} py-14`}
          style={{
            background: isDark
              ? "linear-gradient(180deg, rgba(5,7,15,1), rgba(7,9,18,1))"
              : undefined,
          }}
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionDivider index="02" label="For MSMEs" dark={isDark} />

            <div className="text-center">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Why Xenotrace?
              </h2>
              <p
                className={
                  isDark
                    ? "mx-auto mt-2 max-w-xl text-[13px] text-slate-300"
                    : "mx-auto mt-2 max-w-xl text-[13px] text-slate-600"
                }
              >
                Traditional security waits for an attack. Xenotrace invites it to a
                .
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              <FeatureCard
                icon="👤"
                title="Honeypot employees"
                body="Generate realistic but fake employee identities with work emails and phone numbers — all controlled by Xenotrace."
                dark={isDark}
              />
              <FeatureCard
                icon="🔐"
                title="Multi-channel traps"
                body="Catch phishing emails, fraud calls, and WhatsApp scams by routing all contact to monitored honeypot identities."
                dark={isDark}
              />
              <FeatureCard
                icon="📄"
                title="Complaint-ready evidence"
                body="Automatically package headers, call logs, timestamps and IP data into a report that’s ready to submit to authorities."
                dark={isDark}
              />
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section
          ref={howRef}
          id="how"
          className={`border-b ${sectionBorder} py-14`}
          style={{
            background: isDark
              ? "linear-gradient(180deg, rgba(7,9,18,1), rgba(5,7,15,1))"
              : undefined,
          }}
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionDivider index="03" label="How it works" dark={isDark} />

            <div className="text-center">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                How Xenotrace works
              </h2>
              <p
                className={
                  isDark
                    ? "mx-auto mt-2 max-w-2xl text-[13px] text-slate-300"
                    : "mx-auto mt-2 max-w-2xl text-[13px] text-slate-600"
                }
              >
                Under the hood, Xenotrace behaves like a silent teammate whose only
                job is to talk to scammers so your people never have to.
              </p>
            </div>

            <div className="mt-8 space-y-4">
              <StepTile
                step="1"
                title="Set up your business"
                body="Tell Xenotrace who you are: industry, size, typical roles and public-facing contact points."
                dark={isDark}
              />
              <StepTile
                step="2"
                title="Deploy honeypot employees"
                body="Xenotrace creates realistic fake staff identities with system-controlled numbers and emails."
                dark={isDark}
              />
              <StepTile
                step="3"
                title="Let scammers take the bait"
                body="Any email, call or message to these s is analysed, classified and logged on your dashboard."
                dark={isDark}
              />
              <StepTile
                step="4"
                title="Review incidents & file complaints"
                body="Serious scams are turned into complaint-ready cases with artefacts for cybercrime portals and regulators."
                dark={isDark}
              />
            </div>
          </div>
        </section>

        {/* BOTTOM CTA + FOOTER */}
        <section
          ref={bottomCtaRef}
          id="resources"
          className="pb-10 pt-8"
          style={{
            background: isDark
              ? "linear-gradient(180deg, rgba(5,7,15,1), rgba(5,7,15,1))"
              : undefined,
          }}
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionDivider index="04" label="Get started" dark={isDark} />

            <HoverScale>
              <div className="rounded-3xl bg-gradient-to-r from-sky-500 via-sky-400 to-emerald-400 px-6 py-8 text-slate-950 shadow-xl shadow-sky-500/40 sm:px-8">
                <h3 className="text-lg font-semibold sm:text-xl">
                  Give scammers someone else to talk to.
                </h3>
                <p className="mt-2 max-w-xl text-xs sm:text-[13px]">
                  Onboard in minutes. No security team required. Start with a test
                  honeypot identity and watch the first scam land in a safe inbox.
                </p>

                <div className="mt-5 flex flex-wrap gap-3 text-xs">
                  <button
                    onClick={() => router.push("/signup")}
                    className="rounded-full bg-slate-950 px-4 py-2 font-semibold text-sky-400 shadow-sm hover:bg-slate-900"
                  >
                    Create your free account
                  </button>
                  <button
                    onClick={() => router.push("/login")}
                    className="rounded-full border border-slate-900/60 px-4 py-2 font-medium text-slate-950 hover:bg-slate-900/10"
                  >
                    Login to existing workspace
                  </button>
                </div>
              </div>
            </HoverScale>
          </div>

          <footer
            className={
              isDark ? "mt-8 border-t border-white/10" : "mt-8 border-t border-slate-200/80"
            }
          >
            <div
              className={
                isDark
                  ? "mx-auto flex max-w-6xl items-center gap-2 px-4 py-4 text-[11px] text-slate-400 sm:px-6 lg:px-8"
                  : "mx-auto flex max-w-6xl items-center gap-2 px-4 py-4 text-[11px] text-slate-500 sm:px-6 lg:px-8"
              }
            >
              <div className="flex items-center gap-2">
                <div className="relative h-5 w-5">
                  <div className="absolute inset-0 rounded-md bg-sky-500/20 blur-[5px]" />
                  <div className="relative h-5 w-5 rounded-md bg-transparent">
                    <Image
                      src="/xenotrace_logo_transparent.png"
                      alt="Xenotrace logo"
                      fill
                      className="object-contain"
                    />
                  </div>
                </div>
                <span className={isDark ? "font-medium text-slate-300" : "font-medium text-slate-700"}>
                  Xenotrace
                </span>
              </div>

              {/* ✅ hydration-safe year */}
              <span className="ml-auto" suppressHydrationWarning>
                © {new Date().getFullYear()} Xenotrace
              </span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                UI PIECES                                   */
/* -------------------------------------------------------------------------- */

function NavLink({
  label,
  active,
  onClick,
  dark,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  dark: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={
        active
          ? dark
            ? "rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
            : "rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-50"
          : dark
          ? "rounded-full px-3 py-1.5 text-xs text-slate-200/80 hover:bg-white/5"
          : "rounded-full px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
      }
    >
      {label}
    </button>
  );
}

function SectionDivider({
  index,
  label,
  dark,
}: {
  index: string;
  label: string;
  dark: boolean;
}) {
  return (
    <div className="mb-8 flex items-center gap-3">
      <div
        className={
          dark
            ? "h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent"
            : "h-px flex-1 bg-gradient-to-r from-transparent via-slate-300 to-transparent"
        }
      />
      <span
        className={
          dark
            ? "inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-200/90"
            : "inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-600"
        }
      >
        <span
          className={
            dark
              ? "flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/15 text-[11px] font-semibold text-sky-300"
              : "flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-[11px] font-semibold text-sky-600"
          }
        >
          {index}
        </span>
        <span>{label}</span>
      </span>
      <div
        className={
          dark
            ? "h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent"
            : "h-px flex-1 bg-gradient-to-r from-transparent via-slate-300 to-transparent"
        }
      />
    </div>
  );
}

function HoverScale({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -2 }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
    >
      {children}
    </motion.div>
  );
}

function MiniStat({
  label,
  value,
  trend,
  dark,
}: {
  label: string;
  value: string;
  trend: string;
  dark: boolean;
}) {
  return (
    <div className={dark ? "rounded-2xl bg-white/5 p-3" : "rounded-2xl bg-slate-50 p-3"}>
      <p className={dark ? "text-[11px] text-slate-300/80" : "text-[11px] text-slate-600"}>{label}</p>
      <p className={dark ? "mt-1 text-lg font-semibold text-white" : "mt-1 text-lg font-semibold text-slate-900"}>{value}</p>
      <p className="mt-0.5 text-[10px] text-sky-400">{trend}</p>
    </div>
  );
}

function MiniIncidentRow({
  title,
  tag,
  dark,
}: {
  title: string;
  tag: string;
  dark: boolean;
}) {
  return (
    <div className="flex gap-2">
      <div className="mt-0.5 h-7 w-1 rounded-full bg-gradient-to-b from-sky-400 to-sky-500" />
      <div className="flex-1">
        <p className={dark ? "text-[11px] text-slate-100" : "text-[11px] text-slate-800"}>{title}</p>
        <p className={dark ? "text-[10px] text-slate-400" : "text-[10px] text-slate-600"}>{tag}</p>
      </div>
    </div>
  );
}

function StripItem({
  big,
  small,
  dark,
}: {
  big: string;
  small: string;
  dark: boolean;
}) {
  return (
    <div>
      <div className="text-2xl font-semibold text-sky-400">{big}</div>
      <p className={dark ? "mt-1 text-[12px] text-slate-300/80" : "mt-1 text-[12px] text-slate-600"}>{small}</p>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  body,
  dark,
}: {
  icon: string;
  title: string;
  body: string;
  dark: boolean;
}) {
  return (
    <HoverScale>
      <div
        className={
          dark
            ? "h-full rounded-2xl border border-white/10 bg-white/5 p-4 text-sm shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
            : "h-full rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-lg shadow-slate-200/80"
        }
      >
        <div className={dark ? "flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-lg" : "flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-lg"}>
          {icon}
        </div>
        <h3 className={dark ? "mt-3 text-[15px] font-semibold text-white" : "mt-3 text-[15px] font-semibold text-slate-900"}>{title}</h3>
        <p className={dark ? "mt-2 text-[13px] leading-relaxed text-slate-300/85" : "mt-2 text-[13px] leading-relaxed text-slate-600"}>{body}</p>
      </div>
    </HoverScale>
  );
}

function StepTile({
  step,
  title,
  body,
  dark,
}: {
  step: string;
  title: string;
  body: string;
  dark: boolean;
}) {
  return (
    <HoverScale>
      <div className={dark ? "rounded-2xl border border-white/10 bg-white/5 p-4 text-sm" : "rounded-2xl border border-slate-200 bg-white p-4 text-sm"}>
        <div className="flex items-start gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-sky-400 text-[11px] font-bold text-slate-950">
            {step}
          </div>
          <div>
            <h3 className={dark ? "text-[15px] font-semibold text-white" : "text-[15px] font-semibold text-slate-900"}>{title}</h3>
            <p className={dark ? "mt-1 text-[13px] leading-relaxed text-slate-300/85" : "mt-1 text-[13px] leading-relaxed text-slate-600"}>{body}</p>
          </div>
        </div>
      </div>
    </HoverScale>
  );
}
