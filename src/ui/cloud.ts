import { FIREBASE } from '../cloud/config';
import type { Cloud } from '../cloud/types';

/** Accounts exist only on our own hosting. claude.ai already knows who is playing. */
export const accountsOn = () => !!FIREBASE && !window.claude;

let loading: Promise<Cloud | null> | null = null;
/** Fetch cloud.js without holding up the game. Null when it cannot be had (first visit offline). */
export function loadCloud(): Promise<Cloud | null> {
  if (!accountsOn()) return Promise.resolve(null);
  return (loading ??= new Promise(done => {
    const s = document.createElement('script');
    s.src = 'cloud.js';
    s.onload = () => done(window.primaCloud ?? null);
    s.onerror = () => { loading = null; s.remove(); done(null); };
    document.head.append(s);
  }));
}
