import { describe, expect, it } from 'vitest';
import { makePerfume } from '../test/fixtures';
import { getByGender, getFeatured, getThemeForGender } from './catalog';

describe('catalog by gender', () => {
  const male = makePerfume({ id: 1, gender: 'Male' });
  const female = makePerfume({ id: 2, gender: 'Female' });
  const unisex = makePerfume({ id: 3, gender: 'Unisex', isFeatured: true });
  const all = [male, female, unisex];

  it('lists unisex perfumes in both catalogs', () => {
	expect(getByGender(all, 'Male').map((perfume) => perfume.id)).toEqual([1, 3]);
	expect(getByGender(all, 'Female').map((perfume) => perfume.id)).toEqual([2, 3]);
  });

  it('features unisex perfumes in both home page groups', () => {
	expect(getFeatured(all, 'Male', 1).map((perfume) => perfume.id)).toEqual([3]);
	expect(getFeatured(all, 'Female', 1).map((perfume) => perfume.id)).toEqual([3]);
  });

  it('keeps the page theme for unisex perfumes', () => {
	expect(getThemeForGender('Male')).toBe('theme-male');
	expect(getThemeForGender('Female')).toBe('theme-female');
	expect(getThemeForGender('Unisex')).toBeNull();
  });
});
