import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Perfume } from '../../api/types';
import type { CatalogTheme } from '../../domain/catalog';
import {
  addToQueue,
  moveInQueue,
  parseStoredQueue,
  QUEUE_STORAGE_KEY,
  toQueueEntry,
  type QueueEntry,
} from '../../domain/sellerQueue';
import { prefersReducedMotion } from '../../hooks/useMediaQuery';
import { PERFUME_MODAL_CLOSED_EVENT } from '../../stores/cart';
import type { PerfumeModalController } from '../perfume/PerfumeModal';

const LONG_PRESS_MS = 1000;
const PRESS_FEEDBACK_DELAY_MS = 150;
export const MOVE_TOLERANCE_PX = 10;
const CLICK_SUPPRESS_MS = 450;
const SWIPE_DISTANCE_RATIO = 0.2;
const SWIPE_VELOCITY = 0.45;
const EDGE_RESISTANCE = 0.3;
const SLIDE_DURATION_MS = 420;
const SLIDE_GAP_PX = 24;
const SLIDE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const THEMES: readonly CatalogTheme[] = ['theme-male', 'theme-female'];
const THEME_VARIABLES = [
  '--sf-text',
  '--sf-muted',
  '--sf-accent',
  '--sf-accent-2',
  '--sf-card-bg',
  '--sf-card-border',
  '--sf-card-shadow',
  '--sf-card-shadow-hover',
  '--sf-chip-bg',
  '--sf-chip-text',
  '--sf-panel-bg',
  '--sf-panel-image-bg',
  '--bs-secondary-color',
];

export function vibrate(ms: number): void {
  try {
	navigator.vibrate?.(ms);
  } catch {
	// Vibration is optional feedback.
  }
}

function applyTheme(theme: CatalogTheme | null): void {
  if (!theme) {
	return;
  }

  THEMES.forEach((name) => document.body.classList.toggle(name, name === theme));
}

function cardId(card: Element): string {
  return card.querySelector<HTMLElement>('[data-perfume-open]')?.dataset.perfumeId ?? '';
}

function loadQueue(knownIds: ReadonlySet<string>): string[] {
  try {
	return parseStoredQueue(localStorage.getItem(QUEUE_STORAGE_KEY), knownIds);
  } catch {
	return [];
  }
}

function saveQueue(queue: readonly string[]): void {
  try {
	localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
	// Storage full or blocked: the queue still works for this page view.
  }
}

function translateX(element: HTMLElement): number {
  const value = parseFloat(getComputedStyle(element).getPropertyValue('translate'));
  return Number.isFinite(value) ? value : 0;
}

interface SellerQueueOptions {
  /** Every perfume (both collections): the queue may mix them. */
  perfumes: readonly Perfume[];
  modal: PerfumeModalController;
  gridRef: RefObject<HTMLDivElement | null>;
  pageTheme: CatalogTheme;
}

export interface SellerQueueController {
  entries: ReadonlyMap<string, QueueEntry>;
  queue: string[];
  selecting: boolean;
  selected: ReadonlySet<string>;
  drawerOpen: boolean;
  viewing: boolean;
  position: number;
  navExpanded: boolean;
  fabBump: number;
  fabRef: RefObject<HTMLButtonElement | null>;
  drawerRef: RefObject<HTMLElement | null>;
  navRef: RefObject<HTMLDivElement | null>;
  navToggleRef: RefObject<HTMLButtonElement | null>;
  /** Set by the drawer while an item is being dragged (storage sync waits). */
  sortingRef: RefObject<boolean>;
  exitSelection: () => void;
  addSelected: () => void;
  toggleDrawer: () => void;
  closeDrawer: () => void;
  removeFromQueue: (id: string) => void;
  clearQueue: () => void;
  reorder: (from: number, to: number) => void;
  startViewing: (index: number) => void;
  jumpTo: (index: number) => void;
  setNavExpanded: (expanded: boolean) => void;
  exitViewing: () => void;
  suppressClicks: () => void;
}

/** Port of seller-queue.js: long-press multi-select, editable presentation queue and swipeable viewer. */
export function useSellerQueue({ perfumes, modal, gridRef, pageTheme }: SellerQueueOptions): SellerQueueController {
  const entries = useMemo(() => new Map(perfumes.map((perfume) => [String(perfume.id), toQueueEntry(perfume)])), [perfumes]);
  const knownIds = useMemo(() => new Set(entries.keys()), [entries]);

  const [queue, setQueueState] = useState<string[]>(() => loadQueue(knownIds));
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelectedState] = useState<ReadonlySet<string>>(() => new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [position, setPosition] = useState(0);
  const [navExpanded, setNavExpandedState] = useState(false);
  const [fabBump, setFabBump] = useState(0);

  const queueRef = useRef(queue);
  const selectingRef = useRef(false);
  const selectedRef = useRef<Set<string>>(new Set());
  const viewingRef = useRef(false);
  const positionRef = useRef(0);
  const navExpandedRef = useRef(false);
  const drawerOpenRef = useRef(false);
  const suppressUntilRef = useRef(0);
  const sortingRef = useRef(false);
  const slideRef = useRef<Animation | null>(null);
  const ghostsRef = useRef(new Set<HTMLElement>());
  const entriesRef = useRef(entries);
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const navToggleRef = useRef<HTMLButtonElement | null>(null);

  const { open: openModal, show: showModal, close: closeModal, panelRef } = modal;

  useEffect(() => {
	entriesRef.current = entries;
  }, [entries]);

  const updateQueue = useCallback((next: string[]) => {
	queueRef.current = next;
	saveQueue(next);
	setQueueState(next);
  }, []);

  const suppressClicks = useCallback(() => {
	suppressUntilRef.current = performance.now() + CLICK_SUPPRESS_MS;
  }, []);

  const setNavExpanded = useCallback((expanded: boolean) => {
	navExpandedRef.current = expanded;
	setNavExpandedState(expanded);
  }, []);

  // ---------- Selection ----------
  const updateSelected = useCallback((next: Set<string>) => {
	selectedRef.current = next;
	setSelectedState(next);
  }, []);

  const openDrawer = useCallback(() => {
	drawerOpenRef.current = true;
	setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
	drawerOpenRef.current = false;
	setDrawerOpen(false);
  }, []);

  const toggleDrawer = useCallback(() => {
	if (drawerOpenRef.current) {
	  closeDrawer();
	} else {
	  openDrawer();
	}
  }, [openDrawer, closeDrawer]);

  const enterSelection = useCallback(() => {
	selectingRef.current = true;
	setSelecting(true);
	closeDrawer();
  }, [closeDrawer]);

  const exitSelection = useCallback(() => {
	if (!selectingRef.current) {
	  return;
	}

	selectingRef.current = false;
	setSelecting(false);
	updateSelected(new Set());
  }, [updateSelected]);

  const setSelected = useCallback(
	(id: string, isSelected: boolean) => {
	  if (!id) {
		return;
	  }

	  const next = new Set(selectedRef.current);
	  if (isSelected) {
		next.add(id);
	  } else {
		next.delete(id);
	  }

	  updateSelected(next);
	},
	[updateSelected],
  );

  const addSelected = useCallback(() => {
	updateQueue(addToQueue(queueRef.current, selectedRef.current));
	exitSelection();
	setFabBump((key) => key + 1);
	openDrawer();
  }, [updateQueue, exitSelection, openDrawer]);

  const removeFromQueue = useCallback(
	(id: string) => updateQueue(queueRef.current.filter((item) => item !== id)),
	[updateQueue],
  );

  const clearQueue = useCallback(() => updateQueue([]), [updateQueue]);

  const reorder = useCallback(
	(from: number, to: number) => updateQueue(moveInQueue(queueRef.current, from, to)),
	[updateQueue],
  );

  // ---------- Viewer ----------
  const cancelSlide = useCallback(() => {
	slideRef.current?.cancel();
	slideRef.current = null;
  }, []);

  const clearGhosts = useCallback(() => {
	ghostsRef.current.forEach((ghost) => ghost.remove());
	ghostsRef.current.clear();
  }, []);

  const startViewing = useCallback(
	(index: number) => {
	  const current = queueRef.current;
	  if (current.length === 0 || index < 0) {
		return;
	  }

	  exitSelection();
	  closeDrawer();
	  const next = Math.min(index, current.length - 1);
	  viewingRef.current = true;
	  positionRef.current = next;
	  setViewing(true);
	  setPosition(next);
	  applyTheme(entriesRef.current.get(current[next])?.theme ?? null);
	  panelRef.current?.style.removeProperty('translate');
	  openModal(Number(current[next]), fabRef.current);
	  setNavExpanded(false);
	},
	[exitSelection, closeDrawer, openModal, panelRef, setNavExpanded],
  );

  const stopViewing = useCallback(() => {
	viewingRef.current = false;
	setViewing(false);
	cancelSlide();
	clearGhosts();
	const panel = panelRef.current;
	if (panel) {
	  panel.style.removeProperty('translate');
	  panel.classList.remove('is-swiping');
	}

	applyTheme(pageTheme);
	setNavExpanded(false);
  }, [cancelSlide, clearGhosts, panelRef, pageTheme, setNavExpanded]);

  const showCurrent = useCallback(() => {
	const id = queueRef.current[positionRef.current];
	applyTheme(entriesRef.current.get(id)?.theme ?? null);
	showModal(Number(id));
	setPosition(positionRef.current);
  }, [showModal]);

  // Snapshot of the item on screen, so it keeps sliding out while the next one slides in beside it.
  const createGhost = useCallback((panel: HTMLElement, offsetX: number): HTMLElement => {
	const styles = getComputedStyle(document.body);
	const ghost = panel.cloneNode(true) as HTMLElement;
	ghost.classList.add('is-queue-ghost');
	ghost.classList.remove('is-swiping');
	ghost.removeAttribute('role');
	ghost.removeAttribute('aria-modal');
	ghost.removeAttribute('aria-labelledby');
	ghost.removeAttribute('tabindex');
	ghost.setAttribute('aria-hidden', 'true');
	ghost.inert = true;
	ghost.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
	ghost.querySelectorAll('[name]').forEach((element) => element.removeAttribute('name'));
	THEME_VARIABLES.forEach((name) => ghost.style.setProperty(name, styles.getPropertyValue(name)));
	ghost.style.left = `${panel.offsetLeft}px`;
	ghost.style.top = `${panel.offsetTop}px`;
	ghost.style.width = `${panel.offsetWidth}px`;
	ghost.style.height = `${panel.offsetHeight}px`;
	ghost.style.setProperty('translate', `${offsetX}px 0`);
	const scrollTop = panel.scrollTop;
	panel.after(ghost);
	ghost.scrollTop = scrollTop;
	ghostsRef.current.add(ghost);
	return ghost;
  }, []);

  const springBack = useCallback((panel: HTMLElement, fromX: number) => {
	panel.style.removeProperty('translate');
	if (!fromX || prefersReducedMotion() || typeof panel.animate !== 'function') {
	  return;
	}

	panel.animate([{ translate: `${fromX}px 0` }, { translate: '0px 0' }], { duration: 280, easing: SLIDE_EASING });
  }, []);

  const bounce = useCallback((panel: HTMLElement, direction: number, fromX: number) => {
	panel.style.removeProperty('translate');
	if (prefersReducedMotion() || typeof panel.animate !== 'function') {
	  return;
	}

	panel.animate(
	  [{ translate: `${fromX}px 0` }, { translate: `${-direction * 28}px 0` }, { translate: '0px 0' }],
	  { duration: 360, easing: SLIDE_EASING },
	);
	vibrate(10);
  }, []);

  const go = useCallback(
	(index: number, direction?: number, fromX?: number) => {
	  const panel = panelRef.current;
	  if (!viewingRef.current || !panel) {
		return;
	  }

	  const dir = direction ?? (index > positionRef.current ? 1 : -1);
	  const startX = fromX ?? translateX(panel);
	  if (index < 0 || index >= queueRef.current.length) {
		cancelSlide();
		bounce(panel, dir, startX);
		return;
	  }

	  if (index === positionRef.current) {
		cancelSlide();
		springBack(panel, startX);
		return;
	  }

	  cancelSlide();
	  positionRef.current = index;
	  if (prefersReducedMotion() || typeof panel.animate !== 'function') {
		panel.style.removeProperty('translate');
		showCurrent();
		return;
	  }

	  // Both items travel together, side by side, with the same timing: one leaves while the other arrives.
	  const travel = panel.offsetWidth + SLIDE_GAP_PX;
	  const timing = { duration: SLIDE_DURATION_MS, easing: SLIDE_EASING };
	  const ghost = createGhost(panel, startX);
	  panel.style.removeProperty('translate');
	  showCurrent();

	  const leave = ghost.animate(
		[
		  { translate: `${startX}px 0`, opacity: 1 },
		  { translate: `${-dir * travel}px 0`, opacity: 0.6 },
		],
		{ ...timing, fill: 'forwards' },
	  );
	  leave.finished
		.catch(() => undefined)
		.then(() => {
		  ghost.remove();
		  ghostsRef.current.delete(ghost);
		});

	  const enter = panel.animate([{ translate: `${startX + dir * travel}px 0` }, { translate: '0px 0' }], timing);
	  slideRef.current = enter;
	  enter.finished
		.then(() => {
		  if (slideRef.current === enter) {
			slideRef.current = null;
		  }
		})
		.catch(() => undefined);
	},
	[panelRef, cancelSlide, bounce, springBack, showCurrent, createGhost],
  );

  const jumpTo = useCallback(
	(index: number) => {
	  setNavExpanded(false);
	  go(index, index > positionRef.current ? 1 : -1);
	},
	[go, setNavExpanded],
  );

  const exitViewing = useCallback(() => {
	setNavExpanded(false);
	closeModal();
  }, [closeModal, setNavExpanded]);

  // ---------- Body classes ----------
  useEffect(() => {
	document.body.classList.toggle('queue-selecting', selecting);
  }, [selecting]);

  useEffect(() => {
	document.body.classList.toggle('queue-drawer-open', drawerOpen);
  }, [drawerOpen]);

  useEffect(() => {
	document.body.classList.toggle('queue-viewing', viewing);
  }, [viewing]);

  useEffect(
	() => () => {
	  document.body.classList.remove('queue-selecting', 'queue-drawer-open', 'queue-viewing');
	  if (viewingRef.current) {
		// Leave the page theme to the page itself; drop only the theme borrowed from a queued item.
		THEMES.filter((theme) => theme !== pageTheme).forEach((theme) => document.body.classList.remove(theme));
	  }

	  ghostsRef.current.forEach((ghost) => ghost.remove());
	},
	[pageTheme],
  );

  // ---------- Long press on the grid ----------
  useEffect(() => {
	const grid = gridRef.current;
	if (!grid) {
	  return;
	}

	let press: {
	  card: Element;
	  x: number;
	  y: number;
	  fired: boolean;
	  timer: number;
	  feedbackTimer: number;
	} | null = null;

	const cancelPress = () => {
	  if (!press) {
		return;
	  }

	  window.clearTimeout(press.timer);
	  window.clearTimeout(press.feedbackTimer);
	  press.card.classList.remove('is-pressing');
	  press = null;
	};

	const endPress = () => {
	  if (press?.fired) {
		suppressClicks();
	  }

	  cancelPress();
	};

	const firePress = () => {
	  if (!press) {
		return;
	  }

	  press.fired = true;
	  press.card.classList.remove('is-pressing');
	  if (!selectingRef.current) {
		enterSelection();
	  }

	  setSelected(cardId(press.card), true);
	  vibrate(30);
	};

	const movedTooFar = (x: number, y: number) =>
	  press !== null && !press.fired && Math.hypot(x - press.x, y - press.y) > MOVE_TOLERANCE_PX;

	const onPointerDown = (event: PointerEvent) => {
	  const card = (event.target as Element | null)?.closest('.perfume-card');
	  if (!card || (event.pointerType === 'mouse' && event.button !== 0)) {
		return;
	  }

	  cancelPress();
	  press = {
		card,
		x: event.clientX,
		y: event.clientY,
		fired: false,
		feedbackTimer: window.setTimeout(() => card.classList.add('is-pressing'), PRESS_FEEDBACK_DELAY_MS),
		timer: window.setTimeout(firePress, LONG_PRESS_MS),
	  };
	};

	const onPointerMove = (event: PointerEvent) => {
	  if (movedTooFar(event.clientX, event.clientY)) {
		cancelPress();
	  }
	};

	const onTouchMove = (event: TouchEvent) => {
	  const touch = event.touches[0];
	  if (touch && movedTooFar(touch.clientX, touch.clientY)) {
		cancelPress();
	  }
	};

	// Touch browsers may cancel the pointer during a still long press; scrolling is handled below.
	const onPointerCancel = (event: PointerEvent) => {
	  if (event.pointerType !== 'touch') {
		endPress();
	  }
	};

	const onScroll = () => {
	  if (press && !press.fired) {
		cancelPress();
	  }
	};

	const onContextMenu = (event: MouseEvent) => {
	  if ((event.target as Element | null)?.closest('.perfume-card')) {
		event.preventDefault();
	  }
	};

	grid.addEventListener('pointerdown', onPointerDown);
	grid.addEventListener('pointermove', onPointerMove, { passive: true });
	grid.addEventListener('touchmove', onTouchMove, { passive: true });
	grid.addEventListener('pointerup', endPress);
	grid.addEventListener('touchend', endPress, { passive: true });
	grid.addEventListener('touchcancel', endPress, { passive: true });
	grid.addEventListener('pointercancel', onPointerCancel);
	grid.addEventListener('contextmenu', onContextMenu);
	window.addEventListener('scroll', onScroll, { passive: true, capture: true });

	return () => {
	  cancelPress();
	  grid.removeEventListener('pointerdown', onPointerDown);
	  grid.removeEventListener('pointermove', onPointerMove);
	  grid.removeEventListener('touchmove', onTouchMove);
	  grid.removeEventListener('pointerup', endPress);
	  grid.removeEventListener('touchend', endPress);
	  grid.removeEventListener('touchcancel', endPress);
	  grid.removeEventListener('pointercancel', onPointerCancel);
	  grid.removeEventListener('contextmenu', onContextMenu);
	  window.removeEventListener('scroll', onScroll, { capture: true });
	};
  }, [gridRef, enterSelection, setSelected, suppressClicks]);

  // Capture phase on document: runs before React's handlers, so taps select instead of opening the product.
  useEffect(() => {
	const onClick = (event: MouseEvent) => {
	  if (performance.now() < suppressUntilRef.current) {
		event.preventDefault();
		event.stopPropagation();
		return;
	  }

	  if (!selectingRef.current) {
		return;
	  }

	  const grid = gridRef.current;
	  const card = (event.target as Element | null)?.closest('.perfume-card');
	  if (!card || !grid?.contains(card)) {
		return;
	  }

	  event.preventDefault();
	  event.stopPropagation();
	  const id = cardId(card);
	  setSelected(id, !selectedRef.current.has(id));
	  if (selectedRef.current.size === 0) {
		exitSelection();
	  }
	};

	document.addEventListener('click', onClick, true);
	return () => document.removeEventListener('click', onClick, true);
  }, [gridRef, setSelected, exitSelection]);

  // Outside taps close the drawer and the navigator list.
  useEffect(() => {
	const onPointerDown = (event: PointerEvent) => {
	  const target = event.target as Node | null;
	  if (
		drawerOpenRef.current &&
		target &&
		!drawerRef.current?.contains(target) &&
		!fabRef.current?.contains(target)
	  ) {
		closeDrawer();
	  }

	  if (navExpandedRef.current && target && !navRef.current?.contains(target)) {
		setNavExpanded(false);
	  }
	};

	document.addEventListener('pointerdown', onPointerDown, true);
	return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [closeDrawer, setNavExpanded]);

  // ---------- Keyboard ----------
  useEffect(() => {
	const onKeyDown = (event: KeyboardEvent) => {
	  if (viewingRef.current) {
		if (event.key === 'Escape' && navExpandedRef.current) {
		  event.stopPropagation();
		  setNavExpanded(false);
		  navToggleRef.current?.focus();
		} else if (event.key === 'ArrowRight') {
		  go(positionRef.current + 1, 1);
		} else if (event.key === 'ArrowLeft') {
		  go(positionRef.current - 1, -1);
		}

		return;
	  }

	  if (event.key === 'Escape') {
		if (selectingRef.current) {
		  exitSelection();
		} else if (drawerOpenRef.current) {
		  closeDrawer();
		  fabRef.current?.focus();
		}
	  }
	};

	document.addEventListener('keydown', onKeyDown, true);
	return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [go, exitSelection, closeDrawer, setNavExpanded]);

  // ---------- Swipe between queued items ----------
  useEffect(() => {
	const panel = panelRef.current;
	if (!viewing || !panel) {
	  return;
	}

	let swipe: {
	  pointerId: number;
	  startX: number;
	  startY: number;
	  lastX: number;
	  lastTime: number;
	  velocity: number;
	  dx: number;
	  shown: number;
	  baseX: number;
	  dragging: boolean;
	} | null = null;

	const onPointerDown = (event: PointerEvent) => {
	  if (
		!viewingRef.current ||
		(event.pointerType === 'mouse' && event.button !== 0) ||
		(event.target as Element | null)?.closest('input, select, textarea')
	  ) {
		return;
	  }

	  swipe = {
		pointerId: event.pointerId,
		startX: event.clientX,
		startY: event.clientY,
		lastX: event.clientX,
		lastTime: performance.now(),
		velocity: 0,
		dx: 0,
		shown: 0,
		baseX: 0,
		dragging: false,
	  };
	};

	const onPointerMove = (event: PointerEvent) => {
	  if (!swipe || event.pointerId !== swipe.pointerId) {
		return;
	  }

	  const dx = event.clientX - swipe.startX;
	  const dy = event.clientY - swipe.startY;
	  if (!swipe.dragging) {
		if (Math.abs(dx) > MOVE_TOLERANCE_PX && Math.abs(dx) > Math.abs(dy) * 1.2) {
		  swipe.baseX = translateX(panel);
		  cancelSlide();
		  swipe.dragging = true;
		  panel.classList.add('is-swiping');
		  try {
			panel.setPointerCapture(event.pointerId);
		  } catch {
			// Capture is best effort.
		  }
		} else {
		  if (Math.abs(dy) > MOVE_TOLERANCE_PX) {
			swipe = null;
		  }

		  return;
		}
	  }

	  const atEdge = (dx > 0 && positionRef.current === 0) || (dx < 0 && positionRef.current === queueRef.current.length - 1);
	  const shown = swipe.baseX + (atEdge ? dx * EDGE_RESISTANCE : dx);
	  panel.style.setProperty('translate', `${shown}px 0`);

	  const now = performance.now();
	  const elapsed = now - swipe.lastTime;
	  if (elapsed > 0) {
		swipe.velocity = 0.8 * ((event.clientX - swipe.lastX) / elapsed) + 0.2 * swipe.velocity;
	  }

	  swipe.lastX = event.clientX;
	  swipe.lastTime = now;
	  swipe.dx = dx;
	  swipe.shown = shown;
	};

	const endSwipe = (cancelled: boolean) => {
	  if (!swipe) {
		return;
	  }

	  const finished = swipe;
	  swipe = null;
	  if (!finished.dragging) {
		return;
	  }

	  suppressClicks();
	  panel.classList.remove('is-swiping');
	  const direction = finished.dx < 0 ? 1 : -1;
	  const farEnough = Math.abs(finished.dx) > panel.offsetWidth * SWIPE_DISTANCE_RATIO;
	  const fastEnough =
		Math.abs(finished.velocity) > SWIPE_VELOCITY && Math.sign(finished.velocity) === Math.sign(finished.dx);
	  if (!cancelled && (farEnough || fastEnough)) {
		go(positionRef.current + direction, direction, finished.shown);
	  } else {
		springBack(panel, finished.shown);
	  }
	};

	const onPointerUp = () => endSwipe(false);
	const onPointerCancel = () => endSwipe(true);

	panel.addEventListener('pointerdown', onPointerDown);
	panel.addEventListener('pointermove', onPointerMove);
	panel.addEventListener('pointerup', onPointerUp);
	panel.addEventListener('pointercancel', onPointerCancel);
	return () => {
	  panel.removeEventListener('pointerdown', onPointerDown);
	  panel.removeEventListener('pointermove', onPointerMove);
	  panel.removeEventListener('pointerup', onPointerUp);
	  panel.removeEventListener('pointercancel', onPointerCancel);
	};
  }, [viewing, panelRef, cancelSlide, go, springBack, suppressClicks]);

  // ---------- Modal closed / other tabs ----------
  useEffect(() => {
	const onModalClosed = () => {
	  if (viewingRef.current) {
		stopViewing();
	  }
	};

	document.addEventListener(PERFUME_MODAL_CLOSED_EVENT, onModalClosed);
	return () => document.removeEventListener(PERFUME_MODAL_CLOSED_EVENT, onModalClosed);
  }, [stopViewing]);

  useEffect(() => {
	const onStorage = (event: StorageEvent) => {
	  if (event.key === QUEUE_STORAGE_KEY && !viewingRef.current && !sortingRef.current) {
		const next = parseStoredQueue(event.newValue, knownIds);
		queueRef.current = next;
		setQueueState(next);
	  }
	};

	window.addEventListener('storage', onStorage);
	return () => window.removeEventListener('storage', onStorage);
  }, [knownIds]);

  return {
	entries,
	queue,
	selecting,
	selected,
	drawerOpen,
	viewing,
	position,
	navExpanded,
	fabBump,
	fabRef,
	drawerRef,
	navRef,
	navToggleRef,
	sortingRef,
	exitSelection,
	addSelected,
	toggleDrawer,
	closeDrawer,
	removeFromQueue,
	clearQueue,
	reorder,
	startViewing,
	jumpTo,
	setNavExpanded,
	exitViewing,
	suppressClicks,
  };
}
