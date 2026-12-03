import type { Perfume } from '../../api/types';
import { getOccasionIcon } from '../../domain/profile';
import { SpriteIcon } from '../Icons';

export function PerfumeOccasions({ perfume }: { perfume: Perfume }) {
  if (perfume.occasions.length === 0) {
	return null;
  }

  const titleId = `perfume-occasions-title-${perfume.id}`;
  return (
	<section className="perfume-occasions" aria-labelledby={titleId}>
	  <h3 className="perfume-occasions-title" id={titleId}>
		<SpriteIcon className="perfume-occasions-title-icon" icon="ui-occ-default" />
		Ocasiões recomendadas
	  </h3>
	  <ul className="perfume-occasion-list">
		{perfume.occasions.map((occasion, index) => (
		  <li key={`${occasion}-${index}`} className="perfume-occasion">
			<span className="perfume-occasion-icon" aria-hidden="true">
			  <svg>
				<use href={`/images/notes/notes.svg#${getOccasionIcon(occasion)}`}></use>
			  </svg>
			</span>
			<span className="perfume-occasion-name">{occasion}</span>
		  </li>
		))}
	  </ul>
	</section>
  );
}
