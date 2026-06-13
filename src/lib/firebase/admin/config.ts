import 'server-only';
import admin from 'firebase-admin';
import type { Auth } from 'firebase-admin/auth';
import { type Firestore, Timestamp } from 'firebase-admin/firestore';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Initializes and returns the Firebase Admin App instance (singleton).
 * Enhanced to handle local service account files, raw JSON, and base64 JSON.
 */
function getFirebaseAdminApp(): admin.app.App {
  if (admin.apps.length > 0) {
    return admin.apps[0]!;
  }

  // 1. Try Environment Variable (Production/CI)
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      let serviceAccount;
      const rawValue = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      
      // Try parsing as raw JSON first, fallback to base64
      try {
        serviceAccount = JSON.parse(rawValue);
      } catch (e) {
        const decoded = Buffer.from(rawValue, 'base64').toString('utf-8');
        serviceAccount = JSON.parse(decoded);
      }

      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
      }

      return admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: serviceAccount.project_id,
      });
    } catch (e: any) {
      console.error('[Firebase Admin] Error initializing with FIREBASE_SERVICE_ACCOUNT_JSON:', e.message);
    }
  }

  // 2. Try Local Service Account File (Development in Firebase Studio)
  const localKeyPath = path.join(process.cwd(), 'secrets', 'serviceAccountKey.json');
  if (fs.existsSync(localKeyPath)) {
    try {
      const serviceAccount = JSON.parse(fs.readFileSync(localKeyPath, 'utf8'));
      return admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: serviceAccount.project_id,
      });
    } catch (e: any) {
      console.error('[Firebase Admin] Error initializing with local key file:', e.message);
    }
  }

  // 3. Fallback to Application Default (Google Cloud environment)
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE) {
    try {
      return admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      });
    } catch (e: any) {
      console.error('[Firebase Admin] Error initializing with applicationDefault:', e.message);
    }
  }

  // 4. Critical Failure
  throw new Error(
    '[Firebase Admin] CRITICAL: No credentials found. Verify FIREBASE_SERVICE_ACCOUNT_JSON or secrets/serviceAccountKey.json'
  );
}

const adminApp = getFirebaseAdminApp();
const adminAuth: Auth = adminApp.auth();
const adminFirestore: Firestore = adminApp.firestore();

export {
  adminApp,
  adminAuth,
  adminFirestore,
  Timestamp as AdminTimestamp,
};
