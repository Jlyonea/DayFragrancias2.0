import type { Perfume } from '../../api/types';
import { formatPrice, formatUnits } from '../../domain/format';
import { getPrice, getTotalStock, hasMultiplePrices, isAvailable } from '../../domain/perfume';

interface SimilarPerfumesProps {
  perfume: Perfume;
  similar: Perfume[];
  title: string;
  /** Seller view also shows the units in stock. */
  showStock?: boolean;
  onSelect: (id: number) => void;
}

export function SimilarPerfumes({ perfume, similar, title, showStock = false, onSelect }: SimilarPerfumesProps) {
  if (similar.length === 0) {
	return null;
  }

  const titleId = `perfume-similar-title-${perfume.id}`;
  return (
	<section className="perfume-similar" aria-labelledby={titleId}>
	  <h3 className="perfume-detail-section-title" id={titleId}>
		{title}
	  </h3>
	  <div className="perfume-similar-list">
		{similar.map((item) => {
		  const available = isAvailable(item);
		  const price = `${hasMultiplePrices(item) ? 'A partir de ' : ''}${formatPrice(getPrice(item))}`;
		  return (
			<button
			  key={item.id}
			  type="button"
			  className={`perfume-similar-card${available ? '' : ' is-sold-out'}`}
			  data-perfume-switch={item.id}
			  onClick={() => onSelect(item.id)}
			>
			  <span className="perfume-similar-image">
				<img src={item.bottleImageUrl} alt="" loading="lazy" />
			  </span>
			  <span className="perfume-similar-body">
				{item.brand && <span className="perfume-similar-brand">{item.brand}</span>}
				<span className="perfume-similar-name">{item.name}</span>
				<span className="perfume-similar-price">
				  {!available ? 'Esgotado' : showStock ? `${price} · ${formatUnits(getTotalStock(item))}` : price}
				</span>
			  </span>
			</button>
		  );
		})}
	  </div>
	</section>
  );
}
