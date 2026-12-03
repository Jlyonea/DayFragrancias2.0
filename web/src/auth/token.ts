// Seller session token (JWT issued by the seller-auth function). The server validates it on every call;
// the client only checks "exp" to decide whether the protected pages may render at all.

export const TOKEN_STORAGE_KEY = 'dayfrag.sellerToken';

type Listener = () => void;
const listeners = new Set<Listener>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
	return null;
  }

  try {
	const payload: unknown = JSON.parse(decodeBase64Url(parts[1]));
	return payload !== null && typeof payload === 'object' && !Array.isArray(payload)
	  ? (payload as Record<string, unknown>)
	  : null;
  } catch {
	return null;
  }
}

/** Expiration time in milliseconds, or null when the token has no numeric "exp". */
export function getTokenExpiry(token: string): number | null {
  const exp = decodeJwtPayload(token)?.exp;
  return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : null;
}

export function isTokenValid(token: string | null | undefined, now: number = Date.now()): boolean {
  if (!token) {
	return false;
  }

  const expiry = getTokenExpiry(token);
  return expiry !== null && expiry > now;
}

function readStoredToken(): string | null {
  try {
	return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
	return null;
  }
}

/** The stored token when it is still valid (expired or malformed tokens count as signed out). */
export function getValidToken(now: number = Date.now()): string | null {
  const token = readStoredToken();
  return token && isTokenValid(token, now) ? token : null;
}

export function setToken(token: string): void {
  try {
	localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
	// Storage unavailable: the session cannot be kept.
  }

  notify();
}

export function clearToken(): void {
  try {
	localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
	// Storage unavailable: nothing to remove.
  }

  notify();
}

export function subscribeToken(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
	if (event.key === TOKEN_STORAGE_KEY || event.key === null) {
	  listener();
	}
  };
  window.addEventListener('storage', onStorage);
  return () => {
	listeners.delete(listener);
	window.removeEventListener('storage', onStorage);
  };
}

/** Accepts only local paths ("/admin/male"), like Url.IsLocalUrl in the original app. */
export function safeReturnUrl(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
	return '/admin';
  }

  return value.toLowerCase().startsWith('/admin/login') ? '/admin' : value;
}
