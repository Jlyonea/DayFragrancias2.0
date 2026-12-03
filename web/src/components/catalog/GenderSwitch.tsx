import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CatalogGender } from '../../api/types';
import { SpriteIcon } from '../Icons';

const OPTIONS: readonly { gender: CatalogGender; label: string; css: string; icon: string }[] = [
  { gender: 'Male', label: 'Masculino', css: 'is-male', icon: 'ui-gender-male' },
  { gender: 'Female', label: 'Feminino', css: 'is-female', icon: 'ui-gender-female' },
];

interface GenderSwitchProps {
  current: CatalogGender;
  hrefFor: (gender: CatalogGender) => string;
}

/** Floating Masculino/Feminino switch: shown once the page title has scrolled out of view. */
export function GenderSwitch({ current, hrefFor }: GenderSwitchProps) {
  const [visible, setVisible] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
	const hero = document.querySelector('[data-gender-switch-anchor], .catalog-hero');
	if (!hero) {
	  return;
	}

	if (!('IntersectionObserver' in window)) {
	  setVisible(true);
	  return;
	}

	const observer = new IntersectionObserver((entries) => setVisible(!entries[0].isIntersecting));
	observer.observe(hero);
	return () => observer.disconnect();
  }, []);

  return (
	<nav
	  ref={navRef}
	  className={`gender-switch-float${visible ? ' is-visible' : ''}`}
	  aria-label="Trocar catálogo"
	  data-gender-switch=""
	>
	  {OPTIONS.map((option) => {
		const active = option.gender === current;
		return (
		  <Link
			key={option.gender}
			className={`gender-switch-option ${option.css}${active ? ' is-active' : ''}`}
			to={hrefFor(option.gender)}
			aria-current={active ? 'page' : undefined}
		  >
			<SpriteIcon icon={option.icon} />
			{option.label}
		  </Link>
		);
	  })}
	</nav>
  );
}
