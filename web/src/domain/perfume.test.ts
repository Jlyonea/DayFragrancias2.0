import { describe, expect, it } from 'vitest';
import { makePerfume, size } from '../test/fixtures';
import {
  getDefaultSize,
  getPrice,
  getStockLabel,
  getStockState,
  getTotalStock,
  hasMultiplePrices,
  isAvailable,
  isLowStock,
  orderByAvailability,
} from './perfume';

describe('size stock labels', () => {
  it.each([
	[0, 'Esgotado', 'sold-out'],
	[1, 'Última unidade', 'low'],
	[2, 'Últimas 2 unidades', 'low'],
	[3, 'Últimas 3 unidades', 'low'],
	[4, 'Em estoque', 'in-stock'],
  ])('stock %i is "%s" (%s)', (stock, label, state) => {
	expect(getStockLabel(size('50 ml', 100, stock))).toBe(label);
	expect(getStockState(size('50 ml', 100, stock))).toBe(state);
  });
});

describe('perfume price and availability', () => {
  it('uses the lowest size price', () => {
	const perfume = makePerfume({ sizes: [size('100 ml', 450, 2), size('50 ml', 290, 0)] });
	expect(getPrice(perfume)).toBe(290);
	expect(hasMultiplePrices(perfume)).toBe(true);
  });

  it('has a single price when all sizes cost the same', () => {
	expect(hasMultiplePrices(makePerfume({ sizes: [size('a', 100, 1), size('b', 100, 1)] }))).toBe(false);
  });

  it('defaults to the first available size, or the first size when sold out', () => {
	const perfume = makePerfume({ sizes: [size('30 ml', 100, 0), size('50 ml', 150, 5)] });
	expect(getDefaultSize(perfume)?.label).toBe('50 ml');
	expect(getDefaultSize(makePerfume({ sizes: [size('30 ml', 100, 0)] }))?.label).toBe('30 ml');
  });

  it('is low stock only when every available size has at most 3 units', () => {
	expect(isLowStock(makePerfume({ sizes: [size('a', 1, 3), size('b', 1, 0)] }))).toBe(true);
	expect(isLowStock(makePerfume({ sizes: [size('a', 1, 3), size('b', 1, 4)] }))).toBe(false);
	expect(isLowStock(makePerfume({ sizes: [size('a', 1, 0)] }))).toBe(false);
  });

  it('sums stock and detects sold out perfumes', () => {
	expect(getTotalStock(makePerfume({ sizes: [size('a', 1, 2), size('b', 1, 5)] }))).toBe(7);
	expect(isAvailable(makePerfume({ sizes: [size('a', 1, 0)] }))).toBe(false);
  });

  it('orders available perfumes first keeping the catalog order', () => {
	const soldOut = makePerfume({ id: 1, sizes: [size('a', 1, 0)] });
	const first = makePerfume({ id: 2 });
	const second = makePerfume({ id: 3 });
	expect(orderByAvailability([soldOut, first, second]).map((perfume) => perfume.id)).toEqual([2, 3, 1]);
  });
});
