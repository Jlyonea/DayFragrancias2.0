import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearToken } from '../../auth/token';
import { useBodyClasses } from '../../hooks/usePage';
import { LOGIN_PATH } from './RequireSeller';

interface SellerLayoutProps {
  /** Only the login page renders the layout signed out (no navigation, logo back to the login). */
  signedIn: boolean;
  children?: ReactNode;
}

/** Port of _SellerLayout.cshtml. */
export function SellerLayout({ signedIn, children }: SellerLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(location.pathname);

  useBodyClasses('seller-app');

  // A full page load closed the menu in the original app; close it on every navigation.
  if (menuPath !== location.pathname) {
	setMenuPath(location.pathname);
	setMenuOpen(false);
  }

  // A page restored from the back/forward cache (e.g. after "Sair") checks the session again.
  useEffect(() => {
	if (!signedIn) {
	  return;
	}

	const onPageShow = (event: PageTransitionEvent) => {
	  if (event.persisted) {
		window.location.reload();
	  }
	};
	window.addEventListener('pageshow', onPageShow);
	return () => window.removeEventListener('pageshow', onPageShow);
  }, [signedIn]);

  const logout = () => {
	navigate(LOGIN_PATH);
	clearToken();
  };

  return (
	<>
	  <header className="site-header">
		<nav className="navbar navbar-expand-sm navbar-dark mb-4">
		  <div className="container">
			<Link className="navbar-brand site-brand" to={signedIn ? '/admin' : LOGIN_PATH}>
			  Day<span>Fragrâncias</span>
			</Link>
			<span className="seller-badge">Vendedor</span>
			{signedIn && (
			  <>
				<button
				  className={`navbar-toggler ms-auto${menuOpen ? '' : ' collapsed'}`}
				  type="button"
				  aria-controls="sellerNavbar"
				  aria-expanded={menuOpen}
				  aria-label="Abrir menu"
				  onClick={() => setMenuOpen((open) => !open)}
				>
				  <span className="navbar-toggler-icon"></span>
				</button>
				<div
				  className={`navbar-collapse collapse d-sm-inline-flex justify-content-end${menuOpen ? ' show' : ''}`}
				  id="sellerNavbar"
				>
				  <ul className="navbar-nav site-nav align-items-sm-center">
					<li className="nav-item">
					  <NavLink className="nav-link nav-male" to="/admin/male" end>
						MASCULINO
					  </NavLink>
					</li>
					<li className="nav-item">
					  <NavLink className="nav-link nav-female" to="/admin/female" end>
						FEMININO
					  </NavLink>
					</li>
					<li className="nav-item">
					  <NavLink className="nav-link nav-catalog" to="/admin/catalogo">
						CATÁLOGO
					  </NavLink>
					</li>
					<li className="nav-item">
					  <form
						className="seller-logout-form"
						onSubmit={(event) => {
						  event.preventDefault();
						  logout();
						}}
					  >
						<button type="submit" className="seller-logout-button">
						  Sair
						</button>
					  </form>
					</li>
				  </ul>
				</div>
			  </>
			)}
		  </div>
		</nav>
	  </header>
	  <div className="container site-main">
		<main role="main" className="pb-4">
		  {children ?? <Outlet />}
		</main>
	  </div>
	</>
  );
}
