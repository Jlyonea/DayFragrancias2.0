import { useState } from 'react';
import type { Perfume } from '../../api/types';
import { formatPrice } from '../../domain/format';
import { getDefaultSize, getStockLabel, getStockState, isAvailable, isSizeAvailable } from '../../domain/perfume';
import { AddToCartButton } from './AddToCartButton';
import { FavoriteButton } from './FavoriteButton';
import { PerfumeFacts } from './PerfumeFacts';
import { PerfumeGallery } from './PerfumeGallery';
import { PerfumeNotes } from './PerfumeNotes';
import { PerfumeOccasions } from './PerfumeOccasions';
import { SimilarPerfumes } from './SimilarPerfumes';

interface StorePerfumeDetailProps {
  perfume: Perfume;
  similar: Perfume[];
  onSelectSimilar: (id: number) => void;
}

export function StorePerfumeDetail({ perfume, similar, onSelectSimilar }: StorePerfumeDetailProps) {
  const defaultSize = getDefaultSize(perfume);
  const [selectedIndex, setSelectedIndex] = useState(() => (defaultSize ? perfume.sizes.indexOf(defaultSize) : -1));
  const size = selectedIndex >= 0 ? perfume.sizes[selectedIndex] : undefined;
  const available = isAvailable(perfume);
  const sizeTitleId = `perfume-size-title-${perfume.id}`;

  return (
	<div className="perfume-detail">
	  <div className="perfume-detail-image">
		<PerfumeGallery perfume={perfume} />
	  </div>
	  <div className="perfume-detail-info">
		<div className="perfume-detail-header">
		  {perfume.brand && <span className="perfume-detail-brand">{perfume.brand}</span>}
		  <h2 className="perfume-detail-name" id="perfume-modal-title">
			{perfume.name}
		  </h2>
		  <p className="perfume-detail-description">{perfume.description}</p>

		  <PerfumeFacts perfume={perfume} />
		</div>
		<div className="perfume-detail-body">
		  <PerfumeOccasions perfume={perfume} />

		  <h3 className="perfume-detail-section-title">Notas olfativas</h3>
		  <PerfumeNotes perfume={perfume} />

		  <h3 className="perfume-detail-section-title" id={sizeTitleId}>
			Tamanho
		  </h3>
		  <div className="perfume-sizes" role="radiogroup" aria-labelledby={sizeTitleId} data-size-picker="">
			{perfume.sizes.map((option, index) => {
			  const optionAvailable = isSizeAvailable(option);
			  return (
				<label key={`${option.label}-${index}`} className={`perfume-size${optionAvailable ? '' : ' is-sold-out'}`}>
				  <input
					type="radio"
					name={`perfume-size-${perfume.id}`}
					value={option.label}
					checked={index === selectedIndex}
					disabled={!optionAvailable}
					data-size-option=""
					onChange={() => setSelectedIndex(index)}
				  />
				  <span className="perfume-size-label">{option.label}</span>
				  <span className="perfume-size-price">{optionAvailable ? formatPrice(option.price) : 'Esgotado'}</span>
				</label>
			  );
			})}
		  </div>

		  {size && (
			<>
			  <p className={`perfume-stock is-${getStockState(size)}`} data-size-stock-text="">
				{getStockLabel(size)}
			  </p>

			  <div className="perfume-detail-price" data-size-price-text="">
				{formatPrice(size.price)}
			  </div>

			  <div className="perfume-detail-actions">
				<AddToCartButton
				  perfume={perfume}
				  size={size}
				  className="perfume-add-button perfume-add-button-lg"
				  fromModal
				  disabled={!available || size.stock <= 0}
				>
				  {available ? 'Adicionar ao carrinho' : 'Esgotado'}
				</AddToCartButton>
				<FavoriteButton perfumeId={perfume.id} perfumeName={perfume.name} large />
			  </div>
			</>
		  )}
		</div>
	  </div>

	  <SimilarPerfumes perfume={perfume} similar={similar} title="Você também pode gostar" onSelect={onSelectSimilar} />
	</div>
  );
}
