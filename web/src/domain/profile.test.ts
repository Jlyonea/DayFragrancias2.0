import { describe, expect, it } from 'vitest';
import { containsOption, getLongevityLevel, getOccasionIcon, getProjectionLevel, SEASONS, TIMES_OF_DAY } from './profile';

describe('PerfumeProfile', () => {
  it.each([
	['', 0],
	['Muito forte', 4],
	['Enorme', 4],
	['Forte', 3],
	['Alta', 3],
	['Moderada', 2],
	['Média', 2],
	['Suave', 1],
  ])('projection "%s" is level %i', (text, level) => {
	expect(getProjectionLevel(text)).toBe(level);
  });

  it.each([
	['  ', 0],
	['Muito alta (12h+)', 4],
	['Extrema', 4],
	['Alta (8h+)', 3],
	['Moderada (4-6h)', 2],
	['Media', 2],
	['Baixa', 1],
  ])('longevity "%s" is level %i', (text, level) => {
	expect(getLongevityLevel(text)).toBe(level);
  });

  it.each([
	['Trabalho', 'ui-occ-work'],
	['Reuniões', 'ui-occ-work'],
	['Encontro romântico', 'ui-occ-date'],
	['Festas ao ar livre', 'ui-occ-outdoor'],
	['Festas', 'ui-occ-party'],
	['Ocasiões especiais', 'ui-occ-formal'],
	['Dia a dia', 'ui-occ-daily'],
	['Cinema', 'ui-occ-default'],
  ])('occasion "%s" uses icon %s', (occasion, icon) => {
	expect(getOccasionIcon(occasion)).toBe(icon);
  });

  it('lists seasons and times of day with their icons', () => {
	expect(SEASONS.map((option) => option.icon)).toEqual(['note-flower', 'ui-sun', 'note-leaf', 'ui-snow']);
	expect(TIMES_OF_DAY.map((option) => option.label)).toEqual(['Dia', 'Noite']);
  });

  it('compares options ignoring accents and case', () => {
	expect(containsOption(['verao', 'Noite'], 'Verão')).toBe(true);
	expect(containsOption(['Inverno'], 'Outono')).toBe(false);
  });
});
