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

  it('draws the real ingredient for compound and specific notes', () => {
    expect(getNoteIllustration('Flor de maracujá').icon).toBe('note-passionflower');
    expect(getNoteIllustration('Maracujá').icon).toBe('note-passionfruit');
    expect(getNoteIllustration('Bala efervescente de morango').icon).toBe('note-candy');
    expect(getNoteIllustration('Smores de morango').icon).toBe('note-smores');
    expect(getNoteIllustration('Morango').icon).toBe('note-strawberry');
    expect(getNoteIllustration('Tangerina verde').color).toBe('#6fae3a');
    expect(getNoteIllustration('Olíbano')).toMatchObject({ icon: 'note-frankincense', category: 'Resinoso' });
    expect(getNoteIllustration('Caxemira')).toMatchObject({ icon: 'note-cashmere', category: 'Amadeirado' });
    expect(getNoteIllustration('Café')).toMatchObject({ icon: 'note-coffee', category: 'Gourmand' });
  });

  it('has a specific icon for every note used in the catalog spreadsheet', () => {
    const catalogNotes = [
      'Abacaxi', 'Acorde gourmand', 'Almíscar', 'Ameixa mirabelle', 'Açafrão', 'Bala efervescente de morango',
      'Baunilha', 'Baunilha bourbon', 'Benjoim', 'Cacau', 'Café', 'Caramelo', 'Caxemira', 'Cedro', 'Coco',
      'Davana', 'Fava tonka', 'Flor de laranjeira', 'Flor de maracujá', 'Frutas tropicais', 'Gardênia',
      'Gota de orvalho', 'Groselha preta', 'Heliotrópio', 'Jasmim', 'Lavanda', 'Ládano', 'Madeira de âmbar',
      'Madeira seca', 'Manga', 'Manteiga', 'Maracujá', 'Mel', 'Noz-moscada', 'Olíbano', 'Orquídea', 'Patchouli',
      'Pimenta-preta', 'Pimenta-rosa', 'Smores de morango', 'Sândalo', 'Tabaco', 'Tangerina', 'Tangerina verde',
      'Toranja', 'Vetiver', 'Âmbar', 'Âmbar seco', 'Íris',
    ];

    const generic = catalogNotes.filter((note) => getNoteIllustration(note).icon === 'note-generic');
    expect(generic).toEqual([]);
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
