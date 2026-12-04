import { normalize } from './format';

export const NOTES_SPRITE_PATH = '/images/notes/notes.svg';
const FALLBACK_ICON = 'note-generic';
const FALLBACK_COLOR = '#9b7fb6';

export interface NoteIllustration {
  name: string;
  icon: string;
  color: string;
  category: string;
}

// Ordered: specific names first, so "Pimenta-rosa" is matched before "Rosa" and "Flor de laranjeira" before "Laranja".
const RULES: readonly (readonly [keyword: string, icon: string, color: string])[] = [
  ['algodao-doce', 'note-sweet', '#ef8fbf'],
  ['bala', 'note-candy', '#e63946'],
  ['smores', 'note-smores', '#ef86ad'],
  ["s'mores", 'note-smores', '#ef86ad'],
  ['gourmand', 'note-dessert', '#d9a066'],
  ['flor de maracuja', 'note-passionflower', '#8e6cc4'],
  ['flor de laranjeira', 'note-flower', '#d9a84e'],
  ['flor de cerejeira', 'note-flower', '#ec8fb0'],
  ['flor de tabaco', 'note-flower', '#c39a5c'],
  ['folha de tabaco', 'note-leaf', '#8f6f34'],
  ['tabaco', 'note-leaf', '#8b5e34'],
  ['pimenta-rosa', 'note-spice', '#e0728a'],
  ['pimenta rosa', 'note-spice', '#e0728a'],
  ['pimenta', 'note-spice', '#3f3a36'],
  ['laranja amarga', 'note-citrus', '#e2691f'],
  ['laranja', 'note-citrus', '#f28c28'],
  ['limao-siciliano', 'note-citrus', '#e3be16'],
  ['limao siciliano', 'note-citrus', '#e3be16'],
  ['limao', 'note-citrus', '#7fbf3a'],
  ['lima', 'note-citrus', '#7fbf3a'],
  ['bergamota', 'note-citrus', '#9fc23f'],
  ['grapefruit', 'note-citrus', '#ef6f62'],
  ['toranja', 'note-citrus', '#ef6f62'],
  ['mandarina', 'note-citrus', '#f5892a'],
  ['tangerina verde', 'note-citrus', '#6fae3a'],
  ['tangerina', 'note-citrus', '#f5892a'],
  ['neroli', 'note-flower', '#d9b25f'],
  ['uva', 'note-grape', '#7b3f9e'],
  ['amora', 'note-berry', '#4b2447'],
  ['framboesa', 'note-berry', '#d6336c'],
  ['groselha preta', 'note-berry', '#3b1f3f'],
  ['groselha', 'note-berry', '#b3243b'],
  ['mirtilo', 'note-berry', '#3d4f9e'],
  ['frutas vermelhas', 'note-berry', '#c2253f'],
  ['frutas secas', 'note-nut', '#9c5530'],
  ['cereja', 'note-cherry', '#c8102e'],
  ['morango', 'note-strawberry', '#e63946'],
  ['pera', 'note-fruit', '#a9be3d'],
  ['maca', 'note-fruit', '#d64545'],
  ['pessego', 'note-fruit', '#f4a261'],
  ['lichia', 'note-fruit', '#e48aa1'],
  ['ameixa mirabelle', 'note-plum', '#e3b21c'],
  ['ameixa', 'note-plum', '#6b2d5c'],
  ['maracuja', 'note-passionfruit', '#5e2a57'],
  ['frutas tropicais', 'note-pineapple', '#e9b824'],
  ['tropical', 'note-pineapple', '#e9b824'],
  ['coco', 'note-coconut', '#8b6b4a'],
  ['abacaxi', 'note-pineapple', '#e9b824'],
  ['manga', 'note-mango', '#f2a33a'],
  ['peonia', 'note-rose', '#ef86ad'],
  ['rosa vermelha', 'note-rose', '#c1121f'],
  ['rosa', 'note-rose', '#d6336c'],
  ['jasmim', 'note-flower', '#d8b23c'],
  ['tiare', 'note-flower', '#dcb35c'],
  ['gardenia', 'note-gardenia', '#c9b48a'],
  ['orquidea', 'note-orchid', '#c45ba8'],
  ['heliotrop', 'note-heliotrope', '#8e6cc4'],
  ['ylang', 'note-flower', '#e5c23a'],
  ['muguet', 'note-flower', '#86b98c'],
  ['geranio', 'note-flower', '#e05780'],
  ['violeta', 'note-flower', '#7b52ab'],
  ['magnolia', 'note-lily', '#dda2b8'],
  ['lirio', 'note-lily', '#b9a3dc'],
  ['iris', 'note-lily', '#8e7cc3'],
  ['lavanda', 'note-lavender', '#8e6cc4'],
  ['alecrim', 'note-herb', '#4f8a55'],
  ['salvia', 'note-herb', '#75987a'],
  ['hortela', 'note-herb', '#2fae6a'],
  ['menta', 'note-herb', '#2fae6a'],
  ['manjericao', 'note-herb', '#3f9b4f'],
  ['davana', 'note-herb', '#8aa38f'],
  ['cha', 'note-herb', '#6c8f3c'],
  ['musgo', 'note-leaf', '#6b8e23'],
  ['patchouli', 'note-leaf', '#6b4f2a'],
  ['vetiver', 'note-grass', '#7a8b3a'],
  ['oud', 'note-wood', '#5c3b1e'],
  ['caxemira', 'note-cashmere', '#b89a84'],
  ['cashmere', 'note-cashmere', '#b89a84'],
  ['sandalo', 'note-wood', '#c08550'],
  ['cedro', 'note-wood', '#a0673a'],
  ['betula', 'note-smoke', '#6c6f73'],
  ['madeira', 'note-wood', '#8b5a2b'],
  ['cardamomo', 'note-spice', '#7aa35a'],
  ['noz-moscada', 'note-nut', '#8b5a2b'],
  ['canela', 'note-cinnamon', '#a0522d'],
  ['gengibre', 'note-root', '#d09a4e'],
  ['acafrao', 'note-saffron', '#c1121f'],
  ['cravo', 'note-spice', '#7a3e1d'],
  ['especiaria', 'note-spice', '#b5562b'],
  ['baunilha', 'note-pod', '#7a5230'],
  ['fava tonka', 'note-nut', '#4a3022'],
  ['tonka', 'note-nut', '#4a3022'],
  ['cacau', 'note-cocoa', '#8b4a2b'],
  ['chocolate', 'note-cocoa', '#5a3522'],
  ['cafe', 'note-coffee', '#4a2f22'],
  ['manteiga', 'note-butter', '#f2c94c'],
  ['amendoa', 'note-nut', '#c08552'],
  ['praline', 'note-nut', '#a86b3c'],
  ['caramelo', 'note-drop', '#c47a2c'],
  ['mel', 'note-honey', '#dfa125'],
  ['ambar', 'note-resin', '#d98a1c'],
  ['benjoim', 'note-resin', '#b8742a'],
  ['labdanum', 'note-resin', '#8c4a1c'],
  ['ladano', 'note-resin', '#8c4a1c'],
  ['olibano', 'note-frankincense', '#d9b45a'],
  ['mirra', 'note-resin', '#9c5a2a'],
  ['incenso', 'note-smoke', '#8a817c'],
  ['almiscar', 'note-musk', '#a996c4'],
  ['talco', 'note-musk', '#d3a6c0'],
  ['aldeido', 'note-sparkle', '#6f9fc8'],
  ['orvalho', 'note-dew', '#5bb8d9'],
  ['couro', 'note-leather', '#6f4429'],
  ['camurca', 'note-leather', '#9a6a44'],
  ['marinh', 'note-wave', '#2a9dcc'],
  ['oceano', 'note-wave', '#2a9dcc'],
  ['aquatic', 'note-wave', '#2a9dcc'],
  ['ozon', 'note-wave', '#5bb8d9'],
];

// Olfactory family shown under each note; derived from the icon, with overrides where the drawing is shared.
const CATEGORY_BY_ICON: Readonly<Record<string, string>> = {
  'note-citrus': 'Cítrico',
  'note-grape': 'Frutado',
  'note-berry': 'Frutado',
  'note-cherry': 'Frutado',
  'note-strawberry': 'Frutado',
  'note-fruit': 'Frutado',
  'note-plum': 'Frutado',
  'note-passionfruit': 'Frutado',
  'note-pineapple': 'Frutado',
  'note-mango': 'Frutado',
  'note-coconut': 'Gourmand',
  'note-rose': 'Floral',
  'note-flower': 'Floral',
  'note-lily': 'Floral',
  'note-gardenia': 'Floral',
  'note-orchid': 'Floral',
  'note-passionflower': 'Floral',
  'note-heliotrope': 'Floral',
  'note-lavender': 'Aromático',
  'note-herb': 'Aromático',
  'note-leaf': 'Verde',
  'note-grass': 'Terroso',
  'note-wood': 'Amadeirado',
  'note-cashmere': 'Amadeirado',
  'note-smoke': 'Defumado',
  'note-spice': 'Especiado',
  'note-cinnamon': 'Especiado',
  'note-root': 'Especiado',
  'note-saffron': 'Especiado',
  'note-pod': 'Gourmand',
  'note-nut': 'Gourmand',
  'note-drop': 'Gourmand',
  'note-sweet': 'Gourmand',
  'note-coffee': 'Gourmand',
  'note-cocoa': 'Gourmand',
  'note-honey': 'Gourmand',
  'note-candy': 'Gourmand',
  'note-smores': 'Gourmand',
  'note-dessert': 'Gourmand',
  'note-butter': 'Gourmand',
  'note-resin': 'Ambarado',
  'note-frankincense': 'Resinoso',
  'note-musk': 'Almiscarado',
  'note-sparkle': 'Aldehídico',
  'note-leather': 'Couro',
  'note-wave': 'Aquático',
  'note-dew': 'Aquático',
};

const CATEGORY_BY_KEYWORD: Readonly<Record<string, string>> = {
  'noz-moscada': 'Especiado',
  cafe: 'Gourmand',
  coco: 'Gourmand',
  patchouli: 'Terroso',
  musgo: 'Terroso',
  tabaco: 'Tabaco',
  'folha de tabaco': 'Tabaco',
  talco: 'Atalcado',
  iris: 'Atalcado',
  'frutas secas': 'Frutado',
  betula: 'Amadeirado',
  incenso: 'Resinoso',
  'pimenta-rosa': 'Especiado',
  'pimenta rosa': 'Especiado',
};

function matches(note: string, keyword: string): boolean {
  return (
	note === keyword ||
	note.startsWith(`${keyword} `) ||
	note.startsWith(`${keyword}-`) ||
	(keyword.length > 4 && note.startsWith(keyword)) ||
	note.includes(` ${keyword}`)
  );
}

const cache = new Map<string, NoteIllustration>();

/** Sprite icon, tint and olfactory family of a note (photos in /images/notes are not shipped with the SPA). */
export function getNoteIllustration(note: string): NoteIllustration {
  const name = note.trim();
  const cacheKey = name.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached) {
	return cached.name === name ? cached : { ...cached, name };
  }

  const normalized = normalize(name);
  const rule = RULES.find(([keyword]) => matches(normalized, keyword));
  const icon = rule ? rule[1] : FALLBACK_ICON;
  const color = rule ? rule[2] : FALLBACK_COLOR;
  const category = (rule && CATEGORY_BY_KEYWORD[rule[0]]) ?? CATEGORY_BY_ICON[icon] ?? '';

  const illustration: NoteIllustration = { name, icon, color, category };
  cache.set(cacheKey, illustration);
  return illustration;
}

export function spriteHref(icon: string): string {
  return `${NOTES_SPRITE_PATH}#${icon}`;
}
