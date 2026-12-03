import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { filterProducts, productKey } from '../../domain/productCombobox';

interface ProductComboboxProps {
  value: string;
  products: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
  name?: string;
}

/**
 * Editable product picker (replaces the original <datalist>): free typing is allowed, the list shows the
 * catalog products matching every typed word, and arrows/Enter/Escape work like a native combobox.
 */
export function ProductCombobox({ value, products, onChange, placeholder = 'Digite ou escolha', name }: ProductComboboxProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const options = useMemo(() => filterProducts(products, value), [products, value]);
  const selectedKey = productKey(value);
  const activeId = open && active >= 0 && active < options.length ? `${listId}-${active}` : undefined;

  const scrollToOption = (index: number) => {
	listRef.current?.children[index]?.scrollIntoView?.({ block: 'nearest' });
  };

  const choose = (product: string) => {
	onChange(product);
	setOpen(false);
	setActive(-1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
	switch (event.key) {
	  case 'ArrowDown':
	  case 'ArrowUp': {
		event.preventDefault();
		if (options.length === 0) {
		  setOpen(true);
		  return;
		}

		const step = event.key === 'ArrowDown' ? 1 : -1;
		const next = !open || active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length;
		setOpen(true);
		setActive(next);
		scrollToOption(next);
		return;
	  }
	  case 'Enter':
		if (open && activeId) {
		  event.preventDefault();
		  choose(options[active]);
		}

		return;
	  case 'Escape':
		if (open) {
		  event.preventDefault();
		  setOpen(false);
		  setActive(-1);
		}

		return;
	  default:
		return;
	}
  };

  return (
	<div className="product-combobox">
	  <input
		type="text"
		name={name}
		value={value}
		placeholder={placeholder}
		autoComplete="off"
		role="combobox"
		aria-autocomplete="list"
		aria-expanded={open}
		aria-controls={listId}
		aria-activedescendant={activeId}
		onChange={(event) => {
		  onChange(event.target.value);
		  setOpen(true);
		  setActive(-1);
		}}
		onFocus={() => setOpen(true)}
		onClick={() => setOpen(true)}
		onBlur={() => {
		  setOpen(false);
		  setActive(-1);
		}}
		onKeyDown={onKeyDown}
	  />
	  <ul className="product-combobox-list" id={listId} role="listbox" hidden={!open} ref={listRef}>
		{options.map((product, index) => (
		  <li
			key={product}
			id={`${listId}-${index}`}
			role="option"
			aria-selected={productKey(product) === selectedKey}
			className={`product-combobox-option${index === active ? ' is-active' : ''}`}
			// Keeps the focus in the input so the blur does not close the list before the click.
			onMouseDown={(event) => event.preventDefault()}
			onClick={(event) => {
			  // Inside a <label>, the default action would click the input again and reopen the list.
			  event.preventDefault();
			  choose(product);
			}}
		  >
			{product}
		  </li>
		))}
		{options.length === 0 && (
		  <li className="product-combobox-empty" role="presentation">
			Nenhum produto encontrado.
		  </li>
		)}
	  </ul>
	</div>
  );
}
