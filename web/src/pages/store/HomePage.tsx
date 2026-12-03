import { Link } from 'react-router-dom';
import { FeaturedPerfumes } from '../../components/store/FeaturedPerfumes';
import { useCatalog } from '../../hooks/useCatalog';
import { storeTitle, useBodyClasses, useDocumentTitle } from '../../hooks/usePage';

/** Port of Home/Index.cshtml. */
export function HomePage() {
  const catalog = useCatalog();

  useDocumentTitle(storeTitle('Início'));
  useBodyClasses('theme-home theme-landing');

  return (
	<>
	  {catalog.status === 'ready' && <FeaturedPerfumes perfumes={catalog.data.perfumes} />}

	  <section className="landing">
		<div className="landing-intro">
		  <h1 className="landing-title">Encontre a sua fragrância</h1>
		  <p className="landing-subtitle">Escolha uma coleção e descubra perfumes que combinam com você.</p>
		</div>

		<div className="landing-choices">
		  <Link className="landing-choice landing-choice-male" to="/store/Catalog/Male">
			<span className="landing-choice-label">Masculino</span>
			<span className="landing-choice-text">Amadeirados, especiados e marcantes</span>
			<span className="landing-choice-cta">Ver catálogo &rarr;</span>
		  </Link>
		  <Link className="landing-choice landing-choice-female" to="/store/Catalog/Female">
			<span className="landing-choice-label">Feminino</span>
			<span className="landing-choice-text">Florais, frutados e doces</span>
			<span className="landing-choice-cta">Ver catálogo &rarr;</span>
		  </Link>
		</div>
	  </section>
	</>
  );
}
