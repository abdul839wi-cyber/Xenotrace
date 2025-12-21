"use client";

import React, { useMemo, useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";

import { ThemeProvider, useTheme } from "./theme-context";

import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { apiFetch } from "@/lib/apiClient";

const nav = [
  { href: "/app", label: "Dashboard", icon: "📊" },
  { href: "/app/company", label: "Company", icon: "🏢" },
  { href: "/app/attacks", label: "Attacks", icon: "🛡️" },
  { href: "/app/complaints", label: "Complaints", icon: "📂" },
  { href: "/app/trends", label: "Trends", icon: "📈" },
  { href: "/app/settings", label: "Settings", icon: "⚙️" },
];

type AppLayoutProps = {
  children: ReactNode;
};

// Outer wrapper only to provide theme
export default function AppLayout({ children }: AppLayoutProps) {
  return (
    <ThemeProvider>
      <AppShell>{children}</AppShell>
    </ThemeProvider>
  );
}

function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";

  // ✅ Protect all /app routes: if not logged in -> /login
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let alive = true;

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!alive) return;

      // not logged in -> go login
      if (!user) {
        router.replace("/login");
        setAuthChecked(true);
        return;
      }

      // logged in -> call snapshot ONCE per tab session
      try {
        const key = "xeno_security_snapshot_done";
        const done = typeof window !== "undefined" ? sessionStorage.getItem(key) : "1";

        if (!done) {
          // apiFetch returns JSON already. No .json() here.
          await apiFetch<{ ok?: boolean }>("/api/security/snapshot", { method: "POST" });
          sessionStorage.setItem(key, "1");
        }
      } catch (e) {
        // don't block the app if snapshot fails
        console.error("snapshot post failed", e);
      }

      setAuthChecked(true);
    });

    return () => {
      alive = false;
      unsub();
    };
  }, [router]);

  const current = useMemo(() => {
    return nav.find((n) => {
      if (n.href === "/app") return pathname === "/app";
      return pathname === n.href || pathname.startsWith(n.href + "/");
    });
  }, [pathname]);

  const toggleTheme = () => setTheme(isDark ? "light" : "dark");

  const handleLogout = async () => {
    try {
      await signOut(auth);
      // clear snapshot marker so next login records new snapshot
      try {
        sessionStorage.removeItem("xeno_security_snapshot_done");
      } catch {}
      router.push("/login");
    } catch {
      router.push("/login");
    }
  };

  // while checking auth, don't render (prevents flicker)
  if (!authChecked) return null;

  return (
    <div
      className={`relative flex h-screen overflow-hidden ${
        isDark ? "bg-slate-950 text-slate-50" : "bg-slate-100 text-slate-900"
      }`}
    >
      {/* global background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        {isDark ? (
          <>
            <div className="absolute -top-28 -left-28 h-80 w-80 rounded-full bg-sky-500/25 blur-3xl" />
            <div className="absolute bottom-[-40px] right-[-40px] h-96 w-96 rounded-full bg-indigo-500/25 blur-3xl" />
            <div
              className="absolute inset-0 opacity-[0.12]"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(56,189,248,0.22) 1px, transparent 0)",
                backgroundSize: "28px 28px",
              }}
            />
          </>
        ) : (
          <>
            <div className="absolute -top-28 -left-28 h-80 w-80 rounded-full bg-sky-200/70 blur-3xl" />
            <div className="absolute bottom-[-40px] right-[-40px] h-96 w-96 rounded-full bg-cyan-200/70 blur-3xl" />
            <div
              className="absolute inset-0 opacity-[0.12]"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(56,189,248,0.18) 1px, transparent 0)",
                backgroundSize: "28px 28px",
              }}
            />
          </>
        )}
      </div>

      {/* SIDEBAR (slides on mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r px-4 py-4 backdrop-blur-xl transition-transform duration-200 md:static md:h-full md:translate-x-0 md:overflow-y-auto ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        } ${
          isDark
            ? "border-slate-800/80 bg-slate-950/88"
            : "border-slate-200/80 bg-white/95 shadow-sm"
        }`}
      >
        {/* Logo + workspace name */}
        <div className="mb-4 flex select-none items-center gap-2 px-1">
          <div className="relative h-8 w-8">
            <div className="absolute inset-0 rounded-xl bg-sky-500/15 blur-[8px]" />
            <div className="relative h-8 w-8 rounded-xl bg-transparent">
              <Image
                src="/xenotrace_logo_transparent.png"
                alt="Xenotrace"
                width={32}
                height={32}
                className="object-contain"
                priority
              />
            </div>
          </div>

          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight">Xenotrace</p>
            <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Demo MSME workspace
            </p>
          </div>
        </div>

        {/* Workspace status pill */}
        <div
          className={`mb-4 rounded-2xl border px-3 py-2 text-[11px] ${
            isDark
              ? "border-sky-500/30 bg-slate-950/70 shadow-md shadow-sky-900/40"
              : "border-sky-200 bg-sky-50/95 text-slate-800 shadow-sm"
          }`}
        >
          <p className="flex items-center gap-2">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400/15">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="font-medium">
              Honeypot monitoring: <span className="text-emerald-400">Live</span>
            </span>
          </p>
          <p className={`mt-1 text-[10px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
            Activity from traps is updated in near-real time.
          </p>
        </div>

        {/* Theme toggle (sidebar) */}
        <button
          type="button"
          onClick={toggleTheme}
          className={`mb-6 inline-flex w-full items-center justify-between rounded-2xl border px-3 py-2 text-[11px] transition ${
            isDark
              ? "border-slate-800 bg-slate-900/55 text-slate-200 hover:bg-slate-900/75"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
          aria-label="Toggle theme"
        >
          <span className="font-medium">Theme</span>
          <span className="inline-flex items-center gap-2">
            <span className={isDark ? "text-base" : "text-base text-amber-500"}>{isDark ? "🌙" : "☀️"}</span>
            <span className={isDark ? "text-slate-300" : "text-slate-600"}>{isDark ? "Dark" : "Light"}</span>
          </span>
        </button>

        {/* Nav label */}
        <p
          className={`mb-2 px-1 text-[11px] font-medium uppercase tracking-[0.15em] ${
            isDark ? "text-slate-500" : "text-slate-400"
          }`}
        >
          Workspace
        </p>

        {/* NAV LINKS */}
        <nav className="space-y-1.5">
          {nav.map((item) => {
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname === item.href || pathname.startsWith(item.href + "/");

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`group flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? "bg-gradient-to-r from-sky-500 to-emerald-400 text-slate-950 shadow-lg shadow-sky-500/35"
                    : isDark
                    ? "text-slate-200 hover:bg-slate-900/80 hover:text-slate-50"
                    : "text-slate-700 hover:bg-sky-50 hover:text-slate-900"
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg text-base ${
                    active
                      ? "bg-slate-950/20"
                      : isDark
                      ? "bg-slate-900 text-slate-300 group-hover:bg-slate-800"
                      : "bg-slate-100 text-slate-700 group-hover:bg-slate-200"
                  }`}
                >
                  {item.icon}
                </span>
                <span className="flex-1 truncate">{item.label}</span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-slate-900/70" />}
              </Link>
            );
          })}
        </nav>

        {/* bottom user / logout */}
        <div className="mt-auto pt-5">
          <Link
            href="/app/profile"
            onClick={() => setSidebarOpen(false)}
            className={`mb-3 block rounded-2xl border px-3 py-2.5 transition ${
              isDark
                ? "border-slate-800 bg-slate-900/60 hover:bg-slate-900/80"
                : "border-slate-200 bg-slate-50 hover:bg-white"
            }`}
            aria-label="Open profile"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/20 text-xs font-semibold text-sky-300">
                AR
              </div>
              <div className="leading-tight">
                <p className="text-[13px] font-medium">Abdul Rahman</p>
                <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Workspace owner
                </p>
              </div>
              <span className={`ml-auto text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>→</span>
            </div>
          </Link>

          <button
            className={`flex w-full items-center justify-center rounded-full border px-3 py-2 text-xs font-medium ${
              isDark
                ? "border-slate-700 bg-slate-950/70 text-slate-200 hover:border-sky-500 hover:text-sky-300"
                : "border-slate-300 bg-white text-slate-800 hover:border-sky-500 hover:text-sky-600"
            }`}
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </aside>

      {/* OVERLAY when sidebar open on mobile */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-20 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* MAIN AREA */}
      <div className="flex flex-1 flex-col">
        {/* Mobile top bar */}
        <header
          className={`flex h-12 items-center gap-3 border-b px-4 backdrop-blur md:hidden ${
            isDark ? "border-slate-800/80 bg-slate-950/90" : "border-slate-200/80 bg-white/95"
          }`}
        >
          <button
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
              isDark
                ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
            }`}
            onClick={() => setSidebarOpen((v) => !v)}
          >
            <span className="sr-only">Toggle navigation</span>
            <div className="space-y-0.5">
              <span className="block h-0.5 w-3 rounded bg-current" />
              <span className="block h-0.5 w-3 rounded bg-current" />
              <span className="block h-0.5 w-3 rounded bg-current" />
            </div>
          </button>

          <span className="text-sm font-medium">{current?.label ?? "Xenotrace"}</span>

          <button
            type="button"
            onClick={toggleTheme}
            className={`ml-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] ${
              isDark ? "border-slate-700 bg-slate-900/70 text-slate-200" : "border-slate-200 bg-white text-slate-700"
            }`}
            aria-label="Toggle theme"
          >
            <span className={isDark ? "text-base" : "text-base text-amber-500"}>{isDark ? "🌙" : "☀️"}</span>
            {isDark ? "Dark" : "Light"}
          </button>
        </header>

        {/* Scrollable content area */}
        <main
          className={`flex-1 overflow-y-auto p-4 md:p-6 ${
            isDark
              ? "bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.08),_transparent_55%),radial-gradient(circle_at_bottom,_rgba(129,140,248,0.08),_transparent_55%)]"
              : "bg-transparent"
          }`}
        >
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
