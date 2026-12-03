import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CART_STORAGE_KEY,
  LEGACY_CART_STORAGE_KEY,
  addToCart,
  changeQuantity as changeItemQuantity,
  parseStoredCart,
  removeFromCart,
  type CartItem,
  type CartProduct,
} from '../domain/cart';
import { isMobileViewport } from '../hooks/useMediaQuery';

export const CART_ITEM_ADDED_EVENT = 'cart:item-added';
export const PERFUME_MODAL_CLOSED_EVENT = 'perfume-modal:closed';
const MODAL_CLOSE_FALLBACK_MS = 500;
const OFFCANVAS_TRANSITION_MS = 300;

/** Bootstrap 5.3 offcanvas states, reproduced with classes so no Bootstrap JS is needed. */
export type PanelState = 'hidden' | 'showing' | 'shown' | 'hiding';

export interface AddOptions {
  /** The add button lives inside the open product modal. */
  fromModal: boolean;
}

interface CartContextValue {
  items: CartItem[];
  /** Increments on every successful add, so the badge can replay its bump animation. */
  bumpKey: number;
  panelState: PanelState;
  addItem: (product: CartProduct, options?: AddOptions) => boolean;
  changeQuantity: (key: string, delta: number) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  openPanel: () => void;
  closePanel: () => void;
  togglePanel: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadItems(): CartItem[] {
  try {
	const legacy = localStorage.getItem(LEGACY_CART_STORAGE_KEY);
	if (legacy !== null) {
	  if (localStorage.getItem(CART_STORAGE_KEY) === null) {
		localStorage.setItem(CART_STORAGE_KEY, legacy);
	  }

	  localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
	}

	return parseStoredCart(localStorage.getItem(CART_STORAGE_KEY));
  } catch {
	return [];
  }
}

function saveItems(items: CartItem[]): void {
  try {
	localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
	// Storage unavailable (private mode or quota); cart keeps working for this page.
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadItems);
  const [bumpKey, setBumpKey] = useState(0);
  const [panelState, setPanelState] = useState<PanelState>('hidden');
  const itemsRef = useRef(items);
  const timerRef = useRef(0);

  const update = useCallback((next: CartItem[]) => {
	itemsRef.current = next;
	saveItems(next);
	setItems(next);
  }, []);

  const openPanel = useCallback(() => {
	window.clearTimeout(timerRef.current);
	setPanelState((state) => (state === 'shown' || state === 'showing' ? state : 'showing'));
	timerRef.current = window.setTimeout(() => setPanelState('shown'), OFFCANVAS_TRANSITION_MS);
  }, []);

  const closePanel = useCallback(() => {
	window.clearTimeout(timerRef.current);
	setPanelState((state) => (state === 'hidden' ? state : 'hiding'));
	timerRef.current = window.setTimeout(() => setPanelState('hidden'), OFFCANVAS_TRANSITION_MS);
  }, []);

  const togglePanel = useCallback(() => {
	if (panelState === 'shown' || panelState === 'showing') {
	  closePanel();
	} else {
	  openPanel();
	}
  }, [panelState, openPanel, closePanel]);

  const openPanelAfterAdd = useCallback(
	(fromModal: boolean) => {
	  if (isMobileViewport()) {
		return;
	  }

	  if (!fromModal) {
		openPanel();
		return;
	  }

	  let opened = false;
	  const open = () => {
		if (!opened) {
		  opened = true;
		  document.removeEventListener(PERFUME_MODAL_CLOSED_EVENT, open);
		  openPanel();
		}
	  };
	  document.addEventListener(PERFUME_MODAL_CLOSED_EVENT, open, { once: true });
	  window.setTimeout(open, MODAL_CLOSE_FALLBACK_MS);
	},
	[openPanel],
  );

  const addItem = useCallback(
	(product: CartProduct, options: AddOptions = { fromModal: false }) => {
	  const result = addToCart(itemsRef.current, product);
	  update(result.items);
	  if (result.added) {
		setBumpKey((key) => key + 1);
		document.dispatchEvent(new CustomEvent(CART_ITEM_ADDED_EVENT, { detail: { id: String(product.id) } }));
	  }

	  openPanelAfterAdd(options.fromModal);
	  return result.added;
	},
	[update, openPanelAfterAdd],
  );

  const changeQuantity = useCallback(
	(key: string, delta: number) => update(changeItemQuantity(itemsRef.current, key, delta)),
	[update],
  );

  const removeItem = useCallback((key: string) => update(removeFromCart(itemsRef.current, key)), [update]);

  const clear = useCallback(() => {
	if (itemsRef.current.length > 0) {
	  update([]);
	}
  }, [update]);

  useEffect(() => {
	const onStorage = (event: StorageEvent) => {
	  if (event.key === CART_STORAGE_KEY) {
		const next = parseStoredCart(event.newValue);
		itemsRef.current = next;
		setItems(next);
	  }
	};
	window.addEventListener('storage', onStorage);
	return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
	const open = panelState !== 'hidden';
	document.body.classList.toggle('cart-open', open);
	return () => document.body.classList.remove('cart-open');
  }, [panelState]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const value = useMemo<CartContextValue>(
	() => ({ items, bumpKey, panelState, addItem, changeQuantity, removeItem, clear, openPanel, closePanel, togglePanel }),
	[items, bumpKey, panelState, addItem, changeQuantity, removeItem, clear, openPanel, closePanel, togglePanel],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
	throw new Error('useCart must be used inside CartProvider.');
  }

  return context;
}

/** Cart access for components shared with the seller pages, where there is no cart. */
export function useOptionalCart(): CartContextValue | null {
  return useContext(CartContext);
}
