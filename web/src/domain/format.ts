/** Lowercase, trimmed, without diacritics (PerfumeProfile.Normalize / catalog.js normalize). */
export function normalize(value: string | null | undefined): string {
  if (!value || !value.trim()) {
	return '';
  }

  return value
	.trim()
	.toLowerCase()
	.normalize('NFD')
	.replace(/[\u0300-\u036f]/g, '')
	.normalize('NFC');
}

const priceFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** "R$ 1.299,90" (Intl uses a non-breaking space after the symbol; a plain space keeps messages readable). */
export function formatPrice(value: number): string {
  return priceFormatter.format(value).replace(/\u00a0/g, ' ');
}

export function digitsOnly(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

/** "+55 (11) 98765-4321" for Brazilian numbers; anything else is shown as raw digits. */
export function formatPhone(phone: string | null | undefined): string {
  const digits = digitsOnly(phone);
  if (digits.length === 13 && digits.startsWith('55')) {
	return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }

  if (digits.length === 12 && digits.startsWith('55')) {
	return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }

  return digits;
}

export function instagramHandle(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/^@+/, '');
}

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

/** "dd/MM/yyyy HH:mm" in local time; empty when the date is invalid. */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) {
	return '';
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
	return '';
  }

  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatUnits(stock: number): string {
  return `${stock} un.`;
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
