// lib/firebase.ts
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import {
  getFirestore,
  type Firestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAbCQX5QWPkDYtGI-5fe1hqz3wRx40Ixgk",
  authDomain: "xenotrace-dd10d.firebaseapp.com",
  projectId: "xenotrace-dd10d",
  storageBucket: "xenotrace-dd10d.appspot.com",
  messagingSenderId: "95069029226",
  appId: "1:95069029226:web:d9f83b9d0795b138369b13",
};

// ✅ prevent re-init on hot reload
const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// ✅ Auth
export const auth: Auth = getAuth(app);

/**
 * ✅ Firestore (client)
 * - Uses persistent cache + multi-tab manager when possible (browser only)
 * - Falls back to regular getFirestore in environments where persistence isn't available
 */
export const db: Firestore = (() => {
  // Next.js: this file can be imported in server bundles accidentally.
  // Guard so we don’t attempt IndexedDB persistence on the server.
  if (typeof window === "undefined") {
    return getFirestore(app);
  }

  try {
    // Modern persistence API (v10+)
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    // If Firestore was already initialized (hot reload) or persistence fails
    return getFirestore(app);
  }
})();
