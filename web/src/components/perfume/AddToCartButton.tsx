import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Perfume, PerfumeSize } from '../../api/types';
import { useCart } from '../../stores/cart';

const ADDED_FEEDBACK_MS = 900;

interface AddToCartButtonProps {
  perfume: Perfume;
  size: PerfumeSize;
  className: string;
  fromModal?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  title?: string;
  children: ReactNode;
}

export function AddToCartButton({
  perfume,
  size,
  className,
  fromModal = false,
  disabled = false,
  ariaLabel,
  title,
  children,
}: AddToCartButtonProps) {
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleClick = () => {
	if (disabled) {
	  return;
	}

	const wasAdded = cart.addItem(
	  {
		id: perfume.id,
		name: perfume.name,
		brand: perfume.brand,
		size: size.label,
		price: size.price,
		stock: size.stock,
		image: perfume.bottleImageUrl,
	  },
	  { fromModal },
	);

	if (wasAdded) {
	  window.clearTimeout(timer.current);
	  setAdded(false);
	  requestAnimationFrame(() => setAdded(true));
	  timer.current = window.setTimeout(() => setAdded(false), ADDED_FEEDBACK_MS);
	}
  };

  return (
	<button
	  type="button"
	  className={`${className}${added ? ' is-added' : ''}`}
	  data-cart-add=""
	  disabled={disabled}
	  aria-label={ariaLabel}
	  title={title}
	  onClick={handleClick}
	>
	  {children}
	</button>
  );
}
