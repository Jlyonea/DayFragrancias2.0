import type { ReactNode } from 'react';
import type { Perfume } from '../../api/types';
import { formatPrice } from '../../domain/format';
import { hasMultiplePrices, getPrice, isAvailable, isLowStock } from '../../domain/perfume';
import { FavoriteButton } from '../perfume/FavoriteButton';

interface PerfumeCardFrameProps {
  perfume: Perfume;
  className?: string;
  /** Extra attributes for the opener button (seller queue selection). */
  openerPressed?: boolean;
  onOpen: (perfumeId: number, trigger: HTMLElement) => void;
  imageExtra?: ReactNode;
  openerExtra?: ReactNode;
  body: ReactNode;
  /** Seller cards disable native image drag so the long press selection works. */
  noImageDrag?: boolean;
  children?: ReactNode;
}

/** Card shell shared by the store and seller catalogs: favorite toggle + opener with image, badge and body. */
export function PerfumeCardFrame({
  perfume,
  className,
  openerPressed,
  onOpen,
  imageExtra,
  openerExtra,
  body,
  noImageDrag,
  children,
}: PerfumeCardFrameProps) {
  const draggable = noImageDrag ? false : undefined;
  const available = isAvailable(perfume);
  const classes = ['perfume-card', className, perfume.boxImageUrl ? 'has-box-image' : null, available ? null : 'is-sold-out']
	.filter(Boolean)
	.join(' ');

  return (
	<article className={classes}>
	  <FavoriteButton perfumeId={perfume.id} perfumeName={perfume.name} />
	  <button
		type="button"
		className="perfume-card-open"
		data-perfume-open=""
		data-perfume-id={perfume.id}
		aria-haspopup="dialog"
		aria-pressed={openerPressed}
		onClick={(event) => onOpen(perfume.id, event.currentTarget)}
	  >
		{openerExtra}
		<span className="perfume-card-image">
		  <img className="perfume-card-img perfume-card-img-bottle" src={perfume.bottleImageUrl} alt={perfume.name} loading="lazy" draggable={draggable} />
		  {perfume.boxImageUrl && (
			<img
			  className="perfume-card-img perfume-card-img-box"
			  src={perfume.boxImageUrl}
			  alt=""
			  loading="lazy"
			  aria-hidden="true"
			  draggable={draggable}
			/>
		  )}
		  {!available ? (
			<span className="perfume-stock-badge is-sold-out">Esgotado</span>
		  ) : isLowStock(perfume) ? (
			<span className="perfume-stock-badge is-low">Últimas unidades</span>
		  ) : null}
		  {perfume.gender === 'Unisex' && <span className="perfume-gender-badge">Unissex</span>}
		  {imageExtra}
		</span>
		<span className="perfume-card-body">
		  {perfume.brand && <span className="perfume-card-brand">{perfume.brand}</span>}
		  <span className="perfume-card-name">{perfume.name}</span>
		  <span className="perfume-card-family">{perfume.olfactoryFamily}</span>
		  {body}
		</span>
	  </button>
	  {children}
	</article>
  );
}

export function PerfumeCardPrice({ perfume }: { perfume: Perfume }) {
  return (
	<span className="perfume-card-price">
	  {hasMultiplePrices(perfume) && <small>A partir de</small>} {formatPrice(getPrice(perfume))}
	</span>
  );
}
