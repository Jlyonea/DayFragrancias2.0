import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { CatalogChange, CatalogChangeKind, CatalogPreview } from '../../api/types';
import { AdminTabs, errorMessage, WarningsList, type AdminFlash } from '../../components/admin/AdminTabs';
import { clearPreview, isCatalogPreview, loadPreview } from '../../components/admin/previewStorage';
import { sellerTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

const CHANGE_GROUPS: ReadonlyArray<{ kind: CatalogChangeKind; title: string; css: string }> = [
  { kind: 'Added', title: 'Novos no site', css: 'is-added' },
  { kind: 'Changed', title: 'Alterados', css: 'is-changed' },
  { kind: 'Removed', title: 'Saem do site', css: 'is-removed' },
];

function readPreview(state: unknown): CatalogPreview | null {
  const fromState = state !== null && typeof state === 'object' ? (state as { preview?: unknown }).preview : undefined;
  return isCatalogPreview(fromState) ? fromState : loadPreview();
}

function countOf(changes: readonly CatalogChange[], kind: CatalogChangeKind): number {
  return changes.filter((change) => change.kind === kind).length;
}

function PreviewContent({ preview }: { preview: CatalogPreview }) {
  const navigate = useNavigate();
  const [publishing, setPublishing] = useState(false);
  const { changes } = preview;

  const onPublish = async () => {
	setPublishing(true);
	let flash: AdminFlash;
	try {
	  const result = await api.publishCatalog(preview.draftId);
	  flash = { message: result.message, isError: false };
	} catch (error: unknown) {
	  flash = { message: errorMessage(error), isError: true };
	}

	clearPreview();
	navigate('/admin/catalogo', { replace: true, state: { flash } });
  };

  return (
	<>
	  <div className="catalog-sync">
		<h2 className="catalog-sync-title">Prévia: {preview.fileName}</h2>
		<p className="catalog-sync-text">
		  {preview.perfumeCount} perfumes serão publicados &middot; {countOf(changes, 'Added')} novo(s) &middot;{' '}
		  {countOf(changes, 'Changed')} alterado(s) &middot; {countOf(changes, 'Removed')} sai(em) do site &middot;{' '}
		  {preview.unchangedCount} sem mudança
		</p>
		{preview.isFirstPublication && (
		  <p className="catalog-sync-text">É a primeira publicação: a comparação é feita com os dados de exemplo.</p>
		)}

		<WarningsList
		  summary={`${preview.warnings.length} aviso(s) na planilha (linhas com problema não entram no site)`}
		  warnings={preview.warnings}
		/>

		<div className="catalog-admin-actions">
		  <form
			method="post"
			onSubmit={(event) => {
			  event.preventDefault();
			  if (!publishing) {
				void onPublish();
			  }
			}}
		  >
			<button type="submit" className="catalog-sync-button" disabled={publishing}>
			  {publishing ? 'Publicando...' : 'Publicar no site'}
			</button>
		  </form>
		  <Link className="catalog-admin-secondary" to="/admin/catalogo" onClick={clearPreview}>
			Cancelar
		  </Link>
		</div>
	  </div>

	  {changes.length === 0 && (
		<div className="catalog-sync">
		  <p className="catalog-sync-text">Nenhuma mudança em relação ao que está no site.</p>
		</div>
	  )}

	  {CHANGE_GROUPS.map(({ kind, title, css }) => {
		const group = changes.filter((change) => change.kind === kind);
		if (group.length === 0) {
		  return null;
		}

		return (
		  <div className="catalog-sync" key={kind}>
			<h3 className="catalog-sync-title">
			  {title} ({group.length})
			</h3>
			<ul className="catalog-admin-changes">
			  {group.map((change) => (
				<li className={`catalog-admin-change ${css}`} key={`${change.kind}-${change.id}`}>
				  <span className="catalog-admin-change-name">
					#{change.id} {change.name}
				  </span>
				  <ul>
					{change.details.map((detail, index) => (
					  <li key={index}>{detail}</li>
					))}
				  </ul>
				</li>
			  ))}
			</ul>
		  </div>
		);
	  })}
	</>
  );
}

/** Port of CatalogAdmin/Preview.cshtml. The preview comes from the router state (or sessionStorage after a reload). */
export function CatalogPreviewPage() {
  const location = useLocation();
  const [preview] = useState(() => readPreview(location.state));

  useDocumentTitle(sellerTitle('Prévia do catálogo'), true);
  useBodyClasses('theme-home');

  if (!preview) {
	return <Navigate to="/admin/catalogo" replace />;
  }

  return (
	<section className="catalog-admin">
	  <AdminTabs current="Index" />
	  <PreviewContent preview={preview} />
	</section>
  );
}
