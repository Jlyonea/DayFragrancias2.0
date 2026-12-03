import type { Gender, Perfume } from '../api/types';
import { isAvailable } from './perfume';

export const FEATURED_PER_GENDER = 2;
export const SELLER_CATALOG_SUBTITLE = 'Consulte preços, estoque e notas para indicar a fragrância certa.';

export type CatalogTheme = 'theme-male' | 'theme-female';

export interface CatalogPageInfo {
  gender: Gender;
  title: string;
  subtitle: string;
  theme: CatalogTheme;
}

const STORE_PAGES: Readonly<Record<Gender, CatalogPageInfo>> = {
  Male: {
	gender: 'Male',
	title: 'Masculino',
	subtitle: 'Fragrâncias intensas, marcantes e sofisticadas.',
	theme: 'theme-male',
  },
  Female: {
	gender: 'Female',
	title: 'Feminino',
	subtitle: 'Fragrâncias vibrantes, delicadas e cheias de personalidade.',
	theme: 'theme-female',
  },
};

export function getStorePageInfo(gender: Gender): CatalogPageInfo {
  return STORE_PAGES[gender];
}

export function getSellerPageInfo(gender: Gender): CatalogPageInfo {
  return { ...STORE_PAGES[gender], subtitle: SELLER_CATALOG_SUBTITLE };
}

export function getThemeForGender(gender: Gender): CatalogTheme {
  return gender === 'Female' ? 'theme-female' : 'theme-male';
}

export function getByGender(perfumes: readonly Perfume[], gender: Gender): Perfume[] {
  return perfumes.filter((perfume) => perfume.gender === gender);
}

/** Non-blank values, case-insensitive distinct (first spelling wins), sorted with the pt-BR collation. */
export function distinctSorted(values: Iterable<string>): string[] {
  const seen = new Map<string, string>();
  for (const value of values) {
	if (!value || !value.trim()) {
	  continue;
	}

	const key = value.toLowerCase();
	if (!seen.has(key)) {
	  seen.set(key, value);
	}
  }

  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function splitFamilies(family: string): string[] {
  return family
	.split('/')
	.map((value) => value.trim())
	.filter((value) => value !== '');
}

export interface CatalogFilterOptions {
  brands: string[];
  families: string[];
  occasions: string[];
}

export function getFilterOptions(perfumes: readonly Perfume[]): CatalogFilterOptions {
  return {
	brands: distinctSorted(perfumes.map((perfume) => perfume.brand)),
	families: distinctSorted(perfumes.flatMap((perfume) => splitFamilies(perfume.olfactoryFamily))),
	occasions: distinctSorted(perfumes.flatMap((perfume) => perfume.occasions)),
  };
}

/** Home page highlights: featured first, then available ones. */
export function getFeatured(perfumes: readonly Perfume[], gender: Gender, count = FEATURED_PER_GENDER): Perfume[] {
  return getByGender(perfumes, gender)
	.map((perfume, index) => ({ perfume, index }))
	.sort(
	  (a, b) =>
		Number(b.perfume.isFeatured) - Number(a.perfume.isFeatured) ||
		Number(isAvailable(b.perfume)) - Number(isAvailable(a.perfume)) ||
		a.index - b.index,
	)
	.slice(0, count)
	.map((entry) => entry.perfume);
}
