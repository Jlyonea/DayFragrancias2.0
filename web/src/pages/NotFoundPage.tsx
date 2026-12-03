import { Link } from 'react-router-dom';
import { sellerTitle, storeTitle, useBodyClasses, useDocumentTitle } from '../hooks/usePage';

/** Unknown URL. The MVC app answered with an empty 404; the SPA shows a short message instead. */
export function NotFoundPage({ seller = false }: { seller?: boolean }) {
  const title = 'Página não encontrada';
  useDocumentTitle(seller ? sellerTitle(title) : storeTitle(title), seller);
  useBodyClasses('theme-home');

  return (
	<section className="not-found">
	  <h1 className="not-found-title">{title}</h1>
	  <p className="not-found-text">O endereço acessado não existe ou foi removido.</p>
	  <Link to={seller ? '/admin' : '/store'}>Voltar ao início</Link>
	</section>
  );
}
