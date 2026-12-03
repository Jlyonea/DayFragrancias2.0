import { useEffect, useLayoutEffect, useRef } from 'react';
import type { CatalogFilterOptions } from '../../domain/catalog';
import { activeFilterCount, groupLabel, SORT_OPTIONS, type FilterGroupKey, type SortOption } from '../../domain/filters';
import { useFavorites } from '../../stores/favorites';
import { HEART_PATH } from '../Icons';
import type { CatalogFiltersController } from './useCatalogFilters';

interface MultiSelectProps {
  group: FilterGroupKey;
  title: string;
  emptyLabel: string;
  pluralLabel: string;
  options: readonly string[];
  controller: CatalogFiltersController;
}

function MultiSelect({ group, title, emptyLabel, pluralLabel, options, controller }: MultiSelectProps) {
  const { state, openGroup, setOpenGroup, toggleOption } = controller;
  const selected = state.selected[group];
  const open = openGroup === group;
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Opens the panel toward the left when it would go past the right edge of the screen.
  useLayoutEffect(() => {
	const details = detailsRef.current;
	if (!details || !open) {
	  return;
	}

	details.classList.remove('is-align-end');
	if (panelRef.current && panelRef.current.getBoundingClientRect().right > document.documentElement.clientWidth) {
	  details.classList.add('is-align-end');
	}
  }, [open]);

  return (
	<details
	  ref={detailsRef}
	  className={`catalog-multiselect${selected.length > 0 ? ' has-selection' : ''}`}
	  data-filter-group={group}
	  open={open}
	>
	  <summary
		className="catalog-multiselect-summary"
		onClick={(event) => {
		  event.preventDefault();
		  setOpenGroup(open ? null : group);
		}}
	  >
		<span className="visually-hidden">{title}: </span>
		<span className="catalog-multiselect-label">{groupLabel(selected, emptyLabel, pluralLabel)}</span>
	  </summary>
	  <div className="catalog-multiselect-panel" role="group" aria-label={title} ref={panelRef}>
		{options.length === 0 && <p className="catalog-multiselect-empty">Nenhuma opção disponível.</p>}
		{options.map((option) => (
		  <label key={option} className="catalog-multiselect-option">
			<input
			  type="checkbox"
			  value={option}
			  checked={selected.includes(option)}
			  onChange={() => toggleOption(group, option)}
			/>
			<span>{option}</span>
		  </label>
		))}
	  </div>
	</details>
  );
}

interface CatalogToolbarProps {
  options: CatalogFilterOptions;
  controller: CatalogFiltersController;
}

export function CatalogToolbar({ options, controller }: CatalogToolbarProps) {
  const {
	state,
	searchInput,
	filtersOpen,
	openGroup,
	setOpenGroup,
	setSearchInput,
	setSort,
	toggleOnlyFavorites,
	setComposite,
	setOnlyAvailable,
	toggleFiltersOpen,
  } = controller;
  const favorites = useFavorites();
  const toolbarRef = useRef<HTMLElement>(null);
  const activeCount = activeFilterCount(state);

  useEffect(() => {
	if (openGroup === null) {
	  return;
	}

	const onClick = (event: MouseEvent) => {
	  if (!(event.target instanceof Element) || !event.target.closest('[data-filter-group]')) {
		setOpenGroup(null);
	  }
	};
	const onKeyDown = (event: KeyboardEvent) => {
	  if (event.key !== 'Escape') {
		return;
	  }

	  toolbarRef.current?.querySelector<HTMLElement>(`[data-filter-group="${openGroup}"] summary`)?.focus();
	  setOpenGroup(null);
	};

	document.addEventListener('click', onClick);
	document.addEventListener('keydown', onKeyDown);
	return () => {
	  document.removeEventListener('click', onClick);
	  document.removeEventListener('keydown', onKeyDown);
	};
  }, [openGroup, setOpenGroup]);

  return (
	<section
	  ref={toolbarRef}
	  className={`catalog-toolbar${filtersOpen ? ' is-filters-open' : ''}`}
	  aria-label="Busca e filtros"
	  data-catalog-toolbar=""
	>
	  <label className="catalog-search">
		<span className="visually-hidden">Buscar perfume</span>
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
		  <circle cx="11" cy="11" r="7"></circle>
		  <path d="M20 20l-4-4"></path>
		</svg>
		<input
		  type="search"
		  placeholder="Buscar por nome, marca, nota ou ocasião..."
		  autoComplete="off"
		  value={searchInput}
		  onChange={(event) => setSearchInput(event.target.value)}
		/>
	  </label>
	  <button
		type="button"
		className="catalog-filters-toggle"
		aria-expanded={filtersOpen}
		aria-controls="catalog-filters"
		onClick={toggleFiltersOpen}
	  >
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
		  <path d="M4 6h16M7 12h10M10 18h4"></path>
		</svg>
		<span>Filtros</span>
		<span className="catalog-filters-count" hidden={activeCount === 0}>
		  {activeCount}
		</span>
		<svg
		  className="catalog-filters-chevron"
		  viewBox="0 0 16 16"
		  fill="none"
		  stroke="currentColor"
		  strokeWidth="2"
		  strokeLinecap="round"
		  strokeLinejoin="round"
		  aria-hidden="true"
		>
		  <path d="M4 6l4 4 4-4"></path>
		</svg>
	  </button>
	  <div className="catalog-filters" id="catalog-filters">
		<MultiSelect
		  group="brand"
		  title="Marca"
		  emptyLabel="Todas as marcas"
		  pluralLabel="marcas"
		  options={options.brands}
		  controller={controller}
		/>
		<MultiSelect
		  group="family"
		  title="Família olfativa"
		  emptyLabel="Todas as famílias"
		  pluralLabel="famílias"
		  options={options.families}
		  controller={controller}
		/>
		<MultiSelect
		  group="occasion"
		  title="Ocasião"
		  emptyLabel="Todas as ocasiões"
		  pluralLabel="ocasiões"
		  options={options.occasions}
		  controller={controller}
		/>
		<label className="catalog-select catalog-sort">
		  <span className="visually-hidden">Ordenar por</span>
		  <select value={state.sort} onChange={(event) => setSort(event.target.value as SortOption)}>
			{SORT_OPTIONS.map((option) => (
			  <option key={option.value} value={option.value}>
				{option.label}
			  </option>
			))}
		  </select>
		</label>
		<button
		  type="button"
		  className={`catalog-favorites-toggle${state.onlyFavorites ? ' is-active' : ''}`}
		  aria-pressed={state.onlyFavorites}
		  onClick={toggleOnlyFavorites}
		>
		  <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
			<path d={HEART_PATH}></path>
		  </svg>
		  <span>Favoritos</span>
		  <span className="catalog-favorites-count" hidden={favorites.size === 0}>
			{favorites.size}
		  </span>
		</button>
		<label
		  className="catalog-check"
		  title="Ligado: traz perfumes com pelo menos uma das características escolhidas. Desligado: só perfumes com todas elas."
		>
		  <input type="checkbox" checked={state.composite} onChange={(event) => setComposite(event.target.checked)} />
		  <span>Filtro composto</span>
		</label>
		<label className="catalog-check">
		  <input
			type="checkbox"
			checked={state.onlyAvailable}
			onChange={(event) => setOnlyAvailable(event.target.checked)}
		  />
		  <span>Só disponíveis</span>
		</label>
	  </div>
	</section>
  );
}
