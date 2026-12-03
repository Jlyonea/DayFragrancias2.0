import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  EMPTY_FILTERS,
  type CatalogFilterState,
  type FilterGroupKey,
  type SortOption,
} from '../../domain/filters';
import { isMobileViewport } from '../../hooks/useMediaQuery';

const SEARCH_DEBOUNCE_MS = 150;
const FILTERS_OPEN_STORAGE_KEY = 'dayfragrancias-filters-open';

export interface CatalogFiltersController {
  /** Applied state (search is debounced). */
  state: CatalogFilterState;
  searchInput: string;
  filtersOpen: boolean;
  openGroup: FilterGroupKey | null;
  setSearchInput: (value: string) => void;
  toggleOption: (group: FilterGroupKey, value: string) => void;
  setComposite: (value: boolean) => void;
  setOnlyAvailable: (value: boolean) => void;
  toggleOnlyFavorites: () => void;
  setSort: (value: SortOption) => void;
  setOpenGroup: (group: FilterGroupKey | null) => void;
  toggleFiltersOpen: () => void;
  reset: () => void;
}

// Last choice wins; without one, filters start open except on phones.
function initialFiltersOpen(): boolean {
  try {
	const stored = localStorage.getItem(FILTERS_OPEN_STORAGE_KEY);
	if (stored !== null) {
	  return stored === 'true';
	}
  } catch {
	// Storage unavailable; fall back to the default.
  }

  return !isMobileViewport();
}

function saveFiltersOpen(open: boolean): void {
  try {
	localStorage.setItem(FILTERS_OPEN_STORAGE_KEY, String(open));
  } catch {
	// Storage unavailable; the choice lasts for this page only.
  }
}

export function useCatalogFilters(): CatalogFiltersController {
  const [state, setState] = useState<CatalogFilterState>(EMPTY_FILTERS);
  const [searchInput, setSearchInputValue] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(initialFiltersOpen);
  const [openGroup, setOpenGroup] = useState<FilterGroupKey | null>(null);

  useEffect(() => {
	if (searchInput === state.search) {
	  return;
	}

	const timer = window.setTimeout(() => setState((current) => ({ ...current, search: searchInput })), SEARCH_DEBOUNCE_MS);
	return () => window.clearTimeout(timer);
  }, [searchInput, state.search]);

  const setSearchInput = useCallback((value: string) => setSearchInputValue(value), []);

  const toggleOption = useCallback((group: FilterGroupKey, value: string) => {
	setState((current) => {
	  const values = current.selected[group];
	  const next = values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
	  return { ...current, selected: { ...current.selected, [group]: next } };
	});
  }, []);

  const setComposite = useCallback((composite: boolean) => setState((current) => ({ ...current, composite })), []);
  const setOnlyAvailable = useCallback(
	(onlyAvailable: boolean) => setState((current) => ({ ...current, onlyAvailable })),
	[],
  );
  const toggleOnlyFavorites = useCallback(
	() => setState((current) => ({ ...current, onlyFavorites: !current.onlyFavorites })),
	[],
  );
  const setSort = useCallback((sort: SortOption) => setState((current) => ({ ...current, sort })), []);

  const toggleFiltersOpen = useCallback(() => {
	setFiltersOpen((open) => {
	  saveFiltersOpen(!open);
	  return !open;
	});
	setOpenGroup(null);
  }, []);

  const reset = useCallback(() => {
	setSearchInputValue('');
	setState(EMPTY_FILTERS);
	setOpenGroup(null);
  }, []);

  return useMemo(
	() => ({
	  state,
	  searchInput,
	  filtersOpen,
	  openGroup,
	  setSearchInput,
	  toggleOption,
	  setComposite,
	  setOnlyAvailable,
	  toggleOnlyFavorites,
	  setSort,
	  setOpenGroup,
	  toggleFiltersOpen,
	  reset,
	}),
	[
	  state,
	  searchInput,
	  filtersOpen,
	  openGroup,
	  setSearchInput,
	  toggleOption,
	  setComposite,
	  setOnlyAvailable,
	  toggleOnlyFavorites,
	  setSort,
	  toggleFiltersOpen,
	  reset,
	],
  );
}
