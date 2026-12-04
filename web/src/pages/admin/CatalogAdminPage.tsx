import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../../api/client';
import type { CatalogStatus } from '../../api/types';
import { AdminTabs, errorMessage, FlashMessage, readFlash, WarningsList, type AdminFlash } from '../../components/admin/AdminTabs';
import { savePreview } from '../../components/admin/previewStorage';
import { saveFile } from '../../components/admin/saveFile';
import { formatDateTime } from '../../domain/format';
import { sellerTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

export const SPREADSHEET_ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface StatusBlockProps {
  status: CatalogStatus;
  onUndo: () => void;
  undoing: boolean;
  onDownload: () => void;
  downloading: boolean;
}

function StatusBlock({ status, onUndo, undoing, onDownload, downloading }: StatusBlockProps) {
  return (
	<div className="catalog-sync">
	  <h2 className="catalog-sync-title">O que está no site</h2>
	  <p className="catalog-sync-text">
		{status.perfumeCount} perfumes &middot;{' '}
		{status.publishedAt ? (
		  <>
			planilha <strong>{status.publishedFileName}</strong> publicada em {formatDateTime(status.publishedAt)}
		  </>
		) : (
		  <>dados de exemplo (nenhuma planilha publicada ainda)</>
		)}
	  </p>
	  <p className="catalog-sync-text">
		{status.photoCount} foto(s) enviada(s){' '}
		{status.missingPhotoCount > 0 && (
		  <>
			&middot;{' '}
			<Link to="/admin/catalogo/fotos">
			  {status.missingPhotoCount} foto(s) citada(s) na planilha ainda não enviada(s)
			</Link>{' '}
		  </>
		)}
		&middot; armazenamento: {status.storeName}
	  </p>

	  <div className="catalog-admin-download">
		<button type="button" className="catalog-admin-secondary" disabled={downloading} onClick={onDownload}>
		  {downloading ? 'Gerando a planilha...' : 'Baixar planilha atual (.xlsx)'}
		</button>
	  </div>

	  {status.hasPrevious && (
		<form
		  method="post"
		  className="catalog-admin-undo"
		  onSubmit={(event) => {
			event.preventDefault();
			if (window.confirm('Voltar o site para a versão anterior do catálogo?')) {
			  onUndo();
			}
		  }}
		>
		  <button type="submit" className="catalog-admin-secondary" disabled={undoing}>
			Desfazer última publicação
			{status.previousPublishedAt ? ` (volta para a versão de ${formatDateTime(status.previousPublishedAt)})` : ''}
		  </button>
		</form>
	  )}
	</div>
  );
}

/** Port of CatalogAdmin/Index.cshtml: what is on the site, undo, and the spreadsheet upload that leads to the preview. */
export function CatalogAdminPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [flash, setFlash] = useState<AdminFlash | null>(() => readFlash(location.state));
  const [status, setStatus] = useState<CatalogStatus | null>(null);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadWarnings, setUploadWarnings] = useState<string[]>([]);
  const [undoing, setUndoing] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useDocumentTitle(sellerTitle('Catálogo'), true);
  useBodyClasses('theme-home');

  const loadStatus = useCallback((signal?: AbortSignal) => {
	api
	  .getStatus(signal)
	  .then((next) => {
		setStatus(next);
		setStoreError(null);
	  })
	  .catch((error: unknown) => {
		if (!signal?.aborted) {
		  setStoreError(errorMessage(error));
		}
	  });
  }, []);

  useEffect(() => {
	const controller = new AbortController();
	loadStatus(controller.signal);
	return () => controller.abort();
  }, [loadStatus]);

  // Like TempData, the message is shown once: a reload must not show it again.
  const hasStateFlash = readFlash(location.state) !== null;
  useEffect(() => {
	if (hasStateFlash) {
	  navigate(location.pathname, { replace: true, state: null });
	}
  }, [hasStateFlash, location.pathname, navigate]);

  const onUndo = async () => {
	setUndoing(true);
	try {
	  const result = await api.undoCatalog();
	  setFlash({ message: result.message, isError: false });
	} catch (error: unknown) {
	  setFlash({ message: errorMessage(error), isError: true });
	} finally {
	  setUndoing(false);
	  loadStatus();
	}
  };

  const onDownload = async () => {
    setDownloading(true);
    try {
      const file = await api.downloadSpreadsheet();
      saveFile(file.blob, file.fileName);
    } catch (error: unknown) {
      setFlash({ message: errorMessage(error), isError: true });
    } finally {
      setDownloading(false);
    }
  };

  const onPreview = async (event: FormEvent<HTMLFormElement>) => {
	event.preventDefault();
	if (!file || uploading) {
	  return;
	}

	setUploading(true);
	setUploadError(null);
	setUploadWarnings([]);
	try {
	  const preview = await api.previewCatalog(file);
	  savePreview(preview);
	  navigate('/admin/catalogo/previa', { state: { preview } });
	} catch (error: unknown) {
	  setUploadError(errorMessage(error));
	  setUploadWarnings(error instanceof ApiError ? error.warnings : []);
	  setUploading(false);
	}
  };

  return (
	<section className="catalog-admin">
	  <AdminTabs current="Index" />

	  <FlashMessage flash={flash} />
	  {storeError && <p className="catalog-sync-state is-error">{storeError}</p>}

	  {status ? (
		<StatusBlock
		  status={status}
		  onUndo={onUndo}
		  undoing={undoing}
		  onDownload={onDownload}
		  downloading={downloading}
		/>
	  ) : (
		!storeError && (
		  <div className="catalog-sync">
			<h2 className="catalog-sync-title">O que está no site</h2>
			<p className="catalog-sync-text">Carregando...</p>
		  </div>
		)
	  )}

	  <div className="catalog-sync">
		<h2 className="catalog-sync-title">Atualizar com a planilha</h2>
		<ol className="catalog-admin-steps">
		  <li>
			Baixe a planilha atual (botão <strong>Baixar planilha atual</strong> acima), edite no Excel e salve (.xlsx).
		  </li>
		  <li>
			Escolha o arquivo abaixo e clique em <strong>Ver prévia</strong>. Nada muda no site ainda.
		  </li>
		  <li>
			Confira as mudanças e clique em <strong>Publicar</strong>.
		  </li>
		</ol>

		{uploadError && <p className="catalog-sync-state is-error">{uploadError}</p>}
		<WarningsList summary={`${uploadWarnings.length} aviso(s) na planilha`} warnings={uploadWarnings} />

		<form method="post" encType="multipart/form-data" className="catalog-admin-upload" onSubmit={onPreview}>
		  <input
			type="file"
			name="spreadsheet"
			accept={SPREADSHEET_ACCEPT}
			required
			className="catalog-admin-file"
			disabled={uploading}
			onChange={(event) => setFile(event.target.files?.[0] ?? null)}
		  />
		  <button type="submit" className="catalog-sync-button" disabled={uploading}>
			{uploading ? 'Lendo a planilha...' : 'Ver prévia'}
		  </button>
		</form>
	  </div>
	</section>
  );
}
