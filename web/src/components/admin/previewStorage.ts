import type { CatalogChange, CatalogPreview } from '../../api/types';

export const PREVIEW_STORAGE_KEY = 'dayfrag.catalogPreview';

function isChange(value: unknown): value is CatalogChange {
  if (value === null || typeof value !== 'object') {
	return false;
  }

  const change = value as Record<string, unknown>;
  return (
	(change.kind === 'Added' || change.kind === 'Removed' || change.kind === 'Changed') &&
	typeof change.id === 'number' &&
	typeof change.name === 'string' &&
	Array.isArray(change.details)
  );
}

export function isCatalogPreview(value: unknown): value is CatalogPreview {
  if (value === null || typeof value !== 'object') {
	return false;
  }

  const preview = value as Record<string, unknown>;
  return (
	typeof preview.draftId === 'string' &&
	typeof preview.fileName === 'string' &&
	typeof preview.perfumeCount === 'number' &&
	typeof preview.unchangedCount === 'number' &&
	typeof preview.isFirstPublication === 'boolean' &&
	Array.isArray(preview.changes) &&
	preview.changes.every(isChange) &&
	Array.isArray(preview.warnings)
  );
}

/** Keeps the preview so a page reload on /admin/catalogo/previa still shows it. */
export function savePreview(preview: CatalogPreview): void {
  try {
	sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(preview));
  } catch {
	// Storage unavailable: the router state still carries the preview.
  }
}

export function loadPreview(): CatalogPreview | null {
  try {
	const raw = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
	const value: unknown = raw ? JSON.parse(raw) : null;
	return isCatalogPreview(value) ? value : null;
  } catch {
	return null;
  }
}

export function clearPreview(): void {
  try {
	sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
  } catch {
	// Nothing to remove.
  }
}
