import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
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

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export interface InviteRecord {
  id: string;
  type: "uid" | "email";
  note?: string;
  invitedAt?: string;
}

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

/**
 * Resolves admin and invitation membership strictly against Firebase Auth claims
 * and Firestore documents (admins/{email}, members/{uid}, invites/{email}).
 * Never trusts client VITE_* variables or localStorage for authorization.
 */
export async function resolveUserAuthorization(
  user: User,
  firestore: Firestore,
  checkDocExists?: (col: string, id: string) => Promise<boolean>
): Promise<{ isAdmin: boolean; isInvited: boolean }> {
  const existsIn =
    checkDocExists ||
    (async (col: string, id: string) => {
      const snap = await getDoc(doc(firestore, col, id));
      return snap.exists();
    });

  const email = (user.email || "").trim().toLowerCase();
  let isAdmin = false;

  try {
    const token = await user.getIdTokenResult();
    if (token.claims.admin === true) {
      isAdmin = true;
    } else if (email) {
      isAdmin = await existsIn("admins", email);
    }
  } catch {
    isAdmin = false;
  }

  if (isAdmin) {
    return { isAdmin: true, isInvited: true };
  }

  try {
    if (await existsIn("members", user.uid)) {
      return { isAdmin: false, isInvited: true };
    }
  } catch {
    // Continue to verified email invite check
  }

  if (email && user.emailVerified) {
    try {
      if (await existsIn("invites", email)) {
        return { isAdmin: false, isInvited: true };
      }
    } catch {
      // Not invited
    }
  }

  return { isAdmin: false, isInvited: false };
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
    const { isAdmin, isInvited } = await resolveUserAuthorization(user, services.db);
    callback({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      isAdmin,
      isInvited,
    });
  });
}

export async function signInWithGoogle(): Promise<void> {
  const services = ensureFirebase();
  if (!services) {
    throw new Error("Firebase para MY MUSIC aún no está configurado.");
  }
  const provider = new GoogleAuthProvider();
  await signInWithPopup(services.auth, provider);
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const services = ensureFirebase();
  if (!services) {
    throw new Error("Firebase para MY MUSIC aún no está configurado.");
  }
  await signInWithEmailAndPassword(services.auth, email.trim(), password);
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

export async function inviteMemberByUid(uid: string, note?: string): Promise<void> {
  const services = ensureFirebase();
  if (!services) throw new Error("Firebase no configurado.");
  const cleanUid = uid.trim();
  if (!cleanUid) throw new Error("Ingresa un UID válido.");
  await setDoc(doc(services.db, "members", cleanUid), {
    uid: cleanUid,
    note: note?.trim() || "Invitado aprobado",
    invitedAt: new Date().toISOString(),
  });
}

export async function inviteMemberByEmail(email: string, note?: string): Promise<void> {
  const services = ensureFirebase();
  if (!services) throw new Error("Firebase no configurado.");
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Ingresa un correo válido.");
  }
  await setDoc(doc(services.db, "invites", cleanEmail), {
    email: cleanEmail,
    note: note?.trim() || "Invitación por correo",
    invitedAt: new Date().toISOString(),
  });
}

export async function revokeInviteRecord(
  id: string,
  type: "uid" | "email"
): Promise<void> {
  const services = ensureFirebase();
  if (!services) return;
  await deleteDoc(doc(services.db, type === "uid" ? "members" : "invites", id));
}

export async function listInvitedRecords(): Promise<InviteRecord[]> {
  const services = ensureFirebase();
  if (!services) return [];
  const [membersSnap, invitesSnap] = await Promise.all([
    getDocs(collection(services.db, "members")),
    getDocs(collection(services.db, "invites")),
  ]);
  const out: InviteRecord[] = [];
  membersSnap.forEach((d) => {
    const data = d.data() as { note?: string; invitedAt?: string };
    out.push({ id: d.id, type: "uid", note: data.note, invitedAt: data.invitedAt });
  });
  invitesSnap.forEach((d) => {
    const data = d.data() as { note?: string; invitedAt?: string };
    out.push({ id: d.id, type: "email", note: data.note, invitedAt: data.invitedAt });
  });
  return out;
}
