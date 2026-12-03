/** Product options offered when linking photos, and the lookup of what the seller typed (port of CatalogAdminController helpers). */
import { normalize } from "./profile.ts";

export interface ProductOption {
  id: number;
  name: string;
  label: string;
}

const ID_PATTERN = /(?<![\p{L}\p{N}_])ID\s*(\d+)(?![\p{L}\p{N}_])/iu;
const LABEL_COLLATOR = new Intl.Collator("pt-BR", { sensitivity: "accent" });

/** Perfumes shown on the site, labeled "Name — Brand" (plus the ID when two labels are the same), sorted by label. */
export function getProducts(perfumes: readonly { id: number; name: string; brand: string }[]): ProductOption[] {
  const options = perfumes.map((perfume) => ({
	id: perfume.id,
	name: perfume.name,
	label: perfume.brand.trim().length === 0 ? perfume.name : `${perfume.name} — ${perfume.brand}`,
  }));

  const counts = new Map<string, number>();
  for (const option of options) {
	const key = productKey(option.label);
	counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return options
	.map((option) => (counts.get(productKey(option.label))! > 1 ? { ...option, label: `${option.label} (ID ${option.id})` } : option))
	.sort((first, second) => LABEL_COLLATOR.compare(first.label, second.label));
}

/** Accepts the label from the list, the perfume name alone when only one perfume has it, or "ID 12". */
export function findProduct(products: readonly ProductOption[], text: string): number | null {
  const key = productKey(text);
  const byLabel = products.find((product) => productKey(product.label) === key);
  if (byLabel !== undefined) {
	return byLabel.id;
  }

  const byName = products.filter((product) => productKey(product.name) === key).slice(0, 2);
  if (byName.length === 1) {
	return byName[0].id;
  }

  const match = ID_PATTERN.exec(text);
  if (match === null) {
	return null;
  }

  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

export function describeProduct(products: readonly ProductOption[], perfumeId: number): string {
  return products.find((product) => product.id === perfumeId)?.label ?? `ID ${perfumeId} (fora do catálogo publicado)`;
}

/** Case, accents, dash style and repeated spaces do not matter when matching what was typed. */
export function productKey(text: string): string {
  return normalize(text).replaceAll("—", "-").replaceAll("–", "-").split(" ").filter((part) => part.length > 0).join(" ");
}
