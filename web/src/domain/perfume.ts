import type { Gender, Perfume, PerfumeSize } from '../api/types';

export const LOW_STOCK_THRESHOLD = 3;

export const GENDER_LABELS: Readonly<Record<Gender, string>> = {
  Male: 'Masculino',
  Female: 'Feminino',
  Unisex: 'Unissex',
};

export type StockState = 'sold-out' | 'low' | 'in-stock';

export function isSizeAvailable(size: PerfumeSize): boolean {
  return size.stock > 0;
}

export function isSizeLowStock(size: PerfumeSize): boolean {
  return size.stock > 0 && size.stock <= LOW_STOCK_THRESHOLD;
}

export function getStockState(size: PerfumeSize): StockState {
  if (!isSizeAvailable(size)) {
	return 'sold-out';
  }

  return isSizeLowStock(size) ? 'low' : 'in-stock';
}

export function getStockLabel(size: PerfumeSize): string {
  if (size.stock <= 0) {
	return 'Esgotado';
  }

  if (size.stock === 1) {
	return 'Última unidade';
  }

  return size.stock <= LOW_STOCK_THRESHOLD ? `Últimas ${size.stock} unidades` : 'Em estoque';
}

export function getPrice(perfume: Perfume): number {
  return perfume.sizes.length > 0 ? Math.min(...perfume.sizes.map((size) => size.price)) : 0;
}

export function hasMultiplePrices(perfume: Perfume): boolean {
  return new Set(perfume.sizes.map((size) => size.price)).size > 1;
}

export function isAvailable(perfume: Perfume): boolean {
  return perfume.sizes.some(isSizeAvailable);
}

export function isLowStock(perfume: Perfume): boolean {
  return isAvailable(perfume) && perfume.sizes.filter(isSizeAvailable).every(isSizeLowStock);
}

export function getDefaultSize(perfume: Perfume): PerfumeSize | undefined {
  return perfume.sizes.find(isSizeAvailable) ?? perfume.sizes[0];
}

export function getGenderLabel(perfume: Pick<Perfume, 'gender'>): string {
  return GENDER_LABELS[perfume.gender];
}

export function getTotalStock(perfume: Perfume): number {
  return perfume.sizes.reduce((total, size) => total + Math.max(size.stock, 0), 0);
}

export function getAllNotes(perfume: Perfume): string[] {
  return [...perfume.topNotes, ...perfume.heartNotes, ...perfume.baseNotes];
}

/** Stable sort: available perfumes first, keeping the catalog order inside each group. */
export function orderByAvailability(perfumes: readonly Perfume[]): Perfume[] {
  return perfumes
	.map((perfume, index) => ({ perfume, index }))
	.sort((a, b) => Number(isAvailable(b.perfume)) - Number(isAvailable(a.perfume)) || a.index - b.index)
	.map((entry) => entry.perfume);
}
