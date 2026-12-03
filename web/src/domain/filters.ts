import type { Perfume } from '../api/types';
import { getAllNotes, getPrice, isAvailable } from './perfume';

/** catalog.js normalize: no diacritics, lowercase, trimmed. */
export function normalizeFilterText(value: string | null | undefined): string {
  return (value ?? '')
	.normalize('NFD')
	.replace(/[\u0300-\u036f]/g, '')
	.toLowerCase()
	.trim();
}

export type FilterGroupKey = 'brand' | 'family' | 'occasion';
export type SortOption = 'relevance' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc';

export const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: 'relevance', label: 'Relevância' },
  { value: 'price-asc', label: 'Menor preço' },
  { value: 'price-desc', label: 'Maior preço' },
  { value: 'name-asc', label: 'Nome (A-Z)' },
  { value: 'name-desc', label: 'Nome (Z-A)' },
];

export interface CatalogFilterState {
  search: string;
  selected: Record<FilterGroupKey, string[]>;
  composite: boolean;
  onlyAvailable: boolean;
  onlyFavorites: boolean;
  sort: SortOption;
}

export const EMPTY_FILTERS: CatalogFilterState = {
  search: '',
  selected: { brand: [], family: [], occasion: [] },
  composite: false,
  onlyAvailable: false,
  onlyFavorites: false,
  sort: 'relevance',
};

export interface CatalogItem {
  perfume: Perfume;
  /** Position in the server order (available first); drives the card tone and the "relevance" sort. */
  order: number;
  searchIndex: string;
  tokens: Record<FilterGroupKey, Set<string>>;
  price: number;
  available: boolean;
}

function tokens(values: readonly string[]): Set<string> {
  return new Set(values.map(normalizeFilterText).filter(Boolean));
}

export function buildSearchText(perfume: Perfume): string {
  return [
	perfume.name,
	perfume.brand,
	perfume.olfactoryFamily,
	perfume.concentration,
	perfume.projection,
	...getAllNotes(perfume),
	...perfume.occasions,
	...perfume.seasons,
	...perfume.timesOfDay,
  ].join(' ');
}

export function toCatalogItem(perfume: Perfume, order: number): CatalogItem {
  return {
	perfume,
	order,
	searchIndex: normalizeFilterText(buildSearchText(perfume)),
	tokens: {
	  brand: tokens(perfume.brand.split('|')),
	  family: tokens(perfume.olfactoryFamily.split('/')),
	  occasion: tokens(perfume.occasions),
	},
	price: getPrice(perfume),
	available: isAvailable(perfume),
  };
}

export function searchTerms(search: string): string[] {
  return normalizeFilterText(search).split(/\s+/).filter(Boolean);
}

/**
 * Composite: at least one of the chosen characteristics, across every group.
 * Simple: every chosen characteristic; brands are always OR because a perfume has a single brand.
 */
export function matchesCharacteristics(
  item: CatalogItem,
  selected: Record<FilterGroupKey, string[]>,
  composite: boolean,
): boolean {
  const entries = (Object.keys(selected) as FilterGroupKey[])
	.map((key) => [key, selected[key].map(normalizeFilterText)] as const)
	.filter(([, values]) => values.length > 0);
  if (entries.length === 0) {
	return true;
  }

  if (composite) {
	return entries.some(([key, values]) => values.some((value) => item.tokens[key].has(value)));
  }

  return entries.every(([key, values]) =>
	key === 'brand'
	  ? values.some((value) => item.tokens[key].has(value))
	  : values.every((value) => item.tokens[key].has(value)),
  );
}

export function matchesFilters(item: CatalogItem, state: CatalogFilterState, favoriteIds: ReadonlySet<string>): boolean {
  if (!matchesCharacteristics(item, state.selected, state.composite)) {
	return false;
  }

  if (state.onlyAvailable && !item.available) {
	return false;
  }

  if (state.onlyFavorites && !favoriteIds.has(String(item.perfume.id))) {
	return false;
  }

  const terms = searchTerms(state.search);
  return terms.every((term) => item.searchIndex.includes(term));
}

export function compareItems(sort: SortOption): (a: CatalogItem, b: CatalogItem) => number {
  const byName = (a: CatalogItem, b: CatalogItem) => a.perfume.name.localeCompare(b.perfume.name, 'pt-BR');
  const byPrice = (a: CatalogItem, b: CatalogItem) => a.price - b.price;
  const byOrder = (a: CatalogItem, b: CatalogItem) => a.order - b.order;
  const soldOutLast = (a: CatalogItem, b: CatalogItem) => (a.available ? 0 : 1) - (b.available ? 0 : 1);

  switch (sort) {
	case 'price-asc':
	  return (a, b) => soldOutLast(a, b) || byPrice(a, b) || byName(a, b);
	case 'price-desc':
	  return (a, b) => soldOutLast(a, b) || byPrice(b, a) || byName(a, b);
	case 'name-asc':
	  return byName;
	case 'name-desc':
	  return (a, b) => byName(b, a);
	default:
	  return byOrder;
  }
}

export function selectedOptionCount(state: CatalogFilterState): number {
  return state.selected.brand.length + state.selected.family.length + state.selected.occasion.length;
}

export function isFiltered(state: CatalogFilterState): boolean {
  return Boolean(
	state.search.trim() ||
	  selectedOptionCount(state) > 0 ||
	  state.composite ||
	  state.onlyAvailable ||
	  state.onlyFavorites ||
	  state.sort !== 'relevance',
  );
}

export function activeFilterCount(state: CatalogFilterState): number {
  return (
	selectedOptionCount(state) +
	[state.onlyAvailable, state.onlyFavorites, state.sort !== 'relevance'].filter(Boolean).length
  );
}

export function groupLabel(selected: readonly string[], emptyLabel: string, pluralLabel: string): string {
  if (selected.length === 0) {
	return emptyLabel;
  }

  return selected.length === 1 ? selected[0] : `${selected.length} ${pluralLabel}`;
}

export function resultsLabel(count: number): string {
  return count === 1 ? '1 perfume' : `${count} perfumes`;
}

export interface FilterResult {
  /** Every item in display order (sorted); hidden ones are kept so card state survives filtering. */
  ordered: CatalogItem[];
  visibleIds: Set<number>;
}

export function applyFilters(
  items: readonly CatalogItem[],
  state: CatalogFilterState,
  favoriteIds: ReadonlySet<string>,
): FilterResult {
  const visibleIds = new Set<number>();
  items.forEach((item) => {
	if (matchesFilters(item, state, favoriteIds)) {
	  visibleIds.add(item.perfume.id);
	}
  });

  return { ordered: [...items].sort(compareItems(state.sort)), visibleIds };
}
