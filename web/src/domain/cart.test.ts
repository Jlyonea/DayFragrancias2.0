import { describe, expect, it } from 'vitest';
import {
  addToCart,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  changeQuantity,
  getCartCount,
  getCartTotal,
  parseStoredCart,
  removeFromCart,
  type CartProduct,
} from './cart';

const sauvage: CartProduct = {
  id: 1,
  name: 'Sauvage',
  brand: 'Dior',
  size: '100 ml',
  price: 499.9,
  stock: 2,
  image: '/a.svg',
};

describe('cart', () => {
  it('adds new items and increments existing ones up to the stock', () => {
	let result = addToCart([], sauvage);
	expect(result.added).toBe(true);
	expect(result.items).toHaveLength(1);
	expect(result.items[0]).toMatchObject({ key: '1|100 ml', id: '1', quantity: 1 });

	result = addToCart(result.items, sauvage);
	expect(result.items[0].quantity).toBe(2);

	result = addToCart(result.items, sauvage);
	expect(result.added).toBe(false);
	expect(result.items[0].quantity).toBe(2);
  });

  it('keeps sizes of the same perfume as separate items', () => {
	const items = addToCart(addToCart([], sauvage).items, { ...sauvage, size: '60 ml', price: 399 }).items;
	expect(items.map((item) => item.key)).toEqual(['1|100 ml', '1|60 ml']);
	expect(getCartCount(items)).toBe(2);
	expect(getCartTotal(items)).toBeCloseTo(898.9);
  });

  it('changes quantity within the stock and removes at zero', () => {
	const items = addToCart([], sauvage).items;
	expect(changeQuantity(items, '1|100 ml', 5)[0].quantity).toBe(2);
	expect(changeQuantity(items, '1|100 ml', -1)).toEqual([]);
	expect(removeFromCart(items, '1|100 ml')).toEqual([]);
  });

  it('builds the WhatsApp message and URL', () => {
	const items = addToCart(addToCart([], sauvage).items, sauvage).items;
	const message = buildWhatsAppMessage(items);
	expect(message).toBe(
	  [
		'Olá! Vim pelo site da *DayFragrâncias* e tenho interesse nestes produtos:',
		'',
		'1. *Sauvage (Dior)*',
		'   100 ml | 2x R$ 499,90 = R$ 999,80',
		'',
		'*Total (2 itens): R$ 999,80*',
		'',
		'Poderia confirmar a disponibilidade e as formas de pagamento e entrega?',
	  ].join('\n'),
	);
	expect(buildWhatsAppUrl('+55 (11) 98765-4321', 'Olá & tchau')).toBe(
	  'https://wa.me/5511987654321?text=Ol%C3%A1%20%26%20tchau',
	);
  });

  it('parses only valid stored items', () => {
	const raw = JSON.stringify([
	  { id: 1, name: 'A', size: '50 ml', price: 10, quantity: 2 },
	  { id: 2, price: 10, quantity: 0 },
	  { name: 'no id', price: 10, quantity: 1 },
	]);
	const items = parseStoredCart(raw);
	expect(items).toHaveLength(1);
	expect(items[0]).toMatchObject({ key: '1|50 ml', id: '1', stock: null, quantity: 2 });
	expect(parseStoredCart('not json')).toEqual([]);
  });
});
