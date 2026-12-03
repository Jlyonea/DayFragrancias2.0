import type { Perfume } from '../api/types';
import { getAllNotes, isAvailable } from './perfume';

export const STORE_SIMILAR_COUNT = 4;
export const SELLER_SIMILAR_COUNT = 3;

const FAMILY_MATCH_WEIGHT = 3;
const NOTE_MATCH_WEIGHT = 1;
const BRAND_MATCH_WEIGHT = 1;
const FAMILY_SEPARATORS = /[/,-]/;

function isGenderCompatible(a: Perfume, b: Perfume): boolean {
  return a.gender === b.gender || a.gender === 'Unisex' || b.gender === 'Unisex';
}

function toKeySet(values: readonly string[]): Set<string> {
  return new Set(values.map((value) => value.trim().toLowerCase()).filter((value) => value !== ''));
}

function getFamilyTokens(perfume: Perfume): Set<string> {
  return toKeySet(perfume.olfactoryFamily.split(FAMILY_SEPARATORS));
}

function getNoteKeys(perfume: Perfume): Set<string> {
  return toKeySet(getAllNotes(perfume));
}

function countCommon(a: Set<string>, b: Set<string>): number {
  let count = 0;
  a.forEach((value) => {
	if (b.has(value)) {
	  count += 1;
	}
  });
  return count;
}

export function getSimilarityScore(perfume: Perfume, candidate: Perfume): number {
  const sameBrand = candidate.brand.trim().toLowerCase() === perfume.brand.trim().toLowerCase();
  return (
	countCommon(getFamilyTokens(candidate), getFamilyTokens(perfume)) * FAMILY_MATCH_WEIGHT +
	countCommon(getNoteKeys(candidate), getNoteKeys(perfume)) * NOTE_MATCH_WEIGHT +
	(sameBrand ? BRAND_MATCH_WEIGHT : 0)
  );
}

/** Perfumes of a compatible gender (same, or either one unisex) sharing family tokens, notes or brand; available ones first, then by score and name. */
export function getSimilar(perfume: Perfume, all: readonly Perfume[], count: number): Perfume[] {
  return all
	.filter((candidate) => candidate.id !== perfume.id && isGenderCompatible(perfume, candidate))
	.map((candidate) => ({ candidate, score: getSimilarityScore(perfume, candidate) }))
	.filter((match) => match.score > 0)
	.sort(
	  (a, b) =>
		Number(isAvailable(b.candidate)) - Number(isAvailable(a.candidate)) ||
		b.score - a.score ||
		a.candidate.name.localeCompare(b.candidate.name, 'pt-BR'),
	)
	.slice(0, count)
	.map((match) => match.candidate);
}
