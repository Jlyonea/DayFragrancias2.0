import { describe, expect, it } from 'vitest';
import type { CatalogPhotoItem } from '../api/types';
import { buildPhotoLinks, draftsFromPhotos } from './photoLinks';

function photo(name: string, linkedProduct: string | null = null): CatalogPhotoItem {
  return { name, url: `/${name}`, size: 2048, updatedAt: '2025-01-01T00:00:00Z', usedBy: [], linkedProduct, linkedSlot: 'Bottle' };
}

describe('photo links', () => {
  it('posts every photo: catalog label, raw text or null', () => {
	const photos = [photo('a.jpg', 'Sauvage — Dior'), photo('b.jpg'), photo('c.jpg'), photo('d.jpg')];
	const drafts = {
	  ...draftsFromPhotos(photos),
	  'b.jpg': { product: '  bleu - chanel ', slot: 'Box' as const },
	  'c.jpg': { product: 'ID 7', slot: 'Bottle' as const },
	  'd.jpg': { product: '   ', slot: 'Box' as const },
	};

	expect(buildPhotoLinks(photos, drafts, ['Sauvage — Dior', 'Bleu — Chanel'])).toEqual([
	  { photo: 'a.jpg', product: 'Sauvage — Dior', slot: 'Bottle' },
	  { photo: 'b.jpg', product: 'Bleu — Chanel', slot: 'Box' },
	  { photo: 'c.jpg', product: 'ID 7', slot: 'Bottle' },
	  { photo: 'd.jpg', product: null, slot: 'Box' },
	]);
  });
});
