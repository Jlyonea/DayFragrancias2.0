import type { CatalogPhotoItem, PhotoLinkInput, PhotoSlot } from '../api/types';
import { findProduct } from './productCombobox';

export interface PhotoLinkDraft {
  product: string;
  slot: PhotoSlot;
}

export function draftsFromPhotos(photos: readonly CatalogPhotoItem[]): Record<string, PhotoLinkDraft> {
  return Object.fromEntries(
	photos.map((photo) => [photo.name, { product: photo.linkedProduct ?? '', slot: photo.linkedSlot }]),
  );
}

/**
 * Every photo is posted (like the original form): typed text equivalent to a catalog label is sent as that label,
 * other text is sent trimmed (the server resolves names/"ID n" or reports it), blank removes the link.
 */
export function buildPhotoLinks(
  photos: readonly CatalogPhotoItem[],
  drafts: Readonly<Record<string, PhotoLinkDraft>>,
  products: readonly string[],
): PhotoLinkInput[] {
  return photos.map((photo) => {
	const draft = drafts[photo.name] ?? { product: photo.linkedProduct ?? '', slot: photo.linkedSlot };
	const text = draft.product.trim();
	return {
	  photo: photo.name,
	  product: text === '' ? null : (findProduct(products, text) ?? text),
	  slot: draft.slot,
	};
  });
}
