import { describe, expect, it } from 'vitest';
import { addToQueue, genderLabel, moveInQueue, parseStoredQueue, queueFabLabel, queueSubtitle, selectedCountLabel } from './sellerQueue';

describe('seller queue', () => {
  it('parses stored ids, dropping duplicates and unknown products', () => {
	expect(parseStoredQueue('[1,"2",1,9]', new Set(['1', '2']))).toEqual(['1', '2']);
	expect(parseStoredQueue('{}', new Set(['1']))).toEqual([]);
	expect(parseStoredQueue('oops', new Set(['1']))).toEqual([]);
  });

  it('appends only new ids in selection order', () => {
	expect(addToQueue(['1'], ['3', '1', '2', '3'])).toEqual(['1', '3', '2']);
  });

  it('moves items and ignores invalid moves', () => {
	expect(moveInQueue(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
	expect(moveInQueue(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
	expect(moveInQueue(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });

  it('builds the labels', () => {
	expect(selectedCountLabel(1)).toBe('1 selecionado');
	expect(selectedCountLabel(3)).toBe('3 selecionados');
	expect(queueSubtitle(0)).toBe('Nenhum produto na fila');
	expect(queueSubtitle(2)).toBe('2 produtos · segure e arraste para reordenar');
	expect(queueFabLabel(0)).toBe('Fila de apresentação vazia');
	expect(genderLabel({ gender: 'Female' })).toBe('Feminino');
	expect(genderLabel({ gender: 'Unisex' })).toBe('Unissex');
  });
});
