/**
 * Compares the catalog the site shows with an uploaded spreadsheet or with the previous version (port of CatalogPublisher.Compare and
 * its helpers).
 */
import type { CatalogChange, Gender, PerfumeRecord, SizeRecord } from "./records.ts";

export const PUBLISHED_MESSAGE = (count: number) => `Catálogo publicado com ${count} perfumes.`;
export const RESTORED_MESSAGE = (count: number) => `Versão anterior restaurada (${count} perfumes).`;
export const DRAFT_EXPIRED_MESSAGE = "A prévia expirou ou já foi publicada. Envie a planilha novamente.";
export const DRAFT_EMPTY_MESSAGE = "A prévia está vazia. Envie a planilha novamente.";
export const NO_PREVIOUS_MESSAGE = "Não há versão anterior para restaurar.";
export const UNDO_OUTDATED_MESSAGE = "O catálogo mudou desde a prévia. Confira as mudanças de novo antes de desfazer.";
export const REMOVED_BY_SPREADSHEET = "Sai do site (removido da planilha ou marcado como inativo).";
export const REMOVED_BY_UNDO = "Sai do site (não existia na versão anterior).";

export function compareCatalogs(
  current: readonly PerfumeRecord[],
  next: readonly PerfumeRecord[],
  removedDetail: string = REMOVED_BY_SPREADSHEET,
): CatalogChange[] {
  const currentById = new Map<number, PerfumeRecord>();
  for (const record of current) {
	if (!currentById.has(record.id)) {
	  currentById.set(record.id, record);
	}
  }

  const nextIds = new Set(next.map((record) => record.id));
  const changes: CatalogChange[] = [];
  for (const record of next) {
	const old = currentById.get(record.id);
	if (old === undefined) {
	  const sizes = (record.sizes ?? []).map((size) => `${size.label} ${formatMoney(size.price)} (estoque ${size.stock})`).join(", ");
	  changes.push({ kind: "Added", id: record.id, name: record.name, details: [sizes] });
	  continue;
	}

	const details = describe(old, record);
	if (details.length > 0) {
	  changes.push({ kind: "Changed", id: record.id, name: record.name, details });
	}
  }

  for (const record of current) {
	if (!nextIds.has(record.id)) {
	  changes.push({
		kind: "Removed",
		id: record.id,
		name: record.name,
		details: [removedDetail],
	  });
	}
  }

  return changes;
}

/** Perfumes of the new spreadsheet that are not added nor changed. */
export function countUnchanged(next: readonly PerfumeRecord[], changes: readonly CatalogChange[]): number {
  return next.length - changes.filter((change) => change.kind !== "Removed").length;
}

function describe(old: PerfumeRecord, next: PerfumeRecord): string[] {
  const details: string[] = [];
  addIfChanged(details, "Nome", old.name, next.name);
  addIfChanged(details, "Marca", old.brand, next.brand);
  if (old.gender !== next.gender) {
	details.push(`Gênero: ${genderLabel(old.gender)} → ${genderLabel(next.gender)}`);
  }

  if (old.isFeatured !== next.isFeatured) {
	details.push(next.isFeatured ? "Passa a ser destaque" : "Deixa de ser destaque");
  }

  const oldSizes = sizesByKey(old.sizes);
  const nextSizes = sizesByKey(next.sizes);
  for (const [key, size] of nextSizes) {
	const oldSize = oldSizes.get(key);
	if (oldSize === undefined) {
	  details.push(`Novo tamanho ${size.label}: ${formatMoney(size.price)}, estoque ${size.stock}`);
	  continue;
	}

	if (oldSize.price !== size.price) {
	  details.push(`${size.label}: preço ${formatMoney(oldSize.price)} → ${formatMoney(size.price)}`);
	}

	if (oldSize.stock !== size.stock) {
	  details.push(`${size.label}: estoque ${oldSize.stock} → ${size.stock}`);
	}
  }

  for (const [key, size] of oldSizes) {
	if (!nextSizes.has(key)) {
	  details.push(`Tamanho ${size.label} removido`);
	}
  }

  if (!sameText(old.bottleImagePath, next.bottleImagePath)) {
	details.push("Imagem do frasco alterada");
  }

  if (!sameText(old.boxImagePath, next.boxImagePath)) {
	details.push("Imagem da caixa alterada");
  }

  const otherFields: string[] = [];
  addFieldName(otherFields, "família olfativa", sameText(old.olfactoryFamily, next.olfactoryFamily));
  addFieldName(otherFields, "descrição", sameText(old.description, next.description));
  addFieldName(otherFields, "concentração", sameText(old.concentration, next.concentration));
  addFieldName(otherFields, "fixação", sameText(old.longevity, next.longevity));
  addFieldName(otherFields, "projeção", sameText(old.projection, next.projection));
  addFieldName(otherFields, "estações", sameList(old.seasons, next.seasons));
  addFieldName(otherFields, "períodos", sameList(old.timesOfDay, next.timesOfDay));
  addFieldName(
	otherFields,
	"notas",
	sameList(old.topNotes, next.topNotes) && sameList(old.heartNotes, next.heartNotes) &&
	  sameList(old.baseNotes, next.baseNotes),
  );
  addFieldName(otherFields, "ocasiões", sameList(old.occasions, next.occasions));
  if (otherFields.length > 0) {
	details.push(`Também mudou: ${otherFields.join(", ")}`);
  }

  return details;
}

function addIfChanged(details: string[], label: string, oldValue: string | null, newValue: string | null): void {
  if (!sameText(oldValue, newValue)) {
	details.push(`${label}: ${display(oldValue)} → ${display(newValue)}`);
  }
}

function addFieldName(fields: string[], name: string, unchanged: boolean): void {
  if (!unchanged) {
	fields.push(name);
  }
}

function sizesByKey(sizes: readonly SizeRecord[] | null): Map<string, SizeRecord> {
  const result = new Map<string, SizeRecord>();
  for (const size of sizes ?? []) {
	const key = size.label.trim().toLowerCase().replaceAll(" ", "");
	if (!result.has(key)) {
	  result.set(key, size);
	}
  }

  return result;
}

function sameText(first: string | null | undefined, second: string | null | undefined): boolean {
  return (first ?? "").trim() === (second ?? "").trim();
}

function sameList(first: readonly string[] | null | undefined, second: readonly string[] | null | undefined): boolean {
  const left = (first ?? []).map((value) => value.trim());
  const right = (second ?? []).map((value) => value.trim());
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function display(value: string | null | undefined): string {
  return value == null || value.trim().length === 0 ? "(vazio)" : value.trim();
}

function genderLabel(gender: Gender): string {
  switch (gender) {
    case "Female":
      return "Feminino";
    case "Unisex":
      return "Unissex";
    default:
      return "Masculino";
  }
}

/** pt-BR currency like .NET "C" ("R$ 1.299,90", with a non-breaking space). */
export function formatMoney(value: number): string {
  const cents = Math.round(Math.abs(value) * 100);
  const integer = Math.floor(cents / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fraction = (cents % 100).toString().padStart(2, "0");
  return `${value < 0 && cents > 0 ? "-" : ""}R$\u00a0${integer},${fraction}`;
}
