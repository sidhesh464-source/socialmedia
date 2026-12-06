import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

let isFirebaseConfigured = false;
let db = null;
let auth = null;

function initFirebaseAdmin() {
  if (admin.apps.length > 0) {
    isFirebaseConfigured = true;
    db = admin.firestore();
    auth = admin.auth();
    return;
  }

  try {
    const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    if (serviceAccountPath && fs.existsSync(path.resolve(serviceAccountPath))) {
      const serviceAccount = JSON.parse(
        fs.readFileSync(path.resolve(serviceAccountPath), 'utf8')
      );
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      isFirebaseConfigured = true;
    } else if (
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY &&
      !process.env.FIREBASE_PROJECT_ID.includes('your-firebase-project-id')
    ) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
      isFirebaseConfigured = true;
    }

    if (isFirebaseConfigured) {
      db = admin.firestore();
      auth = admin.auth();
      console.log('[Firebase Admin] Connected to Cloud Firestore & Auth');
    } else {
      console.warn(
        '[Firebase Admin] No valid credentials found. Running in Local Simulation Fallback mode.'
      );
    }
  } catch (err) {
    console.error('[Firebase Admin] Initialization error:', err.message);
    isFirebaseConfigured = false;
  }
}

initFirebaseAdmin();

export { admin, db, auth, isFirebaseConfigured };
