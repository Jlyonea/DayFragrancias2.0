import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { CatalogResponse } from '../api/types';

export type CatalogState =
  | { status: 'loading'; data: null; error: null }
  | { status: 'error'; data: null; error: string }
  | { status: 'ready'; data: CatalogResponse; error: null };

const LOAD_ERROR = 'Não foi possível carregar o catálogo. Tente novamente em instantes.';

/** Loads the published catalog once per page. */
export function useCatalog(): CatalogState {
  const [state, setState] = useState<CatalogState>({ status: 'loading', data: null, error: null });

  useEffect(() => {
	const controller = new AbortController();
	api
	  .getCatalog(controller.signal)
	  .then((data) => {
		setState({
		  status: 'ready',
		  data: { perfumes: Array.isArray(data?.perfumes) ? data.perfumes : [], publishedAt: data?.publishedAt ?? null },
		  error: null,
		});
	  })
	  .catch((error: unknown) => {
		if (controller.signal.aborted) {
		  return;
		}

		setState({ status: 'error', data: null, error: error instanceof Error && error.message ? error.message : LOAD_ERROR });
	  });

	return () => controller.abort();
  }, []);

  return state;
}
