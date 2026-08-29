/* ── Persistence layer ───────────────────────────────────────────────────
   Stands in for PostgreSQL + SQLAlchemy in the demo. The service layer
   (api.ts) only talks to this module, so swapping in a real database
   connection never touches the frontend. */

import type { DB, Merchant, User } from "../lib/types";
import { seedWorkspace } from "./seed";

const DB_KEY = "revpilot.db.v1";
const SESSION_KEY = "revpilot.session.v1";

export interface Session {
  token: string;
  userId: string;
  merchantId: string;
  createdAt: number;
}

let cache: DB | null = null;

export function getDB(): DB {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed.version === 1) {
        /* Failure simulations are session-scoped developer tools. They must
           never resurrect from storage — a stale "network down" flag would
           brick the app across reloads with no visible way back. */
        if (parsed.settings) {
          parsed.settings.simulateNetworkFailure = false;
          parsed.settings.simulateProviderFailure = false;
        }
        cache = parsed;
        return cache;
      }
    }
  } catch {
    /* corrupted store — reseed */
  }
  cache = seedWorkspace();
  persist();
  return cache;
}

export function persist(): void {
  if (!cache) return;
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(cache));
  } catch {
    /* storage full — keep in-memory copy alive */
  }
}

export function resetWorkspace(): DB {
  cache = seedWorkspace();
  persist();
  return cache;
}

/* ── session ───────────────────────────────────────────────────────────── */

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(s));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function sessionUser(): { user: User; merchant: Merchant } | null {
  const s = getSession();
  if (!s) return null;
  const db = getDB();
  const user = db.users.find((u) => u.id === s.userId);
  if (!user) return null;
  const { passwordHash: _ph, ...pub } = user;
  void _ph;
  return { user: pub, merchant: db.merchant };
}
