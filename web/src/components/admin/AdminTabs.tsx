import { Link } from 'react-router-dom';

export type AdminTab = 'Index' | 'Photos';

/** Port of CatalogAdmin/_CatalogAdminTabs.cshtml. */
export function AdminTabs({ current }: { current: AdminTab }) {
  const tab = (name: AdminTab, to: string, label: string) => (
	<Link
	  className={`catalog-admin-tab${current === name ? ' is-active' : ''}`}
	  to={to}
	  aria-current={current === name ? 'page' : undefined}
	>
	  {label}
	</Link>
  );

  return (
	<nav className="catalog-admin-tabs" aria-label="Catálogo">
	  {tab('Index', '/admin/catalogo', 'Planilha')}
	  {tab('Photos', '/admin/catalogo/fotos', 'Fotos')}
	</nav>
  );
}

/** Flash message passed between the admin pages through the router state (TempData in the original). */
export interface AdminFlash {
  message: string;
  isError: boolean;
}

export function readFlash(state: unknown): AdminFlash | null {
  if (state === null || typeof state !== 'object') {
	return null;
  }

  const flash = (state as { flash?: unknown }).flash;
  if (flash === null || typeof flash !== 'object') {
	return null;
  }

  const { message, isError } = flash as { message?: unknown; isError?: unknown };
  return typeof message === 'string' ? { message, isError: isError === true } : null;
}

export function FlashMessage({ flash }: { flash: AdminFlash | null }) {
  if (!flash) {
	return null;
  }

  return (
	<p className={`catalog-sync-state ${flash.isError ? 'is-error' : 'is-ok'}`} role="status">
	  {flash.message}
	</p>
  );
}

export function WarningsList({ summary, warnings }: { summary: string; warnings: readonly string[] }) {
  if (warnings.length === 0) {
	return null;
  }

  return (
	<details className="catalog-sync-warnings" open>
	  <summary>{summary}</summary>
	  <ul>
		{warnings.map((warning, index) => (
		  <li key={index}>{warning}</li>
		))}
	  </ul>
	</details>
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Não foi possível concluir. Tente novamente.';
}
