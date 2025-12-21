"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { apiFetch } from "@/lib/apiClient";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);

  // Prevent duplicate calls during re-renders / route changes
  const snapshotPostedRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!mounted) return;

      const isLogin = pathname === "/login";
      const isSignup = pathname === "/signup";
      const isAuthPage = isLogin || isSignup;

      // If your protected area is /app, treat everything else as public
      const isAppRoute = pathname === "/app" || pathname.startsWith("/app/");

      // ✅ Not logged in → protect /app routes
      if (!user && isAppRoute) {
        setChecking(false);
        router.replace("/login");
        return;
      }

      // ✅ Logged in → prevent returning to /login or /signup
      if (user && isAuthPage) {
        setChecking(false);
        router.replace("/app");
        return;
      }

      // ✅ Logged in inside /app → record security snapshot once per tab session
      if (user && isAppRoute && !snapshotPostedRef.current) {
        snapshotPostedRef.current = true;

        const key = "xeno_security_snapshot_done";
        const done = sessionStorage.getItem(key);

        if (!done) {
          try {
            // apiFetch should attach Firebase ID token if you implemented it that way
            await apiFetch("/api/security/snapshot", { method: "POST" });
            sessionStorage.setItem(key, "1");
          } catch (err) {
            // Don’t block the app if snapshot fails
            console.error("Security snapshot POST failed:", err);
          }
        }
      }

      setChecking(false);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [router, pathname]);

  if (checking) return null; // replace with loader if you want
  return <>{children}</>;
}
