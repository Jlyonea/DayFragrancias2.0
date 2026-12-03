import { useMemo } from 'react';
import type { CatalogGender, Perfume } from '../../api/types';
import { CatalogToolbar } from '../../components/catalog/CatalogToolbar';
import { GenderSwitch } from '../../components/catalog/GenderSwitch';
import { PerfumeCardFrame, PerfumeCardPrice } from '../../components/catalog/PerfumeCardFrame';
import { useCatalogFilters } from '../../components/catalog/useCatalogFilters';
import { toneClass, useCatalogGrid } from '../../components/catalog/useCatalogGrid';
import { AddToCartButton } from '../../components/perfume/AddToCartButton';
import { PerfumeModal, useOpenFromHash, usePerfumeModal } from '../../components/perfume/PerfumeModal';
import { StorePerfumeDetail } from '../../components/perfume/StorePerfumeDetail';
import { getByGender, getStorePageInfo } from '../../domain/catalog';
import { isFiltered, resultsLabel } from '../../domain/filters';
import { getDefaultSize, isAvailable, isSizeAvailable } from '../../domain/perfume';
import { getSimilar, STORE_SIMILAR_COUNT } from '../../domain/similar';
import { useCatalog } from '../../hooks/useCatalog';
import { storeTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

function CardSizes({ perfume }: { perfume: Perfume }) {
  if (perfume.sizes.length > 1) {
	return <span className="perfume-card-sizes">{perfume.sizes.length} opções de tamanho</span>;
  }

  const size = getDefaultSize(perfume);
  return size ? <span className="perfume-card-sizes">{size.label}</span> : null;
}

function CardActions({ perfume, onChooseSize }: { perfume: Perfume; onChooseSize: (trigger: HTMLElement) => void }) {
  const available = perfume.sizes.filter(isSizeAvailable);

  return (
	<div className="perfume-card-actions">
	  {available.length === 1 && perfume.sizes.length === 1 ? (
		<AddToCartButton perfume={perfume} size={available[0]} className="perfume-add-button">
		  Adicionar ao carrinho
		</AddToCartButton>
	  ) : isAvailable(perfume) ? (
		<button
		  type="button"
		  className="perfume-add-button"
		  data-perfume-id={perfume.id}
		  aria-haspopup="dialog"
		  onClick={(event) => onChooseSize(event.currentTarget)}
		>
		  Escolher tamanho
		</button>
	  ) : (
		<button type="button" className="perfume-add-button" disabled>
		  Esgotado
		</button>
	  )}
	</div>
  );
}

function StoreCatalog({ gender, all }: { gender: CatalogGender; all: readonly Perfume[] }) {
  const perfumes = useMemo(() => getByGender(all, gender), [all, gender]);
  const filters = useCatalogFilters();
  const grid = useCatalogGrid(perfumes, filters.state);
  const modal = usePerfumeModal();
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

	  <div className="row row-cols-2 row-cols-lg-4 g-3 g-sm-4 catalog-grid">
		{grid.ordered.map(({ perfume, order }) => (
		  <div key={perfume.id} className={`col ${toneClass(order)}`} hidden={!grid.visibleIds.has(perfume.id)}>
			<PerfumeCardFrame
			  perfume={perfume}
			  onOpen={modal.open}
			  body={
				<>
				  <CardSizes perfume={perfume} />
				  <PerfumeCardPrice perfume={perfume} />
				</>
			  }
			>
			  <CardActions perfume={perfume} onChooseSize={(trigger) => modal.open(perfume.id, trigger)} />
			</PerfumeCardFrame>
		  </div>
		))}
	  </div>

	  <div className="catalog-empty" hidden={grid.visibleCount > 0}>
		<p>Nenhum perfume encontrado com esses filtros.</p>
		<button type="button" className="catalog-reset" onClick={filters.reset}>
		  Limpar filtros
		</button>
	  </div>

	  <PerfumeModal controller={modal}>
		{current && (
		  <StorePerfumeDetail
			key={current.id}
			perfume={current}
			similar={getSimilar(current, all, STORE_SIMILAR_COUNT)}
			onSelectSimilar={modal.show}
		  />
		)}
	  </PerfumeModal>

	  <GenderSwitch current={gender} hrefFor={(target) => `/store/Catalog/${target}`} />
	</>
  );
}

/** Port of Catalog/Index.cshtml + catalog.js (store collections). */
export function CatalogPage({ gender }: { gender: CatalogGender }) {
  const info = getStorePageInfo(gender);
  const catalog = useCatalog();

  useDocumentTitle(storeTitle(info.title));
  useBodyClasses(info.theme);

  return (
	<>
	  <section className="catalog-hero">
		<h1 className="catalog-title">{info.title}</h1>
		<p className="catalog-subtitle">{info.subtitle}</p>
	  </section>

	  {catalog.status === 'loading' && <p className="page-state">Carregando o catálogo...</p>}
	  {catalog.status === 'error' && <p className="page-state is-error">{catalog.error}</p>}
	  {catalog.status === 'ready' && <StoreCatalog gender={gender} all={catalog.data.perfumes} />}
	</>
  );
}
