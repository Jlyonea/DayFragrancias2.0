import { describe, expect, it } from 'vitest';
import { makePerfume, size } from '../test/fixtures';
import { getSimilar, getSimilarityScore, SELLER_SIMILAR_COUNT, STORE_SIMILAR_COUNT } from './similar';

const base = makePerfume({
  id: 1,
  brand: 'Dior',
  olfactoryFamily: 'Amadeirado / Especiado',
  topNotes: ['Bergamota'],
  heartNotes: ['Lavanda'],
  baseNotes: ['Âmbar'],
});

describe('similar perfumes', () => {
  it('scores family tokens x3, notes x1 and brand x1', () => {
	const candidate = makePerfume({
	  id: 2,
	  brand: 'dior ',
	  olfactoryFamily: 'Especiado, Amadeirado',
	  topNotes: ['bergamota'],
	  baseNotes: ['Baunilha'],
	});
	expect(getSimilarityScore(base, candidate)).toBe(3 * 2 + 1 + 1);
  });

  it('splits families on "/", "," and "-"', () => {
	const candidate = makePerfume({ id: 2, brand: 'Outra', olfactoryFamily: 'Floral-Especiado' });
	expect(getSimilarityScore(base, candidate)).toBe(3);
  });

  it('keeps same gender, score > 0, available first, then score desc and name', () => {
	const all = [
	  base,
	  makePerfume({ id: 2, name: 'Zeta', brand: 'X', olfactoryFamily: 'Amadeirado' }),
	  makePerfume({ id: 3, name: 'Alfa', brand: 'X', olfactoryFamily: 'Amadeirado' }),
	  makePerfume({ id: 4, name: 'Top', brand: 'Dior', olfactoryFamily: 'Amadeirado/Especiado', sizes: [size('a', 1, 0)] }),
	  makePerfume({ id: 5, name: 'Forte', brand: 'Dior', olfactoryFamily: 'Amadeirado' }),
	  makePerfume({ id: 6, name: 'Feminino', gender: 'Female', brand: 'Dior', olfactoryFamily: 'Amadeirado' }),
	  makePerfume({ id: 7, name: 'Nada', brand: 'Outra', olfactoryFamily: 'Floral' }),
	];

	expect(getSimilar(base, all, 10).map((perfume) => perfume.id)).toEqual([5, 3, 2, 4]);
	expect(getSimilar(base, all, SELLER_SIMILAR_COUNT)).toHaveLength(3);
	expect(STORE_SIMILAR_COUNT).toBe(4);
  });

  it('matches unisex perfumes with any gender', () => {
	const unisex = makePerfume({ id: 8, name: 'Unissex', gender: 'Unisex', brand: 'Dior', olfactoryFamily: 'Amadeirado' });
	const female = makePerfume({ id: 9, name: 'Feminino', gender: 'Female', brand: 'Dior', olfactoryFamily: 'Amadeirado' });

	expect(getSimilar(base, [base, unisex, female], 10).map((perfume) => perfume.id)).toEqual([8]);
	expect(getSimilar(unisex, [base, unisex, female], 10).map((perfume) => perfume.id)).toEqual([9, 1]);
  });
});
