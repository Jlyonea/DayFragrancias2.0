import { describe, expect, it } from 'vitest';
import { formatDateTime, formatPhone, formatPrice, formatUnits, instagramHandle, normalize } from './format';

describe('format', () => {
  it.each([
	['5511987654321', '+55 (11) 98765-4321'],
	['+55 (21) 99876-5432', '+55 (21) 99876-5432'],
	['551133334444', '+55 (11) 3333-4444'],
	['11987654321', '11987654321'],
	['', ''],
  ])('formats phone %s as "%s"', (input, expected) => {
	expect(formatPhone(input)).toBe(expected);
  });

  it('formats money in pt-BR', () => {
	expect(formatPrice(1299.9)).toBe('R$ 1.299,90');
	expect(formatPrice(0)).toBe('R$ 0,00');
  });

  it('formats dates as dd/MM/yyyy HH:mm in local time', () => {
	expect(formatDateTime(new Date(2025, 0, 5, 9, 7))).toBe('05/01/2025 09:07');
	expect(formatDateTime('invalid')).toBe('');
	expect(formatDateTime(null)).toBe('');
  });

  it('normalizes text and handles', () => {
	expect(normalize('  Ação ')).toBe('acao');
	expect(instagramHandle('@@dayfragrancias ')).toBe('dayfragrancias');
	expect(formatUnits(1)).toBe('1 un.');
  });
});
