import type { Account } from '../game/accounts';

export interface Snap { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
export interface Coll {
  doc(id: string): { set(d: Record<string, unknown>): Promise<void> };
  onSnapshot(ok: (s: { docs: Snap[]; metadata: { fromCache: boolean } }) => void, no?: (e: { code: string }) => void): () => void;
}
/** What the Google-account bundle (cloud.js) offers the app. */
export interface Cloud {
  signIn(): Promise<Account>;
  signOut(): Promise<void>;
  /** The signed-in user's id, once the saved session has been restored. */
  userId(): Promise<string | null>;
  collection(path: string): Coll;
}
declare global { interface Window { primaCloud?: Cloud } }
