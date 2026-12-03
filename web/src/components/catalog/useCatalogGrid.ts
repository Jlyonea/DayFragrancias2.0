import { useMemo } from 'react';
import type { Perfume } from '../../api/types';
import { getFilterOptions, type CatalogFilterOptions } from '../../domain/catalog';
import { applyFilters, toCatalogItem, type CatalogItem, type CatalogFilterState } from '../../domain/filters';
import { orderByAvailability } from '../../domain/perfume';
import { useFavorites } from '../../stores/favorites';

export interface CatalogGrid {
  options: CatalogFilterOptions;
  /** Every card in display order; hidden ones stay mounted, like the original grid. */
  ordered: CatalogItem[];
  visibleIds: Set<number>;
  visibleCount: number;
}

/** Cards of one collection: available first (server order), filtered and sorted like catalog.js. */
export function useCatalogGrid(perfumes: readonly Perfume[], state: CatalogFilterState): CatalogGrid {
  const favorites = useFavorites();
  const items = useMemo(() => orderByAvailability(perfumes).map(toCatalogItem), [perfumes]);
  const options = useMemo(() => getFilterOptions(perfumes), [perfumes]);
  const { ordered, visibleIds } = useMemo(() => applyFilters(items, state, favorites), [items, state, favorites]);

  return { options, ordered, visibleIds, visibleCount: visibleIds.size };
}

/** Card tone (perfume-tone-1..4) from the position in the server order. */
export function toneClass(order: number): string {
  return `perfume-tone-${(order % 4) + 1}`;
}
