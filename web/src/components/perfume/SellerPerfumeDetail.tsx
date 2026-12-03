import type { Perfume } from '../../api/types';
import { formatPrice, formatUnits } from '../../domain/format';
import { getStockState, isSizeAvailable } from '../../domain/perfume';
import { FavoriteButton } from './FavoriteButton';
import { PerfumeFacts } from './PerfumeFacts';
import { PerfumeGallery } from './PerfumeGallery';
import { PerfumeNotes } from './PerfumeNotes';
import { PerfumeOccasions } from './PerfumeOccasions';
import { SimilarPerfumes } from './SimilarPerfumes';

interface SellerPerfumeDetailProps {
  perfume: Perfume;
  similar: Perfume[];
  onSelectSimilar: (id: number) => void;
}

export function SellerPerfumeDetail({ perfume, similar, onSelectSimilar }: SellerPerfumeDetailProps) {
  const stockTitleId = `seller-stock-title-${perfume.id}`;

  return (
	<div className="perfume-detail seller-detail">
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

		  <h3 className="perfume-detail-section-title" id={stockTitleId}>
			Preço e estoque
		  </h3>
		  <table className="seller-stock-table" aria-labelledby={stockTitleId}>
			<thead>
			  <tr>
				<th scope="col">Tamanho</th>
				<th scope="col">Preço</th>
				<th scope="col">Estoque</th>
			  </tr>
			</thead>
			<tbody>
			  {perfume.sizes.map((size, index) => (
				<tr key={`${size.label}-${index}`} className={`is-${getStockState(size)}`}>
				  <th scope="row">{size.label}</th>
				  <td>{formatPrice(size.price)}</td>
				  <td>
					<span className="seller-stock-units">{isSizeAvailable(size) ? formatUnits(size.stock) : 'Esgotado'}</span>
				  </td>
				</tr>
			  ))}
			</tbody>
		  </table>

		  <div className="perfume-detail-actions seller-detail-actions">
			<FavoriteButton perfumeId={perfume.id} perfumeName={perfume.name} large />
			<span className="seller-detail-actions-text">Marcar como favorito para oferecer depois</span>
		  </div>
		</div>
	  </div>

	  <SimilarPerfumes
		perfume={perfume}
		similar={similar}
		title="Alternativas parecidas para oferecer"
		showStock
		onSelect={onSelectSimilar}
	  />
	</div>
  );
}
