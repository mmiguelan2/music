import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getFirestore,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import type { AuthUserProfile, LibraryState } from "../types/music";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

const ADMIN_EMAIL = (
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) || ""
)
  .trim()
  .toLowerCase();

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

function ensureFirebase(): { auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured()) return null;
  if (!app) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
  return auth && db ? { auth, db } : null;
}

async function resolveIsAdmin(user: User, firestore: Firestore): Promise<boolean> {
  const email = (user.email || "").trim().toLowerCase();
  if (ADMIN_EMAIL && email === ADMIN_EMAIL) return true;
  if (!email) return false;
  try {
    const token = await user.getIdTokenResult();
    if (token.claims.admin === true) return true;
    const adminSnap = await getDoc(doc(firestore, "admins", email));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export function subscribeAuth(
  callback: (profile: AuthUserProfile | null) => void
): () => void {
  const services = ensureFirebase();
  if (!services) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, async (user) => {
    if (!user) {
      callback(null);
      return;
    }
    const isAdmin = await resolveIsAdmin(user, services.db);
    callback({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      isAdmin,
    });
  });
}

export async function signInWithGoogle(): Promise<void> {
  const services = ensureFirebase();
  if (!services) {
    throw new Error("Firebase para MY MUSIC aún no está configurado en .env.");
  }
  const provider = new GoogleAuthProvider();
  await signInWithPopup(services.auth, provider);
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const services = ensureFirebase();
  if (!services) {
    throw new Error("Firebase para MY MUSIC aún no está configurado en .env.");
  }
  await signInWithEmailAndPassword(services.auth, email.trim(), password);
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string
): Promise<void> {
  const services = ensureFirebase();
  if (!services) {
    throw new Error("Firebase para MY MUSIC aún no está configurado en .env.");
  }
  const cred = await createUserWithEmailAndPassword(
    services.auth,
    email.trim(),
    password
  );
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim() });
  }
}

export async function signOutAccount(): Promise<void> {
  const services = ensureFirebase();
  if (!services) return;
  await signOut(services.auth);
}

export async function loadCloudLibrary(uid: string): Promise<LibraryState | null> {
  const services = ensureFirebase();
  if (!services) return null;
  const snap = await getDoc(doc(services.db, "users", uid, "library", "state"));
  if (!snap.exists()) return null;
  return snap.data() as LibraryState;
}

export async function saveCloudLibrary(uid: string, state: LibraryState): Promise<void> {
  const services = ensureFirebase();
  if (!services) return;
  await setDoc(
    doc(services.db, "users", uid, "library", "state"),
    {
      ...state,
      syncedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}
