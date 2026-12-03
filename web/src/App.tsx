import { useEffect } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { setUnauthorizedHandler } from './api/client';
import { RequireSeller } from './components/layout/RequireSeller';
import { SellerLayout } from './components/layout/SellerLayout';
import { StoreLayout } from './components/layout/StoreLayout';
import { CatalogAdminPage } from './pages/admin/CatalogAdminPage';
import { CatalogPhotosPage } from './pages/admin/CatalogPhotosPage';
import { CatalogPreviewPage } from './pages/admin/CatalogPreviewPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { LoginPage } from './pages/seller/LoginPage';
import { SellerCatalogPage } from './pages/seller/SellerCatalogPage';
import { SellerHomePage } from './pages/seller/SellerHomePage';
import { CatalogPage } from './pages/store/CatalogPage';
import { ContactPage } from './pages/store/ContactPage';
import { HomePage } from './pages/store/HomePage';
import { PrivacyPage } from './pages/store/PrivacyPage';

/** Replaces the full page reload done by the API client on 401 with a client-side navigation. */
function UnauthorizedRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
	setUnauthorizedHandler(() => {
	  const returnUrl = window.location.pathname + window.location.search;
	  navigate(`/admin/login?returnUrl=${encodeURIComponent(returnUrl)}`, { replace: true });
	});
	return () => setUnauthorizedHandler(null);
  }, [navigate]);

  return null;
}

/** Route table. Paths match case-insensitively (React Router default), like the original MVC routes. */
export function AppRoutes() {
  return (
	<Routes>
	  <Route path="/" element={<Navigate to="/admin" replace />} />

	  <Route path="/store" element={<StoreLayout />}>
		<Route index element={<HomePage />} />
		<Route path="Home" element={<Navigate to="/store" replace />} />
		<Route path="Home/Index" element={<Navigate to="/store" replace />} />
		<Route path="Catalog/Male" element={<CatalogPage key="Male" gender="Male" />} />
		<Route path="Catalog/Female" element={<CatalogPage key="Female" gender="Female" />} />
		<Route path="Home/Contact" element={<ContactPage />} />
		<Route path="Home/Privacy" element={<PrivacyPage />} />
		<Route path="*" element={<NotFoundPage />} />
	  </Route>

	  <Route path="/admin/login" element={<LoginPage />} />

	  <Route
		path="/admin"
		element={
		  <RequireSeller>
			<SellerLayout signedIn />
		  </RequireSeller>
		}
	  >
		<Route index element={<SellerHomePage />} />
		<Route path="male" element={<SellerCatalogPage key="Male" gender="Male" />} />
		<Route path="female" element={<SellerCatalogPage key="Female" gender="Female" />} />
		<Route path="catalogo" element={<CatalogAdminPage />} />
		<Route path="catalogo/previa" element={<CatalogPreviewPage />} />
		<Route path="catalogo/fotos" element={<CatalogPhotosPage />} />
		<Route path="*" element={<NotFoundPage seller />} />
	  </Route>

	  <Route element={<StoreLayout />}>
		<Route path="*" element={<NotFoundPage />} />
	  </Route>
	</Routes>
  );
}

export function App() {
  return (
	<>
	  <UnauthorizedRedirect />
	  <AppRoutes />
	</>
  );
}
