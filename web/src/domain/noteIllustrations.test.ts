import { describe, expect, it } from 'vitest';
import { getNoteIllustration, spriteHref } from './noteIllustrations';

describe('note illustrations', () => {
  it('matches specific names before generic ones', () => {
	expect(getNoteIllustration('Pimenta-rosa')).toMatchObject({ icon: 'note-spice', category: 'Especiado' });
	expect(getNoteIllustration('Rosa')).toMatchObject({ icon: 'note-rose', category: 'Floral' });
	expect(getNoteIllustration('Flor de laranjeira')).toMatchObject({ icon: 'note-flower', category: 'Floral' });
	expect(getNoteIllustration('Laranja')).toMatchObject({ icon: 'note-citrus', category: 'Cítrico' });
  });

  it('ignores accents and case', () => {
	expect(getNoteIllustration('ÂMBAR')).toMatchObject({ name: 'ÂMBAR', icon: 'note-resin', category: 'Ambarado' });
	expect(getNoteIllustration('Sândalo').icon).toBe('note-wood');
  });

  it('applies keyword category overrides', () => {
	expect(getNoteIllustration('Patchouli')).toMatchObject({ icon: 'note-leaf', category: 'Terroso' });
	expect(getNoteIllustration('Íris')).toMatchObject({ icon: 'note-lily', category: 'Atalcado' });
  });

  it('falls back to the generic icon for unknown notes', () => {
	expect(getNoteIllustration('Nota inventada')).toEqual({
	  name: 'Nota inventada',
	  icon: 'note-generic',
	  color: '#9b7fb6',
	  category: '',
	});
  });

  it('keeps the requested name when cached under another case', () => {
	getNoteIllustration('baunilha');
	expect(getNoteIllustration('Baunilha').name).toBe('Baunilha');
  });

  it('points to the notes sprite', () => {
	expect(spriteHref('note-rose')).toBe('/images/notes/notes.svg#note-rose');
  });
});
