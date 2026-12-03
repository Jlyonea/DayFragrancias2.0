import { digitsOnly, formatPrice } from './format';

export const CART_STORAGE_KEY = 'dayfragrancias-cart';
export const LEGACY_CART_STORAGE_KEY = 'dayfragancias-cart';

export interface CartItem {
  key: string;
  id: string;
  name: string;
  brand: string;
  size: string;
  price: number;
  /** Units in stock when the item was added; null when unknown (no limit). */
  stock: number | null;
  image: string;
  quantity: number;
}

export interface CartProduct {
  id: string | number;
  name: string;
  brand: string;
  size: string;
  price: number;
  stock: number | null;
  image: string;
}

export interface AddResult {
  items: CartItem[];
  /** False when the stock limit was already reached. */
  added: boolean;
}

export function buildCartKey(id: string | number, size: string | null | undefined): string {
  return `${id}|${size ?? ''}`;
}

export function getMaxQuantity(item: Pick<CartItem, 'stock'>): number {
  return item.stock !== null && Number.isFinite(item.stock) && item.stock > 0 ? item.stock : Infinity;
}

export function addToCart(items: readonly CartItem[], product: CartProduct): AddResult {
  if (!Number.isFinite(product.price)) {
	return { items: [...items], added: false };
  }

  const id = String(product.id);
  const key = buildCartKey(id, product.size);
  const existing = items.find((item) => item.key === key);
  if (existing) {
	const refreshed: CartItem = {
	  ...existing,
	  stock: product.stock !== null && Number.isFinite(product.stock) ? product.stock : existing.stock,
	};
	if (refreshed.quantity >= getMaxQuantity(refreshed)) {
	  return { items: items.map((item) => (item.key === key ? refreshed : item)), added: false };
	}

	return {
	  items: items.map((item) => (item.key === key ? { ...refreshed, quantity: refreshed.quantity + 1 } : item)),
	  added: true,
	};
  }

  return {
	items: [
	  ...items,
	  {
		key,
		id,
		name: product.name,
		brand: product.brand,
		size: product.size,
		price: product.price,
		stock: product.stock !== null && Number.isFinite(product.stock) ? product.stock : null,
		image: product.image,
		quantity: 1,
	  },
	],
	added: true,
  };
}

/** Clamped to the stock limit; reaching zero removes the item. */
export function changeQuantity(items: readonly CartItem[], key: string, delta: number): CartItem[] {
  return items.flatMap((item) => {
	if (item.key !== key) {
	  return [item];
	}

	const quantity = Math.min(item.quantity + delta, getMaxQuantity(item));
	return quantity <= 0 ? [] : [{ ...item, quantity }];
  });
}

export function removeFromCart(items: readonly CartItem[], key: string): CartItem[] {
  return items.filter((item) => item.key !== key);
}

export function getCartTotal(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function getCartCount(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function formatCartItemPrice(item: CartItem): string {
  return [item.size, formatPrice(item.price)].filter(Boolean).join(' \u00b7 ');
}

export function buildWhatsAppMessage(items: readonly CartItem[]): string {
  const lines = items.map((item, index) => {
	const title = [item.name, item.brand && `(${item.brand})`].filter(Boolean).join(' ');
	const details = [item.size, `${item.quantity}x ${formatPrice(item.price)}`].filter(Boolean).join(' | ');
	return `${index + 1}. *${title}*\n   ${details} = ${formatPrice(item.price * item.quantity)}`;
  });

  const count = getCartCount(items);
  return [
	'Olá! Vim pelo site da *DayFragrâncias* e tenho interesse nestes produtos:',
	'',
	...lines,
	'',
	`*Total (${count} ${count === 1 ? 'item' : 'itens'}): ${formatPrice(getCartTotal(items))}*`,
	'',
	'Poderia confirmar a disponibilidade e as formas de pagamento e entrega?',
  ].join('\n');
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  return `https://wa.me/${digitsOnly(phone)}?text=${encodeURIComponent(message)}`;
}

function isStoredItem(value: unknown): value is Partial<CartItem> & { id: string; quantity: number; price: number } {
  if (value === null || typeof value !== 'object') {
	return false;
  }

  const item = value as Record<string, unknown>;
  return (
	Boolean(item.id) &&
	typeof item.quantity === 'number' &&
	item.quantity > 0 &&
	typeof item.price === 'number' &&
	Number.isFinite(item.price)
  );
}

/** Parses the stored cart, keeping only valid entries (same rules as cart.js). */
export function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) {
	return [];
  }

  try {
	const stored: unknown = JSON.parse(raw);
	if (!Array.isArray(stored)) {
	  return [];
	}

	return stored.filter(isStoredItem).map((item) => ({
	  key: item.key || buildCartKey(item.id, item.size),
	  id: String(item.id),
	  name: item.name ?? '',
	  brand: item.brand ?? '',
	  size: item.size ?? '',
	  price: item.price,
	  stock: typeof item.stock === 'number' && Number.isFinite(item.stock) ? item.stock : null,
	  image: item.image ?? '',
	  quantity: item.quantity,
	}));
  } catch {
	return [];
  }
}
