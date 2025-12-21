import admin from "firebase-admin";

function getDecoyAdminApp(): admin.app.App {
  const existing = admin.apps.find(
    (app): app is admin.app.App => !!app && app.name === "decoy"
  );

  if (existing) return existing;

  const projectId = process.env.DECOY_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.DECOY_FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.DECOY_FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Missing DECOY_FIREBASE_* env vars");
  }

  return admin.initializeApp(
    {
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    },
    "decoy"
  );
}

export function decoyDb() {
  return admin.firestore(getDecoyAdminApp());
}
