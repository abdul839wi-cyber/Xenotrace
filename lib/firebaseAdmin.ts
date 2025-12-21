// lib/firebaseAdmin.ts
import admin from "firebase-admin";

/**
 * Prevent re-init across Next.js hot reloads.
 * (Turbopack / Fast Refresh can re-evaluate modules.)
 */
declare global {
  // eslint-disable-next-line no-var
  var __XENO_ADMIN_APP__: admin.app.App | undefined;
  // eslint-disable-next-line no-var
  var __XENO_ADMIN_SETTINGS_DONE__: boolean | undefined;
}

/* -------------------- helpers -------------------- */

function getPrivateKey(): string | undefined {
  const key = process.env.FIREBASE_PRIVATE_KEY;
  if (!key) return undefined;

  // Support both escaped "\n" and real newlines
  return key.replace(/\\n/g, "\n");
}

function initAdmin(): admin.app.App {
  // 1️⃣ Reuse cached global instance (best case)
  if (global.__XENO_ADMIN_APP__) {
    return global.__XENO_ADMIN_APP__;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = getPrivateKey();

  const hasExplicitCreds = Boolean(projectId && clientEmail && privateKey);
  const hasADC =
    Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS) ||
    Boolean(process.env.GOOGLE_CLOUD_PROJECT);

  if (!hasExplicitCreds && !hasADC) {
    throw new Error(
      "Firebase Admin not configured. Provide either:\n" +
        "- FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY\n" +
        "OR\n" +
        "- Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS)."
    );
  }

  // 2️⃣ Reuse existing initialized app if present
  let app: admin.app.App;

  if (admin.apps.length > 0) {
    app = admin.app();
  } else {
    app = admin.initializeApp({
      credential: hasExplicitCreds
        ? admin.credential.cert({
            projectId,
            clientEmail,
            privateKey,
          })
        : admin.credential.applicationDefault(),
    });
  }

  // 3️⃣ Cache globally for hot reload safety
  global.__XENO_ADMIN_APP__ = app;
  return app;
}

/* -------------------- init -------------------- */

const app = initAdmin();

/* -------------------- exports -------------------- */

export const adminAuth = admin.auth(app);
export const adminDb = admin.firestore(app);

/**
 * Firestore settings MUST be called only once.
 * Multiple calls can crash API routes with 500s.
 */
if (!global.__XENO_ADMIN_SETTINGS_DONE__) {
  adminDb.settings({
    ignoreUndefinedProperties: true,
  });
  global.__XENO_ADMIN_SETTINGS_DONE__ = true;
}

export default admin;
