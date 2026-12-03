import type { CSSProperties } from 'react';
import type { Perfume } from '../../api/types';
import { getNoteIllustration } from '../../domain/noteIllustrations';
import { SpriteIcon } from '../Icons';

interface Layer {
  key: 'top' | 'heart' | 'base';
  step: number;
  title: string;
  alias: string;
  hint: string;
  notes: string[];
}

export function PerfumeNotes({ perfume }: { perfume: Perfume }) {
  const layers: Layer[] = [
	{ key: 'top', step: 1, title: 'Saída', alias: 'Notas de topo ou cabeça', hint: 'Primeiros 15 min', notes: perfume.topNotes },
	{ key: 'heart', step: 2, title: 'Coração', alias: 'Notas de corpo', hint: 'De 30 min a 3 h', notes: perfume.heartNotes },
	{ key: 'base', step: 3, title: 'Fundo', alias: 'Notas de base', hint: 'O que fica na pele', notes: perfume.baseNotes },
  ];

  return (
	<section className="perfume-pyramid" aria-label="Notas olfativas">
	  {layers
		.filter((layer) => layer.notes.length > 0)
		.map((layer) => (
		  <div key={layer.key} className={`perfume-pyramid-layer is-${layer.key}`}>
			<div className="perfume-pyramid-heading">
			  <span className="perfume-pyramid-step" aria-hidden="true">
				{[1, 2, 3].map((bar) => (
				  <span key={bar} className={bar <= layer.step ? 'is-on' : undefined}></span>
				))}
			  </span>
			  <span className="perfume-pyramid-text">
				<span className="perfume-pyramid-title">{layer.title}</span>
				<span className="perfume-pyramid-alias">{layer.alias}</span>
				<span className="perfume-pyramid-hint">{layer.hint}</span>
			  </span>
			</div>
			<ul className="perfume-note-list">
			  {layer.notes.map((note, index) => {
				const illustration = getNoteIllustration(note);
				return (
				  <li
					key={`${note}-${index}`}
					className="perfume-note"
					style={{ '--note-color': illustration.color } as CSSProperties}
				  >
					<span className="perfume-note-art">
					  <SpriteIcon icon={illustration.icon} />
					</span>
					<span className="perfume-note-text">
					  <span className="perfume-note-name">{note}</span>
					  {illustration.category && <span className="perfume-note-category">{illustration.category}</span>}
					</span>
				  </li>
				);
			  })}
			</ul>
		  </div>
		))}
	</section>
  );
}
