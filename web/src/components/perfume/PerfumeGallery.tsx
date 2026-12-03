import { useState } from 'react';
import type { Perfume } from '../../api/types';

type GalleryImage = 'bottle' | 'box';

export function PerfumeGallery({ perfume }: { perfume: Perfume }) {
  const [active, setActive] = useState<GalleryImage>('bottle');
  const box = perfume.boxImageUrl;

  return (
	<div className="perfume-gallery">
	  <div className="perfume-gallery-main">
		<img
		  className={`perfume-gallery-img${active === 'bottle' ? ' is-active' : ''}`}
		  data-gallery-image="bottle"
		  src={perfume.bottleImageUrl}
		  alt={`Frasco de ${perfume.name}`}
		/>
		{box && (
		  <img
			className={`perfume-gallery-img${active === 'box' ? ' is-active' : ''}`}
			data-gallery-image="box"
			src={box}
			alt={`Caixa de ${perfume.name}`}
		  />
		)}
	  </div>
	  {box && (
		<div className="perfume-gallery-thumbs" role="group" aria-label="Fotos do produto">
		  {(
			[
			  ['bottle', perfume.bottleImageUrl, 'Frasco'],
			  ['box', box, 'Caixa'],
			] as const
		  ).map(([key, src, label]) => (
			<button
			  key={key}
			  type="button"
			  className={`perfume-gallery-thumb${active === key ? ' is-active' : ''}`}
			  data-gallery-thumb={key}
			  aria-pressed={active === key}
			  onClick={() => setActive(key)}
			>
			  <img src={src} alt="" />
			  <span>{label}</span>
			</button>
		  ))}
		</div>
	  )}
	</div>
  );
}
