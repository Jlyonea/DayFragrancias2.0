import { Link } from 'react-router-dom';
import type { CatalogGender, Perfume } from '../../api/types';
import { getFeatured } from '../../domain/catalog';
import { formatPrice } from '../../domain/format';
import { getPrice, hasMultiplePrices, isAvailable, isSizeAvailable } from '../../domain/perfume';
import { PlusIcon } from '../Icons';
import { AddToCartButton } from '../perfume/AddToCartButton';

interface FeaturedGroup {
  label: string;
  gender: CatalogGender;
  cssClass: string;
}

const GROUPS: readonly FeaturedGroup[] = [
  { label: 'Masculino', gender: 'Male', cssClass: 'featured-group-male' },
  { label: 'Feminino', gender: 'Female', cssClass: 'featured-group-female' },
];

function FeaturedCard({ perfume, group }: { perfume: Perfume; group: FeaturedGroup }) {
  const href = `/store/Catalog/${group.gender}#perfume-${perfume.id}`;
  const singleSize = perfume.sizes.length === 1 && isSizeAvailable(perfume.sizes[0]) ? perfume.sizes[0] : null;

  return (
	<article className="featured-card">
	  <Link className="featured-card-link" to={href}>
		<span className="featured-card-image">
		  <img src={perfume.bottleImageUrl} alt={perfume.name} loading="lazy" />
		</span>
		<span className="featured-card-body">
		  <span className="featured-card-tag">{perfume.brand || group.label}</span>
		  <span className="featured-card-name">{perfume.name}</span>
		  <span className="featured-card-price">
			{hasMultiplePrices(perfume) ? 'A partir de ' : null}
			{formatPrice(getPrice(perfume))}
		  </span>
		</span>
	  </Link>
	  {singleSize ? (
		<AddToCartButton
		  perfume={perfume}
		  size={singleSize}
		  className="featured-card-add"
		  ariaLabel={`Adicionar ${perfume.name} ao carrinho`}
		  title="Adicionar ao carrinho"
		>
		  <PlusIcon />
		</AddToCartButton>
	  ) : isAvailable(perfume) ? (
		<Link className="featured-card-add" to={href} aria-label={`Escolher tamanho de ${perfume.name}`} title="Escolher tamanho">
		  <PlusIcon />
		</Link>
	  ) : null}
	</article>
  );
}

/** Port of _FeaturedPerfumes.cshtml: two highlights per collection. */
export function FeaturedPerfumes({ perfumes }: { perfumes: readonly Perfume[] }) {
  const groups = GROUPS.map((group) => ({ group, perfumes: getFeatured(perfumes, group.gender) }));
  if (!groups.some((entry) => entry.perfumes.length > 0)) {
	return null;
  }

  return (
	<section className="featured" aria-labelledby="featured-title">
	  <h2 className="featured-title" id="featured-title">
		Em destaque
	  </h2>

	  <div className="featured-groups">
		{groups.map(({ group, perfumes: featured }) => (
		  <div key={group.gender} className={`featured-group ${group.cssClass}`}>
			{featured.map((perfume) => (
			  <FeaturedCard key={perfume.id} perfume={perfume} group={group} />
			))}
		  </div>
		))}
	  </div>
	</section>
  );
}
