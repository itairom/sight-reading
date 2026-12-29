// Built on its own into dist/app/cloud.js, so the single-file build on claude.ai never carries Firebase.
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, initializeFirestore, onSnapshot, setDoc } from 'firebase/firestore';
import { FIREBASE } from './config';
import type { Cloud } from './types';

const app = initializeApp(FIREBASE!), auth = getAuth(app), db = initializeFirestore(app, {});

window.primaCloud = {
  async signIn() {
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
    return { id: user.uid, name: user.displayName ?? user.email ?? '' };
  },
  signOut: () => signOut(auth),
  async userId() { await auth.authStateReady(); return auth.currentUser?.uid ?? null; },
  // the same shape as the claude.ai store, so one sync loop serves both.
  // The state travels as text because Firestore refuses arrays inside arrays (reading.hist).
  collection: path => ({
    doc: id => ({ set: d => setDoc(doc(db, path, id), { kind: d.kind, state: JSON.stringify(d.state) }) }),
    onSnapshot: (ok, no) => onSnapshot(collection(db, path), { includeMetadataChanges: true }, s => ok({
      metadata: { fromCache: s.metadata.fromCache },
      docs: s.docs.map(x => ({ id: x.id, exists: true, data: () => ({ kind: x.data().kind, state: JSON.parse(x.data().state) }) })),
    }), no),
  }),
} satisfies Cloud;
