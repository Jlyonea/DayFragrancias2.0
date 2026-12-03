import type { Perfume, PerfumeSize } from '../api/types';

export function size(label: string, price: number, stock: number): PerfumeSize {
  return { label, price, stock };
}

export function makePerfume(overrides: Partial<Perfume> = {}): Perfume {
  return {
	id: 1,
	name: 'Perfume',
	brand: 'Marca',
	gender: 'Male',
	isFeatured: false,
	olfactoryFamily: 'Amadeirado',
	description: '',
	concentration: 'Eau de Parfum',
	longevity: 'Alta (8h+)',
	projection: 'Moderada',
	seasons: [],
	timesOfDay: [],
	bottleImageUrl: '/images/perfumes/male-1.svg',
	boxImageUrl: null,
	topNotes: [],
	heartNotes: [],
	baseNotes: [],
	occasions: [],
	sizes: [size('100 ml', 300, 10)],
	...overrides,
  };
}

function base64Url(value: string): string {
  const binary = Array.from(new TextEncoder().encode(value), (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Unsigned JWT with the given payload (the client only reads "exp"). */
export function makeJwt(payload: Record<string, unknown>): string {
  return `${base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64Url(JSON.stringify(payload))}.signature`;
}

export function jwtExpiringIn(seconds: number, now: number = Date.now()): string {
  return makeJwt({ role: 'seller', exp: Math.floor(now / 1000) + seconds });
}
