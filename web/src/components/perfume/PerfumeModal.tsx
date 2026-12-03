import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { CART_ITEM_ADDED_EVENT, PERFUME_MODAL_CLOSED_EVENT } from '../../stores/cart';
import { CloseIcon } from '../Icons';

const CLOSE_FALLBACK_MS = 400;
const PERFUME_HASH_PATTERN = /^#perfume-(\d+)$/;

export interface PerfumeModalController {
  perfumeId: number | null;
  isClosing: boolean;
  panelRef: RefObject<HTMLDivElement | null>;
  /** Opens the modal inflating from the trigger's card. */
  open: (perfumeId: number, trigger?: HTMLElement | null) => void;
  /** Swaps the perfume shown in the open modal synchronously (used by similar cards and the seller queue). */
  show: (perfumeId: number) => void;
  close: () => void;
  isOpen: () => boolean;
  finishClose: () => void;
}

function clearPerfumeHash(): void {
  if (PERFUME_HASH_PATTERN.test(window.location.hash)) {
	history.replaceState(history.state, '', window.location.pathname + window.location.search);
  }
}

function cardTrigger(perfumeId: number): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.perfume-card-open[data-perfume-id="${perfumeId}"]`);
}

/** Port of the catalog.js modal: balloon open from the card, closing animation, focus restore and #perfume-N links. */
export function usePerfumeModal(): PerfumeModalController {
  const [perfumeId, setPerfumeId] = useState<number | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const openIdRef = useRef<number | null>(null);
  const closingRef = useRef(false);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef(true);
  const closeTimerRef = useRef(0);

  const open = useCallback((id: number, trigger?: HTMLElement | null) => {
	window.clearTimeout(closeTimerRef.current);
	const origin = trigger ?? document.body;
	lastTriggerRef.current = trigger ?? null;
	closingRef.current = false;
	openIdRef.current = id;
	flushSync(() => {
	  setIsClosing(false);
	  setPerfumeId(id);
	});
	document.body.classList.add('perfume-modal-open');

	const panel = panelRef.current;
	if (!panel) {
	  return;
	}

	panel.scrollTop = 0;
	// Inflate the panel from the clicked card position.
	const card = origin.closest('.perfume-card') ?? origin;
	const rect = card.getBoundingClientRect();
	panel.style.setProperty('--balloon-origin-x', `${rect.left + rect.width / 2 - panel.offsetLeft}px`);
	panel.style.setProperty('--balloon-origin-y', `${rect.top + rect.height / 2 - panel.offsetTop}px`);
	panel.focus({ preventScroll: true });
  }, []);

  const show = useCallback((id: number) => {
	if (openIdRef.current === null) {
	  return;
	}

	openIdRef.current = id;
	flushSync(() => setPerfumeId(id));
	panelRef.current?.scrollTo({ top: 0, behavior: 'instant' });
	const trigger = cardTrigger(id);
	if (trigger) {
	  lastTriggerRef.current = trigger;
	}
  }, []);

  const finishClose = useCallback(() => {
	if (!closingRef.current) {
	  return;
	}

	window.clearTimeout(closeTimerRef.current);
	closingRef.current = false;
	openIdRef.current = null;
	setIsClosing(false);
	setPerfumeId(null);
	document.body.classList.remove('perfume-modal-open');

	if (lastTriggerRef.current && restoreFocusRef.current) {
	  lastTriggerRef.current.focus();
	}

	restoreFocusRef.current = true;
	clearPerfumeHash();
	document.dispatchEvent(new CustomEvent(PERFUME_MODAL_CLOSED_EVENT));
  }, []);

  const close = useCallback(() => {
	if (openIdRef.current === null || closingRef.current) {
	  return;
	}

	closingRef.current = true;
	setIsClosing(true);
	closeTimerRef.current = window.setTimeout(finishClose, CLOSE_FALLBACK_MS);
  }, [finishClose]);

  const isOpen = useCallback(() => openIdRef.current !== null && !closingRef.current, []);

  useEffect(() => {
	const onKeyDown = (event: KeyboardEvent) => {
	  if (event.key === 'Escape') {
		close();
	  }
	};
	const onItemAdded = () => {
	  if (openIdRef.current === null) {
		return;
	  }

	  restoreFocusRef.current = false;
	  close();
	};

	document.addEventListener('keydown', onKeyDown);
	document.addEventListener(CART_ITEM_ADDED_EVENT, onItemAdded);
	return () => {
	  document.removeEventListener('keydown', onKeyDown);
	  document.removeEventListener(CART_ITEM_ADDED_EVENT, onItemAdded);
	};
  }, [close]);

  useEffect(
	() => () => {
	  window.clearTimeout(closeTimerRef.current);
	  document.body.classList.remove('perfume-modal-open');
	},
	[],
  );

  return useMemo(
	() => ({ perfumeId, isClosing, panelRef, open, show, close, isOpen, finishClose }),
	[perfumeId, isClosing, open, show, close, isOpen, finishClose],
  );
}

/** Opens the perfume from a "#perfume-N" link once the cards are rendered (featured cards on the home page link here). */
export function useOpenFromHash(controller: PerfumeModalController, ready: boolean): void {
  const { open } = controller;
  const handled = useRef(false);

  useEffect(() => {
	if (!ready || handled.current) {
	  return;
	}

	handled.current = true;
	const match = window.location.hash.match(PERFUME_HASH_PATTERN);
	if (!match) {
	  return;
	}

	const id = Number(match[1]);
	const trigger = cardTrigger(id);
	if (!trigger) {
	  clearPerfumeHash();
	  return;
	}

	trigger.scrollIntoView({ block: 'center' });
	open(id, trigger);
  }, [ready, open]);
}

interface PerfumeModalProps {
  controller: PerfumeModalController;
  children: ReactNode;
}

export function PerfumeModal({ controller, children }: PerfumeModalProps) {
  const { perfumeId, isClosing, panelRef, close, finishClose } = controller;

  return (
	<div className={`perfume-modal${isClosing ? ' is-closing' : ''}`} id="perfume-modal" hidden={perfumeId === null}>
	  <div className="perfume-modal-backdrop" data-modal-close="" onClick={close}></div>
	  <div
		className="perfume-modal-panel"
		role="dialog"
		aria-modal="true"
		aria-labelledby="perfume-modal-title"
		tabIndex={-1}
		ref={panelRef}
		onAnimationEnd={(event) => {
		  if (event.target === event.currentTarget && isClosing) {
			finishClose();
		  }
		}}
	  >
		<button type="button" className="perfume-modal-close" aria-label="Fechar" data-modal-close="" onClick={close}>
		  <CloseIcon />
		</button>
		<div className="perfume-modal-content">{perfumeId !== null ? children : null}</div>
	  </div>
	</div>
  );
}
