import type { Gender, Perfume } from '../api/types';
import { getThemeForGender, type CatalogTheme } from './catalog';
import { getGenderLabel } from './perfume';

export const QUEUE_STORAGE_KEY = 'dayfragrancias-seller-queue';

/** What the queue drawer and navigator show for each product (the original serialized it to #seller-queue-data). */
export interface QueueEntry {
  id: string;
  name: string;
  brand: string;
  image: string;
  gender: Gender;
  /** Null for unisex products: the page keeps its current theme. */
  theme: CatalogTheme | null;
}

export function toQueueEntry(perfume: Perfume): QueueEntry {
  return {
	id: String(perfume.id),
	name: perfume.name,
	brand: perfume.brand,
	image: perfume.bottleImageUrl,
	gender: perfume.gender,
	theme: getThemeForGender(perfume.gender),
  };
}

/** Stored ids as strings, without duplicates and only for products still in the catalog. */
export function parseStoredQueue(raw: string | null, knownIds: ReadonlySet<string>): string[] {
  if (!raw) {
	return [];
  }

  try {
	const stored: unknown = JSON.parse(raw);
	if (!Array.isArray(stored)) {
	  return [];
	}

	return [...new Set(stored.map(String))].filter((id) => knownIds.has(id));
  } catch {
	return [];
  }
}

/** Appends the selected ids that are not queued yet, keeping their selection order. */
export function addToQueue(queue: readonly string[], ids: Iterable<string>): string[] {
  const added = [...ids].filter((id, index, all) => !queue.includes(id) && all.indexOf(id) === index);
  return [...queue, ...added];
}

export function moveInQueue(queue: readonly string[], from: number, to: number): string[] {
  if (from === to || from < 0 || from >= queue.length || to < 0 || to >= queue.length) {
	return [...queue];
  }

  const next = [...queue];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function genderLabel(entry: Pick<QueueEntry, 'gender'>): string {
  return getGenderLabel(entry);
}

export function selectedCountLabel(count: number): string {
  return count === 1 ? '1 selecionado' : `${count} selecionados`;
}

export function queueSubtitle(count: number): string {
  if (count === 0) {
	return 'Nenhum produto na fila';
  }

  return `${count === 1 ? '1 produto' : `${count} produtos`} · segure e arraste para reordenar`;
}

export function queueFabLabel(count: number): string {
  return count > 0 ? `Fila de apresentação, ${count} produtos` : 'Fila de apresentação vazia';
}
