import { describe, expect, it } from 'vitest';
import { filterProducts, findProduct, productKey } from './productCombobox';

const products = ['Sauvage — Dior', 'Bleu de Chanel — Chanel', 'Ápice — Natura', 'Dior Homme — Dior', 'Sauvage — Dior (ID 9)'];

describe('product combobox', () => {
  it('lists every product for an empty query', () => {
	expect(filterProducts(products, '  ')).toEqual(products);
  });

  it('requires every typed word, in any order, ignoring accents and case', () => {
	expect(filterProducts(products, 'apice')).toEqual(['Ápice — Natura']);
	expect(filterProducts(products, 'dior sauvage')).toEqual(['Sauvage — Dior', 'Sauvage — Dior (ID 9)']);
	expect(filterProducts(products, 'xyz')).toEqual([]);
  });

  it('puts labels starting with the typed text first', () => {
	expect(filterProducts(products, 'dior')).toEqual([
	  'Dior Homme — Dior',
	  'Sauvage — Dior',
	  'Sauvage — Dior (ID 9)',
	]);
  });

  it('treats dash styles as equal', () => {
	expect(productKey('Sauvage — Dior')).toBe(productKey('sauvage - dior'));
	expect(findProduct(products, ' sauvage - DIOR ')).toBe('Sauvage — Dior');
	expect(findProduct(products, 'Sauvage')).toBeUndefined();
	expect(findProduct(products, '')).toBeUndefined();
  });
});
