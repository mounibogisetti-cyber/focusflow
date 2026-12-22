import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Auto-detect long-polling prevents WebChannel 10s timeouts inside iframes,
// proxies, and browsers where persistent streaming connections stall.
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId
);

export const auth = getAuth(app);
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to Firebase default persistence if storage is restricted
  });
}
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isOfflineFirestoreError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  return (
    code === 'unavailable' ||
    /client is offline|could not reach cloud firestore|failed to get document because the client is offline|network|unavailable/i.test(
      message
    )
  );
}

export async function testConnection(): Promise<boolean> {
  const ref = doc(db, 'test', 'connection');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await getDocFromServer(ref);
      return true;
    } catch (error) {
      if (isOfflineFirestoreError(error)) {
        if (attempt === 0) {
          try {
            await enableNetwork(db);
          } catch {
            // Ignore network re-enable error before retry
          }
          await new Promise((resolve) => window.setTimeout(resolve, 1200));
          continue;
        }
        console.warn(
          'Cloud Firestore backend is temporarily unreachable; using local workspace until reconnected.'
        );
        return false;
      }
      // Permission denied on default-deny test path indicates the server responded normally.
      return true;
    }
  }
  return false;
}

if (typeof window !== 'undefined') {
  void testConnection();
}
