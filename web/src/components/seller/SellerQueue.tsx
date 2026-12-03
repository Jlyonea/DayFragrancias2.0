import { useEffect, useRef, useState, type RefObject } from 'react';
import { genderLabel, queueFabLabel, queueSubtitle, selectedCountLabel } from '../../domain/sellerQueue';
import { CloseIcon } from '../Icons';
import { MOVE_TOLERANCE_PX, vibrate, type SellerQueueController } from './useSellerQueue';

const REORDER_HOLD_MS = 250;
const CLEAR_CONFIRM_MS = 3000;
const SORT_EDGE_PX = 48;

function GripIcon() {
  return (
	<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
	  <circle cx="9" cy="6" r="1.6"></circle>
	  <circle cx="15" cy="6" r="1.6"></circle>
	  <circle cx="9" cy="12" r="1.6"></circle>
	  <circle cx="15" cy="12" r="1.6"></circle>
	  <circle cx="9" cy="18" r="1.6"></circle>
	  <circle cx="15" cy="18" r="1.6"></circle>
	</svg>
  );
}

/** Check mark shown on selected cards (span.seller-select-check). */
export function SelectCheck() {
  return (
	<span className="seller-select-check" aria-hidden="true">
	  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
		<path d="M5 12.5l4.5 4.5L19 7.5"></path>
	  </svg>
	</span>
  );
}

interface SortState {
  item: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  active: boolean;
  timer: number;
  items: HTMLElement[];
  index: number;
  target: number;
  startScroll: number;
  listRect: DOMRect | null;
  step: number;
  centers: number[];
  minShift: number;
  maxShift: number;
}

/** Drag and drop reorder of the drawer list (hold an item, or grab the handle), ported from seller-queue.js. */
function useQueueSorting(
  listRef: RefObject<HTMLOListElement | null>,
  controller: SellerQueueController,
): void {
  const { reorder, suppressClicks, sortingRef } = controller;

  useEffect(() => {
	const list = listRef.current;
	if (!list) {
	  return;
	}

	let sort: SortState | null = null;

	const beginSort = () => {
	  if (!sort) {
		return;
	  }

	  const items = Array.from(list.children) as HTMLElement[];
	  const index = items.indexOf(sort.item);
	  if (index < 0) {
		sort = null;
		return;
	  }

	  const listRect = list.getBoundingClientRect();
	  const scrollTop = list.scrollTop;
	  const rects = items.map((element) => element.getBoundingClientRect());
	  const gap = parseFloat(getComputedStyle(list).rowGap) || 0;

	  Object.assign(sort, {
		active: true,
		items,
		index,
		target: index,
		startScroll: scrollTop,
		listRect,
		step: rects[index].height + gap,
		centers: rects.map((rect) => rect.top - listRect.top + scrollTop + rect.height / 2),
		minShift: rects[0].top - rects[index].top,
		maxShift: rects[rects.length - 1].top - rects[index].top,
	  });
	  sortingRef.current = true;

	  try {
		list.setPointerCapture(sort.pointerId);
	  } catch {
		// Capture is best effort; moves inside the list still work.
	  }

	  sort.item.classList.add('is-dragging');
	  list.classList.add('is-sorting');
	  vibrate(15);
	};

	const moveSort = (y: number) => {
	  if (!sort || !sort.listRect) {
		return;
	  }

	  if (y < sort.listRect.top + SORT_EDGE_PX) {
		list.scrollTop -= 10;
	  } else if (y > sort.listRect.bottom - SORT_EDGE_PX) {
		list.scrollTop += 10;
	  }

	  const current = sort;
	  const raw = y - current.startY + (list.scrollTop - current.startScroll);
	  const shift = Math.max(current.minShift, Math.min(current.maxShift, raw));
	  current.item.style.transform = `translateY(${shift}px) scale(1.02)`;

	  const center = current.centers[current.index] + shift;
	  let target = 0;
	  current.centers.forEach((value, i) => {
		if (i !== current.index && value < center) {
		  target += 1;
		}
	  });

	  current.items.forEach((element, i) => {
		if (i === current.index) {
		  return;
		}

		let offset = 0;
		if (current.index < target && i > current.index && i <= target) {
		  offset = -current.step;
		} else if (target < current.index && i >= target && i < current.index) {
		  offset = current.step;
		}

		element.style.transform = offset ? `translateY(${offset}px)` : '';
	  });

	  current.target = target;
	};

	const finishSort = (commit: boolean) => {
	  if (!sort) {
		return;
	  }

	  window.clearTimeout(sort.timer);
	  const finished = sort;
	  sort = null;
	  if (!finished.active) {
		return;
	  }

	  sortingRef.current = false;
	  suppressClicks();
	  list.classList.remove('is-sorting');
	  // React keeps the same <li> elements, so the inline drag styles must be cleared by hand.
	  finished.items.forEach((element) => {
		element.style.transform = '';
		element.classList.remove('is-dragging');
	  });

	  if (commit && finished.target !== finished.index) {
		reorder(finished.index, finished.target);
	  }
	};

	const onPointerDown = (event: PointerEvent) => {
	  const target = event.target as Element | null;
	  const item = target?.closest<HTMLElement>('.seller-queue-item');
	  if (!item || target?.closest('[data-queue-remove]') || (event.pointerType === 'mouse' && event.button !== 0)) {
		return;
	  }

	  finishSort(false);
	  sort = {
		item,
		pointerId: event.pointerId,
		startX: event.clientX,
		startY: event.clientY,
		active: false,
		timer: 0,
		items: [],
		index: -1,
		target: -1,
		startScroll: 0,
		listRect: null,
		step: 0,
		centers: [],
		minShift: 0,
		maxShift: 0,
	  };

	  if (target?.closest('[data-queue-handle]')) {
		event.preventDefault();
		beginSort();
	  } else {
		sort.timer = window.setTimeout(beginSort, REORDER_HOLD_MS);
	  }
	};

	const onPointerMove = (event: PointerEvent) => {
	  if (!sort || event.pointerId !== sort.pointerId) {
		return;
	  }

	  if (!sort.active) {
		if (Math.hypot(event.clientX - sort.startX, event.clientY - sort.startY) > MOVE_TOLERANCE_PX) {
		  finishSort(false);
		}

		return;
	  }

	  moveSort(event.clientY);
	};

	const onPointerUp = () => finishSort(true);
	const onPointerCancel = () => finishSort(sort ? sort.active : false);
	const onContextMenu = (event: MouseEvent) => event.preventDefault();
	// Keeps the page and the list from scrolling while an item is being dragged.
	const onTouchMove = (event: TouchEvent) => {
	  if (sort?.active) {
		event.preventDefault();
	  }
	};

	list.addEventListener('pointerdown', onPointerDown);
	list.addEventListener('pointermove', onPointerMove);
	list.addEventListener('pointerup', onPointerUp);
	list.addEventListener('pointercancel', onPointerCancel);
	list.addEventListener('contextmenu', onContextMenu);
	list.addEventListener('touchmove', onTouchMove, { passive: false });
	return () => {
	  if (sort) {
		window.clearTimeout(sort.timer);
	  }

	  sortingRef.current = false;
	  list.removeEventListener('pointerdown', onPointerDown);
	  list.removeEventListener('pointermove', onPointerMove);
	  list.removeEventListener('pointerup', onPointerUp);
	  list.removeEventListener('pointercancel', onPointerCancel);
	  list.removeEventListener('contextmenu', onContextMenu);
	  list.removeEventListener('touchmove', onTouchMove);
	};
  }, [listRef, reorder, suppressClicks, sortingRef]);
}

/** Port of _SellerQueue.cshtml: selection bar, queue button, queue drawer and the queue navigator. */
export function SellerQueue({ controller }: { controller: SellerQueueController }) {
  const {
	entries,
	queue,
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
	exitSelection,
	addSelected,
	toggleDrawer,
	closeDrawer,
	removeFromQueue,
	clearQueue,
	startViewing,
	jumpTo,
	setNavExpanded,
	exitViewing,
  } = controller;
  const listRef = useRef<HTMLOListElement>(null);
  const navListRef = useRef<HTMLOListElement>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const count = queue.length;
  const current = viewing ? entries.get(queue[position] ?? '') : undefined;

  useQueueSorting(listRef, controller);

  // The "Limpar" confirmation expires after a few seconds or when the drawer closes.
  useEffect(() => {
	if (!confirmingClear) {
	  return;
	}

	const timer = window.setTimeout(() => setConfirmingClear(false), CLEAR_CONFIRM_MS);
	return () => window.clearTimeout(timer);
  }, [confirmingClear]);

  const [drawerWasOpen, setDrawerWasOpen] = useState(drawerOpen);
  if (drawerWasOpen !== drawerOpen) {
	setDrawerWasOpen(drawerOpen);
	if (!drawerOpen) {
	  setConfirmingClear(false);
	}
  }

  useEffect(() => {
	if (navExpanded) {
	  navListRef.current?.querySelector('.is-current')?.scrollIntoView({ block: 'nearest' });
	}
  }, [navExpanded]);

  const onClear = () => {
	if (!confirmingClear) {
	  setConfirmingClear(true);
	  return;
	}

	setConfirmingClear(false);
	clearQueue();
  };

  return (
	<>
	  <div className="seller-select-bar" role="toolbar" aria-label="Seleção de produtos">
		<button type="button" className="seller-select-cancel" aria-label="Cancelar seleção" onClick={exitSelection}>
		  <CloseIcon />
		</button>
		<span className="seller-select-count" aria-live="polite">
		  {selectedCountLabel(selected.size)}
		</span>
		<button type="button" className="seller-select-add" disabled={selected.size === 0} onClick={addSelected}>
		  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
			<path d="M4 6h11M4 12h11M4 18h7M18 14v6M15 17h6"></path>
		  </svg>
		  Adicionar à fila
		</button>
	  </div>

	  <button
		type="button"
		className="seller-queue-fab"
		aria-expanded={drawerOpen}
		aria-controls="seller-queue-drawer"
		aria-label={queueFabLabel(count)}
		ref={fabRef}
		onClick={toggleDrawer}
	  >
		<svg
		  viewBox="0 0 24 24"
		  fill="none"
		  stroke="currentColor"
		  strokeWidth="2.2"
		  strokeLinecap="round"
		  strokeLinejoin="round"
		  aria-hidden="true"
		>
		  <path d="M8 6h12M8 12h12M8 18h12"></path>
		  <circle cx="4" cy="6" r="1.2"></circle>
		  <circle cx="4" cy="12" r="1.2"></circle>
		  <circle cx="4" cy="18" r="1.2"></circle>
		</svg>
		<span className="seller-queue-fab-label">Fila</span>
		<span key={fabBump} className={`seller-queue-fab-count${fabBump > 0 ? ' is-bumped' : ''}`} hidden={count === 0}>
		  {count}
		</span>
	  </button>

	  <section
		className={`seller-queue-drawer${drawerOpen ? ' is-open' : ''}`}
		id="seller-queue-drawer"
		aria-labelledby="seller-queue-title"
		ref={drawerRef}
	  >
		<header className="seller-queue-head">
		  <div>
			<h2 className="seller-queue-title" id="seller-queue-title">
			  Fila de apresentação
			</h2>
			<p className="seller-queue-subtitle">{queueSubtitle(count)}</p>
		  </div>
		  <button type="button" className="seller-queue-close" aria-label="Fechar fila" onClick={closeDrawer}>
			<CloseIcon />
		  </button>
		</header>
		<ol className="seller-queue-list" hidden={count === 0} ref={listRef}>
		  {queue.map((id, index) => {
			const item = entries.get(id);
			if (!item) {
			  return null;
			}

			return (
			  <li
				key={id}
				className="seller-queue-item"
				data-id={id}
				onClick={(event) => {
				  if (!(event.target as Element).closest('[data-queue-handle], [data-queue-remove]')) {
					startViewing(index);
				  }
				}}
			  >
				<span className="seller-queue-item-pos">{index + 1}</span>
				<img className="seller-queue-item-img" src={item.image} alt="" draggable={false} />
				<span className="seller-queue-item-text">
				  {item.brand && <span className="seller-queue-item-brand">{item.brand}</span>}
				  <span className="seller-queue-item-name">{item.name}</span>
				  <span className="seller-queue-item-gender">{genderLabel(item)}</span>
				</span>
				<button
				  type="button"
				  className="seller-queue-item-remove"
				  data-queue-remove={id}
				  aria-label={`Remover ${item.name} da fila`}
				  onClick={() => removeFromQueue(id)}
				>
				  <CloseIcon />
				</button>
				<span className="seller-queue-item-handle" data-queue-handle="" title="Arraste para reordenar">
				  <GripIcon />
				</span>
			  </li>
			);
		  })}
		</ol>
		<p className="seller-queue-empty" hidden={count > 0}>
		  Segure um produto por 1 segundo para entrar no modo seleção, toque nos outros que quiser e depois em{' '}
		  <strong>Adicionar à fila</strong>.
		</p>
		<footer className="seller-queue-foot">
		  <button
			type="button"
			className={`seller-queue-clear${confirmingClear ? ' is-confirming' : ''}`}
			disabled={count === 0}
			onClick={onClear}
		  >
			{confirmingClear ? 'Confirmar' : 'Limpar'}
		  </button>
		  <button type="button" className="seller-queue-play" disabled={count === 0} onClick={() => startViewing(0)}>
			<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
			  <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"></path>
			</svg>
			Ver fila
		  </button>
		</footer>
	  </section>

	  <div className={`seller-queue-nav${navExpanded ? ' is-expanded' : ''}`} hidden={!viewing} ref={navRef}>
		<div className="seller-queue-nav-bar">
		  <button
			type="button"
			className="seller-queue-nav-toggle"
			aria-expanded={navExpanded}
			aria-controls="seller-queue-nav-panel"
			aria-label="Mostrar itens da fila"
			ref={navToggleRef}
			onClick={() => setNavExpanded(!navExpanded)}
		  >
			<img className="seller-queue-nav-thumb" src={current?.image} alt="" />
			<span className="seller-queue-nav-text">
			  <span className="seller-queue-nav-label">Fila</span>
			  <span className="seller-queue-nav-pos" aria-live="polite">
				{viewing ? `${position + 1} / ${count}` : '1 / 1'}
			  </span>
			</span>
			<svg
			  className="seller-queue-nav-caret"
			  viewBox="0 0 24 24"
			  fill="none"
			  stroke="currentColor"
			  strokeWidth="2.5"
			  strokeLinecap="round"
			  strokeLinejoin="round"
			  aria-hidden="true"
			>
			  <path d="M6 9l6 6 6-6"></path>
			</svg>
		  </button>
		</div>
		<div className="seller-queue-nav-progress" aria-hidden="true">
		  <span style={{ width: viewing && count > 0 ? `${((position + 1) / count) * 100}%` : undefined }}></span>
		</div>
		<div className="seller-queue-nav-panel" id="seller-queue-nav-panel">
		  <div className="seller-queue-nav-panel-inner">
			<ol className="seller-queue-nav-list" ref={navListRef}>
			  {viewing &&
				queue.map((id, index) => {
				  const entry = entries.get(id);
				  if (!entry) {
					return null;
				  }

				  const isCurrent = index === position;
				  return (
					<li key={id}>
					  <button
						type="button"
						className={`seller-queue-nav-item${isCurrent ? ' is-current' : ''}`}
						aria-current={isCurrent ? 'true' : undefined}
						onClick={() => jumpTo(index)}
					  >
						<span className="seller-queue-nav-item-pos">{index + 1}</span>
						<img src={entry.image} alt="" draggable={false} />
						<span className="seller-queue-nav-item-text">
						  <span className="seller-queue-nav-item-name">{entry.name}</span>
						  <span className="seller-queue-nav-item-meta">
							{[entry.brand, genderLabel(entry)].filter(Boolean).join(' · ')}
						  </span>
						</span>
					  </button>
					</li>
				  );
				})}
			</ol>
			<button type="button" className="seller-queue-nav-exit" onClick={exitViewing}>
			  Sair da fila
			</button>
		  </div>
		</div>
	  </div>
	</>
  );
}
