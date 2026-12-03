import { useMemo, useRef } from 'react';
import type { CatalogGender, Perfume } from '../../api/types';
import { CatalogToolbar } from '../../components/catalog/CatalogToolbar';
import { GenderSwitch } from '../../components/catalog/GenderSwitch';
import { PerfumeCardFrame, PerfumeCardPrice } from '../../components/catalog/PerfumeCardFrame';
import { useCatalogFilters } from '../../components/catalog/useCatalogFilters';
import { toneClass, useCatalogGrid } from '../../components/catalog/useCatalogGrid';
import { PerfumeModal, useOpenFromHash, usePerfumeModal } from '../../components/perfume/PerfumeModal';
import { SellerPerfumeDetail } from '../../components/perfume/SellerPerfumeDetail';
import { SelectCheck, SellerQueue } from '../../components/seller/SellerQueue';
import { useSellerQueue } from '../../components/seller/useSellerQueue';
import { getByGender, getSellerPageInfo } from '../../domain/catalog';
import { isFiltered, resultsLabel } from '../../domain/filters';
import { formatUnits } from '../../domain/format';
import { getTotalStock, isAvailable, isLowStock } from '../../domain/perfume';
import { getSimilar, SELLER_SIMILAR_COUNT } from '../../domain/similar';
import type { CatalogTheme } from '../../domain/catalog';
import { useCatalog } from '../../hooks/useCatalog';
import { sellerTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

function SellerCardStock({ perfume }: { perfume: Perfume }) {
  const available = isAvailable(perfume);
  const state = !available ? 'sold-out' : isLowStock(perfume) ? 'low' : 'in-stock';

  return (
	<span className={`seller-card-stock is-${state}`}>
	  {available ? `${formatUnits(getTotalStock(perfume))} em estoque` : 'Sem estoque'}
	  {perfume.sizes.length > 1 && (
		<>
		  {' '}
		  <small>· {perfume.sizes.length} tamanhos</small>
		</>
	  )}
	</span>
  );
}

function SellerCatalog({ gender, all, theme }: { gender: CatalogGender; all: readonly Perfume[]; theme: CatalogTheme }) {
  const perfumes = useMemo(() => getByGender(all, gender), [all, gender]);
  const filters = useCatalogFilters();
  const grid = useCatalogGrid(perfumes, filters.state);
  const modal = usePerfumeModal();
  const gridRef = useRef<HTMLDivElement>(null);
  const queue = useSellerQueue({ perfumes: all, modal, gridRef, pageTheme: theme });
  const filtered = isFiltered(filters.state);
  const current = modal.perfumeId !== null ? all.find((perfume) => perfume.id === modal.perfumeId) : undefined;

  useOpenFromHash(modal, true);

  return (
	<>
	  <CatalogToolbar options={grid.options} controller={filters} />

	  <div className="catalog-status">
		<p className="catalog-results" aria-live="polite">
		  {resultsLabel(grid.visibleCount)}
		</p>
		<button type="button" className="catalog-reset" hidden={!filtered} onClick={filters.reset}>
		  Limpar filtros
		</button>
	  </div>

	  <div className="row row-cols-2 row-cols-lg-4 g-3 g-sm-4 catalog-grid seller-grid" ref={gridRef}>
		{grid.ordered.map(({ perfume, order }) => {
		  const id = String(perfume.id);
		  const isSelected = queue.selected.has(id);
		  const queueIndex = queue.queue.indexOf(id);

		  return (
			<div key={perfume.id} className={`col ${toneClass(order)}`} hidden={!grid.visibleIds.has(perfume.id)}>
			  <PerfumeCardFrame
				perfume={perfume}
				className={isSelected ? 'seller-card is-queue-selected' : 'seller-card'}
				openerPressed={queue.selecting ? isSelected : undefined}
				onOpen={modal.open}
				noImageDrag
				imageExtra={
				  queueIndex >= 0 ? (
					<span className="seller-queue-mark" aria-hidden="true">
					  Fila {queueIndex + 1}
					</span>
				  ) : null
				}
				body={
				  <>
					<PerfumeCardPrice perfume={perfume} />
					<SellerCardStock perfume={perfume} />
				  </>
				}
			  >
				<SelectCheck />
			  </PerfumeCardFrame>
			</div>
		  );
		})}
	  </div>

	  <div className="catalog-empty" hidden={grid.visibleCount > 0}>
		<p>Nenhum perfume encontrado com esses filtros.</p>
		<button type="button" className="catalog-reset" onClick={filters.reset}>
		  Limpar filtros
		</button>
	  </div>

	  <PerfumeModal controller={modal}>
		{current && (
		  <SellerPerfumeDetail
			key={current.id}
			perfume={current}
			similar={getSimilar(current, all, SELLER_SIMILAR_COUNT)}
			onSelectSimilar={modal.show}
		  />
		)}
	  </PerfumeModal>

	  <GenderSwitch current={gender} hrefFor={(target) => `/admin/${target.toLowerCase()}`} />
	  <SellerQueue controller={queue} />
	</>
  );
}

/** Port of Seller/Catalog.cshtml + catalog.js + seller-queue.js. */
export function SellerCatalogPage({ gender }: { gender: CatalogGender }) {
  const info = getSellerPageInfo(gender);
  const catalog = useCatalog();

  useDocumentTitle(sellerTitle(info.title), true);
  useBodyClasses(info.theme);

  return (
	<>
	  <h1 className="visually-hidden">{info.title}</h1>
	  <div data-gender-switch-anchor="" aria-hidden="true"></div>

	  {catalog.status === 'loading' && <p className="page-state">Carregando o catálogo...</p>}
	  {catalog.status === 'error' && <p className="page-state is-error">{catalog.error}</p>}
	  {catalog.status === 'ready' && <SellerCatalog gender={gender} all={catalog.data.perfumes} theme={info.theme} />}
	</>
  );
}
