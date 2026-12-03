import { normalize } from './format';

export const METER_LEVELS = 4;

export interface ProfileOption {
  label: string;
  icon: string;
}

export const SEASONS: readonly ProfileOption[] = [
  { label: 'Primavera', icon: 'note-flower' },
  { label: 'Verão', icon: 'ui-sun' },
  { label: 'Outono', icon: 'note-leaf' },
  { label: 'Inverno', icon: 'ui-snow' },
];

export const TIMES_OF_DAY: readonly ProfileOption[] = [
  { label: 'Dia', icon: 'ui-sun' },
  { label: 'Noite', icon: 'ui-moon' },
];

// Ordered: "festas ao ar livre" must win over "festa".
const OCCASION_ICONS: readonly (readonly [string, string])[] = [
  ['trabalho', 'ui-occ-work'],
  ['reuni', 'ui-occ-work'],
  ['faculdade', 'ui-occ-work'],
  ['encontro', 'ui-occ-date'],
  ['jantar', 'ui-occ-dinner'],
  ['festas ao ar livre', 'ui-occ-outdoor'],
  ['festa', 'ui-occ-party'],
  ['balada', 'ui-occ-party'],
  ['casamento', 'ui-occ-formal'],
  ['formais', 'ui-occ-formal'],
  ['especiais', 'ui-occ-formal'],
  ['praia', 'ui-occ-outdoor'],
  ['passeio', 'ui-occ-outdoor'],
  ['esporte', 'ui-occ-sport'],
  ['academia', 'ui-occ-sport'],
  ['dia a dia', 'ui-occ-daily'],
];

export function containsOption(values: readonly string[], option: string): boolean {
  const target = normalize(option);
  return values.some((value) => normalize(value) === target);
}

export function getOccasionIcon(occasion: string): string {
  const text = normalize(occasion);
  const match = OCCASION_ICONS.find(([keyword]) => text.includes(keyword));
  return match ? match[1] : 'ui-occ-default';
}

/** Maps the projection text to a 1-4 level (0 when unknown). */
export function getProjectionLevel(projection: string): number {
  const text = normalize(projection);
  if (text === '') return 0;
  if (text.startsWith('muito forte') || text.startsWith('enorme')) return 4;
  if (text.startsWith('forte') || text.startsWith('alta')) return 3;
  if (text.startsWith('moderada') || text.startsWith('media')) return 2;
  return 1;
}

/** Maps the longevity text (e.g. "Alta (8h+)") to a 1-4 level (0 when unknown). */
export function getLongevityLevel(longevity: string): number {
  const text = normalize(longevity);
  if (text === '') return 0;
  if (text.startsWith('muito alta') || text.startsWith('extrema')) return 4;
  if (text.startsWith('alta')) return 3;
  if (text.startsWith('moderada') || text.startsWith('media')) return 2;
  return 1;
}
