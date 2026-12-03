import { useSyncExternalStore } from 'react';
import { getTokenExpiry, getValidToken, subscribeToken } from './token';

// setTimeout accepts at most a 32-bit signed delay.
const MAX_TIMER_MS = 2_147_483_647;

function subscribe(listener: () => void): () => void {
  const unsubscribe = subscribeToken(listener);
  const token = getValidToken();
  const expiry = token ? getTokenExpiry(token) : null;
  // Re-read the token when it expires so the protected pages close on their own.
  const timer =
	expiry !== null ? window.setTimeout(listener, Math.min(Math.max(expiry - Date.now(), 0) + 50, MAX_TIMER_MS)) : 0;

  return () => {
	window.clearTimeout(timer);
	unsubscribe();
  };
}

function getSnapshot(): string | null {
  return getValidToken();
}

/** The current valid seller token (null when missing or expired); re-renders on login, logout, 401 and expiry. */
export function useSellerToken(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
