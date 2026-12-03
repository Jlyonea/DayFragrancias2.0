import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../../api/client';
import type { CatalogStatus } from '../../api/types';
import { formatDateTime } from '../../domain/format';
import { sellerTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

type StatusState =
  | { kind: 'loading' }
  | { kind: 'ready'; status: CatalogStatus }
  | { kind: 'error'; message: string };

function CatalogSyncText({ status }: { status: CatalogStatus }) {
  return (
	<p className="catalog-sync-text">
	  {status.perfumeCount} perfumes no site &middot;{' '}
	  {status.publishedAt
		? `planilha publicada em ${formatDateTime(status.publishedAt)}`
		: 'dados de exemplo (nenhuma planilha publicada ainda)'}
	</p>
  );
}

/** Port of Seller/Index.cshtml. */
export function SellerHomePage() {
  const [state, setState] = useState<StatusState>({ kind: 'loading' });

  useDocumentTitle(sellerTitle('Início'), true);
  useBodyClasses('theme-home theme-landing');

  useEffect(() => {
	const controller = new AbortController();
	api
	  .getStatus(controller.signal)
	  .then((status) => setState({ kind: 'ready', status }))
	  .catch((error: unknown) => {
		if (!controller.signal.aborted) {
		  setState({ kind: 'error', message: error instanceof ApiError ? error.message : 'Não foi possível carregar o catálogo.' });
		}
	  });

	return () => controller.abort();
  }, []);

  return (
	<section className="landing seller-landing">
	  <div className="landing-intro">
		<h1 className="landing-title">Catálogo do vendedor</h1>
		<p className="landing-subtitle">Escolha a coleção para consultar preços, estoque e notas durante o atendimento.</p>
	  </div>

	  <div className="landing-choices">
		<Link className="landing-choice landing-choice-male" to="/admin/male">
		  <span className="landing-choice-label">Masculino</span>
		  <span className="landing-choice-text">Amadeirados, especiados e marcantes</span>
		  <span className="landing-choice-cta">Consultar &rarr;</span>
		</Link>
		<Link className="landing-choice landing-choice-female" to="/admin/female">
		  <span className="landing-choice-label">Feminino</span>
		  <span className="landing-choice-text">Florais, frutados e doces</span>
		  <span className="landing-choice-cta">Consultar &rarr;</span>
		</Link>
	  </div>

	  <section className="catalog-sync" aria-labelledby="catalogSyncTitle">
		<div className="catalog-sync-header">
		  <div>
			<h2 className="catalog-sync-title" id="catalogSyncTitle">
			  Catálogo
			</h2>
			{state.kind === 'ready' && <CatalogSyncText status={state.status} />}
			{state.kind === 'loading' && <p className="catalog-sync-text">Carregando...</p>}
		  </div>
		  <Link className="catalog-sync-button" to="/admin/catalogo">
			Gerenciar catálogo
		  </Link>
		</div>

		{state.kind === 'error' && <p className="catalog-sync-state is-error">{state.message}</p>}
	  </section>
	</section>
  );
}
