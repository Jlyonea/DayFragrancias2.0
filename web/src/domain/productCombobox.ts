import { normalize } from './format';

/** Comparison key used for product labels: no accents/case, dashes unified and spaces collapsed. */
export function productKey(value: string | null | undefined): string {
  return normalize(value).replace(/[\u2014\u2013]/g, '-').replace(/\s+/g, ' ');
}

/**
 * Products matching what was typed: every word must appear in the label (any order, accents ignored).
 * Labels starting with the typed text come first; the original order is kept otherwise.
 */
export function filterProducts(products: readonly string[], query: string): string[] {
  const key = productKey(query);
  if (key === '') {
	return [...products];
  }

  const terms = key.split(' ');
  const matches = products
	.map((product, index) => ({ product, index, key: productKey(product) }))
	.filter((entry) => terms.every((term) => entry.key.includes(term)));

  return matches
	.sort((a, b) => Number(b.key.startsWith(key)) - Number(a.key.startsWith(key)) || a.index - b.index)
	.map((entry) => entry.product);
}

/** The catalog label equivalent to the typed value (ignoring accents, case and dash style), if any. */
export function findProduct(products: readonly string[], value: string): string | undefined {
  const key = productKey(value);
  return key === '' ? undefined : products.find((product) => productKey(product) === key);
}
