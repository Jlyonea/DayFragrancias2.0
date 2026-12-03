import type { Gender, Perfume } from '../../api/types';
import { getGenderLabel } from '../../domain/perfume';
import {
  METER_LEVELS,
  SEASONS,
  TIMES_OF_DAY,
  containsOption,
  getLongevityLevel,
  getProjectionLevel,
  type ProfileOption,
} from '../../domain/profile';
import { SpriteIcon } from '../Icons';

const GENDER_ICONS: Readonly<Record<Gender, string>> = {
  Male: 'ui-gender-male',
  Female: 'ui-gender-female',
  Unisex: 'ui-gender-unisex',
};

function Meter({ level }: { level: number }) {
  if (level <= 0) {
	return null;
  }

  return (
	<span className="perfume-meter" aria-hidden="true">
	  {Array.from({ length: METER_LEVELS }, (_, index) => (
		<span key={index} className={`perfume-meter-bar${index + 1 <= level ? ' is-on' : ''}`}></span>
	  ))}
	</span>
  );
}

function FactOptions({ options, values }: { options: readonly ProfileOption[]; values: string[] }) {
  return (
	<span className="perfume-fact-options">
	  {options.map((option) => {
		const isOn = containsOption(values, option.label);
		return (
		  <span key={option.label} className={`perfume-fact-option${isOn ? ' is-on' : ''}`}>
			<SpriteIcon icon={option.icon} />
			{option.label}
			<span className="visually-hidden">{isOn ? '(indicado)' : '(não indicado)'}</span>
		  </span>
		);
	  })}
	</span>
  );
}

export function PerfumeFacts({ perfume }: { perfume: Perfume }) {
  const genderIcon = GENDER_ICONS[perfume.gender];

  return (
	<section className="perfume-facts" aria-label="Ficha do perfume">
	  <div className="perfume-fact">
		<span className="perfume-fact-label">
		  <SpriteIcon className="perfume-fact-icon" icon={genderIcon} />
		  Gênero
		</span>
		<span className="perfume-fact-value">{getGenderLabel(perfume)}</span>
	  </div>
	  <div className="perfume-fact">
		<span className="perfume-fact-label">
		  <SpriteIcon className="perfume-fact-icon" icon="ui-family" />
		  Categoria olfativa
		</span>
		<span className="perfume-fact-value">{perfume.olfactoryFamily}</span>
	  </div>
	  <div className="perfume-fact">
		<span className="perfume-fact-label">
		  <SpriteIcon className="perfume-fact-icon" icon="ui-drop" />
		  Concentração
		</span>
		<span className="perfume-fact-value">{perfume.concentration}</span>
	  </div>
	  <div className="perfume-fact">
		<span className="perfume-fact-label">
		  <SpriteIcon className="perfume-fact-icon" icon="ui-projection" />
		  Projeção
		</span>
		<span className="perfume-fact-value">{perfume.projection || 'Não informada'}</span>
		<Meter level={getProjectionLevel(perfume.projection)} />
	  </div>
	  <div className="perfume-fact">
		<span className="perfume-fact-label">
		  <SpriteIcon className="perfume-fact-icon" icon="ui-clock" />
		  Fixação
		</span>
		<span className="perfume-fact-value">{perfume.longevity || 'Não informada'}</span>
		<Meter level={getLongevityLevel(perfume.longevity)} />
	  </div>
	  <div className="perfume-fact">
		<span className="perfume-fact-label">Melhor momento</span>
		<FactOptions options={TIMES_OF_DAY} values={perfume.timesOfDay} />
	  </div>
	  <div className="perfume-fact perfume-fact-wide">
		<span className="perfume-fact-label">Melhor época</span>
		<FactOptions options={SEASONS} values={perfume.seasons} />
	  </div>
	</section>
  );
}
