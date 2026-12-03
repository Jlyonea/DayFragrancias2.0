import { useEffect, useRef } from 'react';
import { contactConfig } from '../../config';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatCartItemPrice,
  getCartTotal,
  getMaxQuantity,
} from '../../domain/cart';
import { formatPrice } from '../../domain/format';
import { useCart, type PanelState } from '../../stores/cart';

function panelClasses(state: PanelState): string {
  switch (state) {
	case 'showing':
	  return ' showing';
	case 'shown':
	  return ' show';
	case 'hiding':
	  return ' show hiding';
	default:
	  return '';
  }
}

/** Offcanvas cart (cart.js + Bootstrap offcanvas, reproduced with classes so no Bootstrap JS is needed). */
export function CartPanel() {
  const { items, panelState, changeQuantity, removeItem, clear, closePanel } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  const isEmpty = items.length === 0;
  const phoneDigits = contactConfig.whatsAppDigits;
  const isOpen = panelState === 'showing' || panelState === 'shown';

  useEffect(() => {
	if (panelState === 'showing') {
	  panelRef.current?.focus({ preventScroll: true });
	}
  }, [panelState]);

  useEffect(() => {
	if (!isOpen) {
	  return;
	}

	const onKeyDown = (event: KeyboardEvent) => {
	  if (event.key === 'Escape' && !document.body.classList.contains('perfume-modal-open')) {
		closePanel();
	  }
	};
	document.addEventListener('keydown', onKeyDown);
	return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closePanel]);

  const sendToWhatsApp = () => {
	if (isEmpty || !phoneDigits) {
	  return;
	}

	window.open(buildWhatsAppUrl(phoneDigits, buildWhatsAppMessage(items)), '_blank', 'noopener');
  };

  return (
	<div
	  className={`offcanvas offcanvas-end cart-panel${panelClasses(panelState)}`}
	  tabIndex={-1}
	  id="cart-panel"
	  aria-labelledby="cart-panel-title"
	  role={panelState === 'hidden' ? undefined : 'dialog'}
	  aria-modal={panelState === 'hidden' ? undefined : true}
	  ref={panelRef}
	>
	  <div className="offcanvas-header">
		<h2 className="offcanvas-title h4 cart-panel-title" id="cart-panel-title">
		  Seu carrinho
		</h2>
		<button type="button" className="btn-close" aria-label="Fechar" onClick={closePanel}></button>
	  </div>
	  <div className="offcanvas-body">
		<p className="cart-empty" hidden={!isEmpty}>
		  Seu carrinho está vazio.
		</p>
		<ul className="cart-items" hidden={isEmpty}>
		  {items.map((item) => {
			const atLimit = item.quantity >= getMaxQuantity(item);
			return (
			  <li key={item.key} className="cart-item" data-cart-item-id={item.key}>
				<img className="cart-item-image" src={item.image} alt={item.name} loading="lazy" />
				<div>
				  <div className="cart-item-name">{item.name}</div>
				  <div className="cart-item-price">{formatCartItemPrice(item)}</div>
				  <div className="cart-item-controls">
					<button
					  type="button"
					  className="cart-qty-button"
					  aria-label={`Diminuir quantidade de ${item.name}`}
					  onClick={() => changeQuantity(item.key, -1)}
					>
					  {'\u2212'}
					</button>
					<span className="cart-item-quantity">{item.quantity}</span>
					<button
					  type="button"
					  className="cart-qty-button"
					  aria-label={`Aumentar quantidade de ${item.name}`}
					  disabled={atLimit}
					  title={atLimit ? 'Limite do estoque' : undefined}
					  onClick={() => changeQuantity(item.key, 1)}
					>
					  +
					</button>
					<button
					  type="button"
					  className="cart-item-remove"
					  aria-label={`Remover ${item.name} do carrinho`}
					  onClick={() => removeItem(item.key)}
					>
					  Remover
					</button>
				  </div>
				</div>
				<div className="cart-item-subtotal">{formatPrice(item.price * item.quantity)}</div>
			  </li>
			);
		  })}
		</ul>
	  </div>
	  <div className="cart-footer">
		<div className="cart-total">
		  <span>Total</span>
		  <span>{formatPrice(getCartTotal(items))}</span>
		</div>
		<button type="button" className="cart-whatsapp-button" disabled={isEmpty || !phoneDigits} onClick={sendToWhatsApp}>
		  Enviar pelo WhatsApp
		</button>
		<button type="button" className="cart-clear-button" hidden={isEmpty} onClick={clear}>
		  Remover tudo
		</button>
	  </div>
	</div>
  );
}
