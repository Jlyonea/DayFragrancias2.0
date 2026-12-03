import { describe, expect, it } from 'vitest';
import { makePerfume, size } from '../test/fixtures';
import {
  activeFilterCount,
  applyFilters,
  EMPTY_FILTERS,
  isFiltered,
  resultsLabel,
  toCatalogItem,
  type CatalogFilterState,
} from './filters';

const items = [
  makePerfume({
	id: 1,
	name: 'Sauvage',
	brand: 'Dior',
	olfactoryFamily: 'Aromático/Fougère',
	occasions: ['Trabalho', 'Encontro'],
	topNotes: ['Bergamota'],
	sizes: [size('100 ml', 500, 4)],
  }),
  makePerfume({
	id: 2,
	name: 'Bleu',
	brand: 'Chanel',
	olfactoryFamily: 'Amadeirado/Aromático',
	occasions: ['Trabalho'],
	sizes: [size('100 ml', 700, 0)],
  }),
  makePerfume({
	id: 3,
	name: 'Ápice',
	brand: 'Dior',
	olfactoryFamily: 'Amadeirado',
	occasions: ['Festa'],
	sizes: [size('50 ml', 300, 2)],
  }),
].map(toCatalogItem);

function state(overrides: Partial<CatalogFilterState>): CatalogFilterState {
  return { ...EMPTY_FILTERS, ...overrides, selected: { ...EMPTY_FILTERS.selected, ...overrides.selected } };
}

function visible(filters: CatalogFilterState, favorites: ReadonlySet<string> = new Set()): number[] {
  const result = applyFilters(items, filters, favorites);
  return result.ordered.filter((item) => result.visibleIds.has(item.perfume.id)).map((item) => item.perfume.id);
}

describe('catalog filters', () => {
  it('shows everything without filters', () => {
	expect(visible(EMPTY_FILTERS)).toEqual([1, 2, 3]);
	expect(isFiltered(EMPTY_FILTERS)).toBe(false);
  });

  it('searches every word, ignoring accents and case', () => {
	expect(visible(state({ search: 'apice' }))).toEqual([3]);
	expect(visible(state({ search: 'dior bergamota' }))).toEqual([1]);
	expect(visible(state({ search: '  ' }))).toEqual([1, 2, 3]);
  });

  it('simple mode: brands are OR, other groups are AND', () => {
	expect(visible(state({ selected: { brand: ['Dior', 'Chanel'], family: [], occasion: [] } }))).toEqual([1, 2, 3]);
	expect(visible(state({ selected: { brand: [], family: ['Amadeirado', 'Aromático'], occasion: [] } }))).toEqual([2]);
	expect(visible(state({ selected: { brand: ['Dior'], family: [], occasion: ['Trabalho'] } }))).toEqual([1]);
  });

  it('composite mode matches any chosen characteristic', () => {
	const filters = state({ composite: true, selected: { brand: ['Chanel'], family: [], occasion: ['Festa'] } });
	expect(visible(filters)).toEqual([2, 3]);
  });

  it('filters available and favorite perfumes', () => {
	expect(visible(state({ onlyAvailable: true }))).toEqual([1, 3]);
	expect(visible(state({ onlyFavorites: true }), new Set(['3']))).toEqual([3]);
  });

  it('sorts by price with sold out last, and by name', () => {
	expect(visible(state({ sort: 'price-asc' }))).toEqual([3, 1, 2]);
	expect(visible(state({ sort: 'price-desc' }))).toEqual([1, 3, 2]);
	expect(visible(state({ sort: 'name-asc' }))).toEqual([3, 2, 1]);
	expect(visible(state({ sort: 'name-desc' }))).toEqual([1, 2, 3]);
  });

  it('counts active filters and labels the results', () => {
	const filters = state({ onlyAvailable: true, sort: 'name-asc', selected: { brand: ['Dior'], family: [], occasion: [] } });
	expect(activeFilterCount(filters)).toBe(3);
	expect(isFiltered(filters)).toBe(true);
	expect(resultsLabel(1)).toBe('1 perfume');
	expect(resultsLabel(0)).toBe('0 perfumes');
  });
});
