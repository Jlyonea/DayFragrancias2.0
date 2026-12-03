import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api } from '../../api/client';
import type { CatalogPhotoItem, CatalogPhotos, PhotoSlot } from '../../api/types';
import { AdminTabs, errorMessage, FlashMessage, type AdminFlash } from '../../components/admin/AdminTabs';
import { ProductCombobox } from '../../components/admin/ProductCombobox';
import { PHOTO_ACCEPT, shrinkImage } from '../../components/admin/shrinkImage';
import { formatDateTime } from '../../domain/format';
import { buildPhotoLinks, draftsFromPhotos, type PhotoLinkDraft } from '../../domain/photoLinks';
import { sellerTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

const RELOAD_DELAY_MS = 1200;

interface ProgressLine {
  key: number;
  text: string;
  state?: 'ok' | 'error';
}

function uploadErrorText(error: unknown): string {
  if (error instanceof ApiError) {
	if (error.status === 413) {
	  return 'arquivo grande demais (máximo 5 MB).';
	}

	if (error.status === 0) {
	  return 'sem conexão com o site. Tente de novo.';
	}
  }

  return errorMessage(error);
}

/** "Enviar fotos": one request per file, in sequence, each reduced in the browser first. */
function PhotoUpload({ onUploaded }: { onUploaded: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<ProgressLine[]>([]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
	event.preventDefault();
	if (files.length === 0 || busy) {
	  return;
	}

	setBusy(true);
	const next: ProgressLine[] = [];
	const publish = () => setLines([...next]);
	const update = (index: number, line: Omit<ProgressLine, 'key'>) => {
	  next[index] = { key: index, ...line };
	  publish();
	};

	let failures = 0;
	for (const [index, file] of files.entries()) {
	  update(index, { text: `${file.name}: preparando...` });
	  try {
		const content = await shrinkImage(file);
		update(index, { text: `${file.name}: enviando...` });
		const result = await api.uploadPhoto(content, file.name);
		update(index, { text: `${file.name}: ${result.message}`, state: 'ok' });
	  } catch (error: unknown) {
		failures++;
		update(index, { text: `${file.name}: ${uploadErrorText(error)}`, state: 'error' });
	  }
	}

	setBusy(false);
	setFiles([]);
	if (inputRef.current) {
	  inputRef.current.value = '';
	}

	if (failures === 0) {
	  next.push({ key: next.length, text: 'Concluído. Atualizando a página...' });
	  publish();
	  window.setTimeout(() => {
		setLines([]);
		onUploaded();
	  }, RELOAD_DELAY_MS);
	} else {
	  next.push({
		key: next.length,
		text: `${failures} foto(s) não enviada(s). Recarregue a página para ver as que foram enviadas.`,
	  });
	  publish();
	}
  };

  return (
	<>
	  <form method="post" encType="multipart/form-data" className="catalog-admin-upload" onSubmit={onSubmit}>
		<input
		  ref={inputRef}
		  type="file"
		  name="photo"
		  accept={PHOTO_ACCEPT}
		  multiple
		  required
		  className="catalog-admin-file"
		  disabled={busy}
		  onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
		/>
		<button type="submit" className="catalog-sync-button" disabled={busy}>
		  Enviar fotos
		</button>
	  </form>
	  <ul className="catalog-admin-progress" aria-live="polite">
		{lines.map((line) => (
		  <li key={line.key} className={line.state ? `is-${line.state}` : undefined}>
			{line.text}
		  </li>
		))}
	  </ul>
	</>
  );
}

interface PhotoItemProps {
  photo: CatalogPhotoItem;
  draft: PhotoLinkDraft;
  products: readonly string[];
  onChange: (draft: PhotoLinkDraft) => void;
  onDelete: () => void;
  deleting: boolean;
}

function PhotoItem({ photo, draft, products, onChange, onDelete, deleting }: PhotoItemProps) {
  return (
	<li className="catalog-admin-photo">
	  <img src={photo.url} alt={photo.name} loading="lazy" />
	  <span className="catalog-admin-photo-name">{photo.name}</span>
	  <span className="catalog-admin-photo-meta">
		{Math.round(photo.size / 1024)} KB &middot; {formatDateTime(photo.updatedAt)}
	  </span>
	  <label className="catalog-admin-link">
		<span>Produto</span>
		<ProductCombobox value={draft.product} products={products} onChange={(product) => onChange({ ...draft, product })} />
	  </label>
	  <label className="catalog-admin-link">
		<span>Foto do</span>
		<select value={draft.slot} onChange={(event) => onChange({ ...draft, slot: event.target.value as PhotoSlot })}>
		  <option value="Bottle">Frasco</option>
		  <option value="Box">Caixa</option>
		</select>
	  </label>
	  <span className="catalog-admin-photo-meta">
		{photo.usedBy.length > 0 ? `No site em: ${photo.usedBy.join(', ')}` : 'Não aparece no site'}
	  </span>
	  <form
		method="post"
		onSubmit={(event) => {
		  event.preventDefault();
		  if (window.confirm(`Excluir a foto ${photo.name}?`)) {
			onDelete();
		  }
		}}
	  >
		<button type="submit" className="catalog-admin-delete" disabled={deleting}>
		  Excluir
		</button>
	  </form>
	</li>
  );
}

function PhotoList({
  data,
  onSaved,
  onDeleted,
}: {
  data: CatalogPhotos;
  onSaved: (flash: AdminFlash) => void;
  onDeleted: (flash: AdminFlash) => void;
}) {
  const [drafts, setDrafts] = useState(() => draftsFromPhotos(data.photos));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  // Product links are only stored on "Salvar associações": warn before leaving the page without saving.
  useEffect(() => {
	if (!dirty) {
	  return;
	}

	const onBeforeUnload = (event: BeforeUnloadEvent) => {
	  event.preventDefault();
	  event.returnValue = '';
	};
	window.addEventListener('beforeunload', onBeforeUnload);
	return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const onSave = async (event: FormEvent<HTMLFormElement>) => {
	event.preventDefault();
	if (saving) {
	  return;
	}

	setSaving(true);
	try {
	  const result = await api.savePhotoLinks(buildPhotoLinks(data.photos, drafts, data.products));
	  setDirty(false);
	  onSaved({ message: [result.message, ...result.warnings].filter(Boolean).join(' '), isError: result.warnings.length > 0 });
	} catch (error: unknown) {
	  onSaved({ message: errorMessage(error), isError: true });
	  setSaving(false);
	}
  };

  const onDelete = async (name: string) => {
	setDeleting(name);
	try {
	  const result = await api.deletePhoto(name);
	  onDeleted({ message: result.message, isError: false });
	} catch (error: unknown) {
	  onDeleted({ message: errorMessage(error), isError: true });
	  setDeleting(null);
	}
  };

  if (data.photos.length === 0) {
	return <p className="catalog-sync-text">Nenhuma foto enviada ainda.</p>;
  }

  return (
	<>
	  <p className="catalog-sync-text">
		Em <strong>Produto</strong>, escreva parte do nome e escolha na lista. A foto associada aparece no site no lugar da
		indicada na planilha. Deixe em branco para desfazer a associação. Depois clique em <strong>Salvar associações</strong>.
	  </p>
	  <ul className="catalog-admin-photos">
		{data.photos.map((photo) => (
		  <PhotoItem
			key={photo.name}
			photo={photo}
			draft={drafts[photo.name] ?? { product: photo.linkedProduct ?? '', slot: photo.linkedSlot }}
			products={data.products}
			deleting={deleting === photo.name}
			onChange={(draft) => {
			  setDrafts((current) => ({ ...current, [photo.name]: draft }));
			  setDirty(true);
			}}
			onDelete={() => void onDelete(photo.name)}
		  />
		))}
	  </ul>
	  <form method="post" id="photo-links-form" className="catalog-admin-links-save" onSubmit={onSave}>
		<button type="submit" className="catalog-sync-button" disabled={saving}>
		  {saving ? 'Salvando...' : 'Salvar associações'}
		</button>
	  </form>
	</>
  );
}

/** Port of CatalogAdmin/Photos.cshtml + the photo part of catalog-admin.js. */
export function CatalogPhotosPage() {
  const [data, setData] = useState<CatalogPhotos | null>(null);
  const [version, setVersion] = useState(0);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [flash, setFlash] = useState<AdminFlash | null>(null);

  useDocumentTitle(sellerTitle('Fotos do catálogo'), true);
  useBodyClasses('theme-home');

  const load = useCallback((signal?: AbortSignal) => {
	api
	  .getPhotos(signal)
	  .then((next) => {
		setData(next);
		setVersion((value) => value + 1);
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
	load(controller.signal);
	return () => controller.abort();
  }, [load]);

  const afterChange = (next: AdminFlash) => {
	setFlash(next);
	load();
	window.scrollTo({ top: 0 });
  };

  return (
	<section className="catalog-admin">
	  <AdminTabs current="Photos" />

	  <FlashMessage flash={flash} />
	  {storeError && <p className="catalog-sync-state is-error">{storeError}</p>}

	  <div className="catalog-sync">
		<h2 className="catalog-sync-title">Enviar fotos</h2>
		<p className="catalog-sync-text">
		  Depois de enviar, escolha o produto de cada foto em <strong>Fotos enviadas</strong>, logo abaixo. Outra opção é
		  escrever o nome do arquivo (ex.: <strong>sauvage-frasco.jpg</strong>) na coluna <strong>Imagem frasco</strong> ou{' '}
		  <strong>Imagem caixa</strong> da planilha; maiúsculas, acentos e espaços não importam. Enviar uma foto com o mesmo
		  nome substitui a anterior, sem precisar publicar a planilha de novo.
		</p>
		<PhotoUpload onUploaded={() => load()} />
	  </div>

	  {data && data.missing.length > 0 && (
		<div className="catalog-sync">
		  <h2 className="catalog-sync-title">Citadas na planilha e ainda não enviadas ({data.missing.length})</h2>
		  <ul className="catalog-admin-missing">
			{data.missing.map((missing) => (
			  <li key={missing.fileName}>
				<strong>{missing.fileName}</strong> &middot; {missing.usedBy.join(', ')}
			  </li>
			))}
		  </ul>
		</div>
	  )}

	  <div className="catalog-sync">
		{data ? (
		  <>
			<h2 className="catalog-sync-title">Fotos enviadas ({data.photos.length})</h2>
			<PhotoList key={version} data={data} onSaved={afterChange} onDeleted={afterChange} />
		  </>
		) : (
		  <>
			<h2 className="catalog-sync-title">Fotos enviadas</h2>
			{!storeError && <p className="catalog-sync-text">Carregando...</p>}
		  </>
		)}
	  </div>
	</section>
  );
}
