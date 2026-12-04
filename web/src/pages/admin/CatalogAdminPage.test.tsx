import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogStatus, UndoPreview } from '../../api/types';
import { CatalogAdminPage } from './CatalogAdminPage';

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  getUndoPreview: vi.fn(),
  undoCatalog: vi.fn(),
}));

vi.mock('../../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/client')>();
  return { ...actual, api: { ...actual.api, ...mocks } };
});

const STATUS: CatalogStatus = {
  perfumeCount: 9,
  publishedAt: '2026-12-03T20:00:00.000Z',
  publishedFileName: 'catalogo-novo.xlsx',
  hasPrevious: true,
  previousPublishedAt: '2026-12-02T20:00:00.000Z',
  storeName: 'perfumes',
  photoCount: 3,
  missingPhotoCount: 0,
};

const UNDO_PREVIEW: UndoPreview = {
  currentVersionId: 12,
  currentPublishedAt: '2026-12-03T20:00:00.000Z',
  currentFileName: 'catalogo-novo.xlsx',
  previousPublishedAt: '2026-12-02T20:00:00.000Z',
  previousFileName: 'catalogo-antigo.xlsx',
  perfumeCount: 8,
  unchangedCount: 6,
  changes: [
	{ kind: 'Changed', id: 1, name: 'Yara', details: ['Frasco 100 ml: preço R$ 300,00 → R$ 289,90'] },
	{ kind: 'Removed', id: 9, name: 'Vanilla Voyage', details: ['Sai do site (não existia na versão anterior).'] },
  ],
};

function renderPage() {
  return render(
	<MemoryRouter initialEntries={['/admin/catalogo']}>
	  <CatalogAdminPage />
	</MemoryRouter>,
  );
}

describe('CatalogAdminPage undo', () => {
  beforeEach(() => {
	vi.clearAllMocks();
	mocks.getStatus.mockResolvedValue(STATUS);
	mocks.getUndoPreview.mockResolvedValue(UNDO_PREVIEW);
	mocks.undoCatalog.mockResolvedValue({ message: 'Versão anterior restaurada (8 perfumes).' });
  });

  it('shows the changes before undoing and undoes only after confirming', async () => {
	const user = userEvent.setup();
	renderPage();

	await user.click(await screen.findByRole('button', { name: /Desfazer última publicação/ }));

	expect(await screen.findByText('catalogo-antigo.xlsx')).toBeTruthy();
	expect(screen.getByText(/8 perfumes ficarão no site/)).toBeTruthy();
	expect(screen.getByRole('heading', { name: 'Voltam a ser como antes (1)' })).toBeTruthy();
	expect(screen.getByText('Frasco 100 ml: preço R$ 300,00 → R$ 289,90')).toBeTruthy();
	expect(screen.getByRole('heading', { name: 'Saem do site (1)' })).toBeTruthy();
	expect(screen.getByText('#9 Vanilla Voyage')).toBeTruthy();
	expect(mocks.undoCatalog).not.toHaveBeenCalled();
	expect(screen.queryByRole('button', { name: 'Ver prévia' })).toBeNull();

	await user.click(screen.getByRole('button', { name: 'Confirmar e desfazer' }));

	expect(mocks.undoCatalog).toHaveBeenCalledWith(12);
	expect(await screen.findByText('Versão anterior restaurada (8 perfumes).')).toBeTruthy();
	expect(screen.queryByRole('button', { name: 'Confirmar e desfazer' })).toBeNull();
	expect(mocks.getStatus).toHaveBeenCalledTimes(2);
  });

  it('cancels without undoing', async () => {
	const user = userEvent.setup();
	renderPage();

	await user.click(await screen.findByRole('button', { name: /Desfazer última publicação/ }));
	await user.click(await screen.findByRole('button', { name: 'Cancelar' }));

	expect(mocks.undoCatalog).not.toHaveBeenCalled();
	expect(screen.queryByText('catalogo-antigo.xlsx')).toBeNull();
	expect(screen.getByRole('button', { name: /Desfazer última publicação/ })).toBeTruthy();
	expect(screen.getByRole('button', { name: 'Ver prévia' })).toBeTruthy();
  });

  it('shows the error when the changes cannot be loaded', async () => {
	mocks.getUndoPreview.mockRejectedValue(new Error('Não há versão anterior para restaurar.'));
	const user = userEvent.setup();
	renderPage();

	await user.click(await screen.findByRole('button', { name: /Desfazer última publicação/ }));

	expect(await screen.findByText('Não há versão anterior para restaurar.')).toBeTruthy();
	expect(screen.queryByRole('button', { name: 'Confirmar e desfazer' })).toBeNull();
  });
});
