import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'dayfragrancias-favorites';
const LEGACY_STORAGE_KEY = 'dayfragancias-favorites';

type Listener = () => void;
const listeners = new Set<Listener>();
let snapshot: ReadonlySet<string> | null = null;

function migrateLegacyKey(): void {
  const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (legacy === null) {
	return;
  }

  if (localStorage.getItem(STORAGE_KEY) === null) {
	localStorage.setItem(STORAGE_KEY, legacy);
  }

  localStorage.removeItem(LEGACY_STORAGE_KEY);
}

function load(): ReadonlySet<string> {
  try {
	migrateLegacyKey();
	const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
	return new Set(Array.isArray(stored) ? stored.map(String) : []);
  } catch {
	return new Set();
  }
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

function getSnapshot(): ReadonlySet<string> {
  if (snapshot === null) {
	snapshot = load();
  }

  return snapshot;
}

function onStorage(event: StorageEvent): void {
  if (event.key === STORAGE_KEY || event.key === null) {
	snapshot = load();
	emit();
  }
}

function subscribe(listener: Listener): () => void {
  if (listeners.size === 0) {
	window.addEventListener('storage', onStorage);
  }

  listeners.add(listener);
  return () => {
	listeners.delete(listener);
	if (listeners.size === 0) {
	  window.removeEventListener('storage', onStorage);
	}
  };
}

export function toggleFavorite(id: string | number): void {
  const key = String(id);
  const next = new Set(getSnapshot());
  if (next.has(key)) {
	next.delete(key);
  } else {
	next.add(key);
  }

  snapshot = next;
  try {
	localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
  } catch {
	// Storage unavailable; favorites keep working for this page.
  }

  emit();
}

export function useFavorites(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
