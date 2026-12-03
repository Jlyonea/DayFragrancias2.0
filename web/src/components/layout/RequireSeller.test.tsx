import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppRoutes } from '../../App';
import { TOKEN_STORAGE_KEY } from '../../auth/token';
import { jwtExpiringIn } from '../../test/fixtures';
import { RequireSeller } from './RequireSeller';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

function renderApp(path: string) {
  return render(
	<MemoryRouter initialEntries={[path]}>
	  <AppRoutes />
	  <LocationProbe />
	</MemoryRouter>,
  );
}

function expectSellerLayoutHidden() {
  expect(screen.queryByRole('link', { name: 'MASCULINO' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'CATÁLOGO' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Sair' })).toBeNull();
  expect(document.querySelector('a[href="/admin"]')).toBeNull();
  expect(document.querySelector('a[href="/admin/male"]')).toBeNull();
}

describe('seller route guard', () => {
  beforeEach(() => {
	vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  });

  afterEach(() => {
	vi.unstubAllGlobals();
  });

  it('redirects to the login page without a token and renders nothing of the seller layout', () => {
	renderApp('/admin/male');

	expect(screen.getByTestId('location').textContent).toBe('/admin/login?returnUrl=%2Fadmin%2Fmale');
	expect(screen.getByRole('heading', { name: 'Área do vendedor' })).toBeTruthy();
	expectSellerLayoutHidden();
	expect(screen.getByRole('link', { name: /Day\s*Fragrâncias/ }).getAttribute('href')).toBe('/admin/login');
	expect(fetch).not.toHaveBeenCalled();
  });

  it('treats an expired token as signed out', () => {
	localStorage.setItem(TOKEN_STORAGE_KEY, jwtExpiringIn(-60));
	renderApp('/admin/catalogo/fotos');

	expect(screen.getByTestId('location').textContent).toBe('/admin/login?returnUrl=%2Fadmin%2Fcatalogo%2Ffotos');
	expectSellerLayoutHidden();
	expect(fetch).not.toHaveBeenCalled();
  });

  it('treats a malformed token as signed out', () => {
	localStorage.setItem(TOKEN_STORAGE_KEY, 'not-a-jwt');
	renderApp('/admin');

	expect(screen.getByTestId('location').textContent).toBe('/admin/login?returnUrl=%2Fadmin');
	expectSellerLayoutHidden();
  });

  it('never renders the protected children without a valid token', () => {
	const child = vi.fn(() => <p>secret</p>);
	function Child() {
	  return child();
	}

	render(
	  <MemoryRouter initialEntries={['/admin']}>
		<Routes>
		  <Route
			path="/admin"
			element={
			  <RequireSeller>
				<Child />
			  </RequireSeller>
			}
		  />
		  <Route path="/admin/login" element={<p>login</p>} />
		</Routes>
	  </MemoryRouter>,
	);

	expect(screen.getByText('login')).toBeTruthy();
	expect(screen.queryByText('secret')).toBeNull();
	expect(child).not.toHaveBeenCalled();
  });

  it('renders the seller layout with a valid token', () => {
	localStorage.setItem(TOKEN_STORAGE_KEY, jwtExpiringIn(3600));
	renderApp('/admin');

	expect(screen.getByTestId('location').textContent).toBe('/admin');
	expect(screen.getByRole('heading', { name: 'Catálogo do vendedor' })).toBeTruthy();
	expect(screen.getByRole('link', { name: 'MASCULINO' }).getAttribute('href')).toBe('/admin/male');
	expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy();
  });

  it('sends a signed-in seller away from the login page to the return URL', () => {
	localStorage.setItem(TOKEN_STORAGE_KEY, jwtExpiringIn(3600));
	renderApp('/admin/login?returnUrl=%2Fadmin%2Fcatalogo');

	expect(screen.getByTestId('location').textContent).toBe('/admin/catalogo');
  });

  it('redirects the root to the seller area', () => {
	renderApp('/');

	expect(screen.getByTestId('location').textContent).toBe('/admin/login?returnUrl=%2Fadmin');
  });
});
