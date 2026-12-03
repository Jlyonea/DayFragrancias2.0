import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ProductCombobox } from './ProductCombobox';

const products = ['Sauvage — Dior', 'Bleu de Chanel — Chanel', 'Ápice — Natura', 'Dior Homme — Dior'];

function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
	<>
	  <ProductCombobox value={value} products={products} onChange={setValue} />
	  <output data-testid="value">{value}</output>
	</>
  );
}

function optionNames(): string[] {
  return screen.queryAllByRole('option').map((option) => option.textContent ?? '');
}

describe('ProductCombobox', () => {
  it('opens on focus with every product and filters while typing', async () => {
	const user = userEvent.setup();
	render(<Harness />);
	const input = screen.getByRole('combobox');

	await user.click(input);
	expect(input.getAttribute('aria-expanded')).toBe('true');
	expect(optionNames()).toEqual(products);

	await user.type(input, 'apice');
	expect(optionNames()).toEqual(['Ápice — Natura']);

	await user.clear(input);
	await user.type(input, 'xyz');
	expect(optionNames()).toEqual([]);
	expect(screen.getByText('Nenhum produto encontrado.')).toBeTruthy();
	expect(screen.getByTestId('value').textContent).toBe('xyz');
  });

  it('chooses with the keyboard and closes with Escape', async () => {
	const user = userEvent.setup();
	render(<Harness />);
	const input = screen.getByRole('combobox');

	await user.type(input, 'dior');
	expect(optionNames()).toEqual(['Dior Homme — Dior', 'Sauvage — Dior']);

	await user.keyboard('{ArrowDown}{ArrowDown}');
	expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1].id);

	await user.keyboard('{Enter}');
	expect(screen.getByTestId('value').textContent).toBe('Sauvage — Dior');
	expect(input.getAttribute('aria-expanded')).toBe('false');

	await user.keyboard('{ArrowDown}');
	expect(input.getAttribute('aria-expanded')).toBe('true');
	await user.keyboard('{Escape}');
	expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('chooses with the mouse and marks the current product', async () => {
	const user = userEvent.setup();
	render(<Harness initial="sauvage - dior" />);

	await user.click(screen.getByRole('combobox'));
	const sauvage = screen.getByRole('option', { name: 'Sauvage — Dior' });
	expect(sauvage.getAttribute('aria-selected')).toBe('true');

	await user.click(screen.getByRole('option', { name: 'Sauvage — Dior' }));
	expect(screen.getByTestId('value').textContent).toBe('Sauvage — Dior');
  });
});
