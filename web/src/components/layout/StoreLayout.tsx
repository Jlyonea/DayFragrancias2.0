import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { contactConfig } from '../../config';
import { getCartCount } from '../../domain/cart';
import { CartProvider, useCart } from '../../stores/cart';
import { ChatIcon, EmailIcon, InstagramIcon, WhatsAppLogo } from '../Icons';
import { CartPanel } from './CartPanel';

const FLOAT_GREETING = 'Olá! Vim pelo site da DayFragrâncias e gostaria de tirar uma dúvida.';
const LINKEDIN_PATH =
  'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z';

function CartButton() {
  const { items, bumpKey, togglePanel } = useCart();
  const count = getCartCount(items);

  return (
	<button type="button" className="site-cart-button" aria-controls="cart-panel" aria-label="Abrir carrinho" onClick={togglePanel}>
	  <svg
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true"
	  >
		<circle cx="9" cy="21" r="1"></circle>
		<circle cx="20" cy="21" r="1"></circle>
		<path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
	  </svg>
	  {/* Remounting on every add replays the bump animation. */}
	  <span key={bumpKey} className={`site-cart-count${bumpKey > 0 ? ' is-bumped' : ''}`} hidden={count === 0}>
		{count}
	  </span>
	</button>
  );
}

function SiteFooter() {
  const { whatsAppDigits, instagramHandle, email } = contactConfig;

  return (
	<footer className="site-footer">
	  <div className="container">
		<div className="site-footer-grid">
		  <div className="site-footer-about">
			<Link className="site-footer-logo" to="/store">
			  Day<span>Fragrâncias</span>
			</Link>
			<p className="site-footer-tagline">
			  Perfumes selecionados e decants para você experimentar antes de escolher o seu frasco.
			</p>
			<div className="site-footer-social">
			  {whatsAppDigits && (
				<a
				  className="site-footer-social-link"
				  href={`https://wa.me/${whatsAppDigits}`}
				  target="_blank"
				  rel="noopener noreferrer"
				  aria-label="WhatsApp"
				  title="WhatsApp"
				>
				  <ChatIcon />
				</a>
			  )}
			  {instagramHandle && (
				<a
				  className="site-footer-social-link"
				  href={`https://www.instagram.com/${instagramHandle}`}
				  target="_blank"
				  rel="noopener noreferrer"
				  aria-label="Instagram"
				  title="Instagram"
				>
				  <InstagramIcon />
				</a>
			  )}
			  {email && (
				<a className="site-footer-social-link" href={`mailto:${email}`} aria-label="E-mail" title="E-mail">
				  <EmailIcon />
				</a>
			  )}
			</div>
		  </div>

		  <nav className="site-footer-col" aria-labelledby="footer-collections-title">
			<h2 className="site-footer-heading" id="footer-collections-title">
			  Coleções
			</h2>
			<ul className="site-footer-links">
			  <li>
				<Link to="/store/Catalog/Male">Masculino</Link>
			  </li>
			  <li>
				<Link to="/store/Catalog/Female">Feminino</Link>
			  </li>
			  <li>
				<Link to="/store">Em destaque</Link>
			  </li>
			</ul>
		  </nav>

		  <nav className="site-footer-col" aria-labelledby="footer-support-title">
			<h2 className="site-footer-heading" id="footer-support-title">
			  Atendimento
			</h2>
			<ul className="site-footer-links">
			  <li>
				<Link to="/store/Home/Contact">Contato</Link>
			  </li>
			  {whatsAppDigits && (
				<li>
				  <a href={`https://wa.me/${whatsAppDigits}`} target="_blank" rel="noopener noreferrer">
					Pedidos pelo WhatsApp
				  </a>
				</li>
			  )}
			  <li>
				<Link to="/store/Home/Privacy">Privacidade</Link>
			  </li>
			</ul>
		  </nav>
		</div>

		<div className="site-footer-bottom">
		  <span className="site-footer-copy">
			&copy; {new Date().getFullYear()} DayFragrâncias. Todos os direitos reservados.
		  </span>
		  <a
			className="site-footer-credit"
			href="https://www.linkedin.com/in/joao-yonea"
			target="_blank"
			rel="noopener noreferrer"
			aria-label="Desenvolvido por João Yonea (LinkedIn)"
		  >
			<span>Desenvolvido por João Yonea</span>
			<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
			  <path d={LINKEDIN_PATH}></path>
			</svg>
		  </a>
		</div>
	  </div>
	</footer>
  );
}

/** Port of _Layout.cshtml (store pages). */
export function StoreLayout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(location.pathname);
  const { whatsAppPhone, whatsAppDigits } = contactConfig;

  if (menuPath !== location.pathname) {
	setMenuPath(location.pathname);
	setMenuOpen(false);
  }

  return (
	<CartProvider>
	  <header className="site-header">
		<nav className="navbar navbar-expand-sm navbar-dark mb-4">
		  <div className="container">
			<Link className="navbar-brand site-brand" to="/store" data-store-brand="">
			  Day<span>Fragrâncias</span>
			</Link>
			<div className="d-flex align-items-center ms-auto order-sm-last">
			  <CartButton />
			</div>
			<button
			  className={`navbar-toggler ms-2${menuOpen ? '' : ' collapsed'}`}
			  type="button"
			  aria-controls="navbarSupportedContent"
			  aria-expanded={menuOpen}
			  aria-label="Toggle navigation"
			  onClick={() => setMenuOpen((open) => !open)}
			>
			  <span className="navbar-toggler-icon"></span>
			</button>
			<div className={`navbar-collapse collapse d-sm-inline-flex justify-content-end${menuOpen ? ' show' : ''}`}>
			  <ul className="navbar-nav site-nav">
				<li className="nav-item">
				  <NavLink className="nav-link nav-male" to="/store/Catalog/Male" end>
					MASCULINO
				  </NavLink>
				</li>
				<li className="nav-item">
				  <NavLink className="nav-link nav-female" to="/store/Catalog/Female" end>
					FEMININO
				  </NavLink>
				</li>
				<li className="nav-item">
				  <NavLink className="nav-link nav-contact" to="/store/Home/Contact" end>
					CONTATO
				  </NavLink>
				</li>
			  </ul>
			</div>
		  </div>
		</nav>
	  </header>
	  <div className="container site-main">
		<main role="main" className="pb-3">
		  <Outlet />
		</main>
	  </div>

	  <SiteFooter />
	  <CartPanel />

	  {whatsAppPhone.trim() !== '' && (
		<a
		  className="whatsapp-float"
		  href={`https://wa.me/${whatsAppDigits}?text=${encodeURIComponent(FLOAT_GREETING)}`}
		  target="_blank"
		  rel="noopener noreferrer"
		  aria-label="Falar no WhatsApp"
		  title="Falar no WhatsApp"
		  data-whatsapp-float=""
		>
		  <WhatsAppLogo />
		</a>
	  )}
	</CartProvider>
  );
}
