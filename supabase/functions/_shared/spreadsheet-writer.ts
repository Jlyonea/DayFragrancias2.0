/**
 * Writes the published catalog into the spreadsheet template (docs/catalogo/planilha-modelo-catalogo.xlsx), so the seller can download
 * it, edit it and upload it again. Only the data rows of the "Perfumes" and "Tamanhos" tabs are replaced; headers, lists, validations,
 * comments and the "Instruções" tab come from the template.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { CATALOG_TEMPLATE_BASE64 } from "./catalog-template.ts";
import type { Gender, PerfumeRecord } from "./records.ts";

export const XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const PERFUMES_SHEET = "xl/worksheets/sheet1.xml";
const SIZES_SHEET = "xl/worksheets/sheet2.xml";
// Blank formatted rows kept after the data, as in the template, so new lines get the lists and the name formula.
const PERFUMES_LAST_ROW = 500;
const SIZES_LAST_ROW = 1000;
const LIST_SEPARATOR = ", ";

// Cell styles of the template (xl/styles.xml): ID, text, size ID, size name formula and price.
const STYLE_ID = 2;
const STYLE_TEXT = 3;
const STYLE_NUMBER = 5;
const STYLE_FORMULA = 6;
const STYLE_PRICE = 7;

const GENDER_LABELS: Record<Gender, string> = { Male: "Masculino", Female: "Feminino", Unisex: "Unissex" };

type Cell = string | number | null;

export function catalogTemplate(): Uint8Array {
  return Uint8Array.from(atob(CATALOG_TEMPLATE_BASE64), (character) => character.charCodeAt(0));
}

export function writeCatalogXlsx(
  records: readonly PerfumeRecord[],
  template: Uint8Array = catalogTemplate(),
): Uint8Array<ArrayBuffer> {
  const files: Record<string, Uint8Array> = { ...unzipSync(template) };
  files[PERFUMES_SHEET] = replaceRows(files[PERFUMES_SHEET], PERFUMES_SHEET, perfumeRows(records), "S");
  files[SIZES_SHEET] = replaceRows(files[SIZES_SHEET], SIZES_SHEET, sizeRows(records), "E");
  // Excel rebuilds the calculation chain; a stale one would point to cells that no longer hold formulas.
  delete files["xl/calcChain.xml"];
  for (const name of Object.keys(files)) {
	if (name.endsWith("/")) {
	  delete files[name];
	}
  }

  // Copied into an ArrayBuffer-backed array, which is what Response accepts as a body.
  return new Uint8Array(zipSync(files, { level: 6 }));
}

/** "catalogo-dayfragrancias-2026-12-03.xlsx", with the date in Brasília time. */
export function spreadsheetFileName(now: Date = new Date()): string {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
  return `catalogo-dayfragrancias-${date}.xlsx`;
}

function perfumeRows(records: readonly PerfumeRecord[]): string[] {
  const rows = records.map((record, index) => {
	const row = index + 2;
	const cells: Cell[] = [
	  record.id,
	  "Sim",
	  record.name,
	  record.brand,
	  GENDER_LABELS[record.gender],
	  record.isFeatured ? "Sim" : "Não",
	  record.olfactoryFamily,
	  record.description,
	  record.concentration,
	  record.longevity,
	  record.projection,
	  joinList(record.seasons),
	  joinList(record.timesOfDay),
	  joinList(record.occasions),
	  joinList(record.topNotes),
	  joinList(record.heartNotes),
	  joinList(record.baseNotes),
	  record.bottleImagePath,
	  record.boxImagePath,
	];
	const xml = cells.map((value, column) => cellXml(row, column, value, column === 0 ? STYLE_ID : STYLE_TEXT)).join("");
	return `<row r="${row}" ht="45" customHeight="1" spans="1:19">${xml}</row>`;
  });

  for (let row = rows.length + 2; row <= PERFUMES_LAST_ROW; row++) {
	const xml = Array.from({ length: 19 }, (_, column) => cellXml(row, column, null, column === 0 ? STYLE_ID : STYLE_TEXT)).join("");
	rows.push(`<row r="${row}" spans="1:19">${xml}</row>`);
  }

  return rows;
}

function sizeRows(records: readonly PerfumeRecord[]): string[] {
  const rows: string[] = [];
  for (const record of records) {
	for (const size of record.sizes ?? []) {
	  const row = rows.length + 2;
	  rows.push(
		`<row r="${row}" spans="1:5">${cellXml(row, 0, record.id, STYLE_NUMBER)}${nameFormula(row, record.name)}${
		  cellXml(row, 2, size.label, null)
		}${cellXml(row, 3, size.price, STYLE_PRICE)}${cellXml(row, 4, size.stock, STYLE_NUMBER)}</row>`,
	  );
	}
  }

  for (let row = rows.length + 2; row <= SIZES_LAST_ROW; row++) {
	rows.push(
	  `<row r="${row}" spans="1:5">${cellXml(row, 0, null, STYLE_NUMBER)}${nameFormula(row, null)}${
		cellXml(row, 3, null, STYLE_PRICE)
	  }${cellXml(row, 4, null, STYLE_NUMBER)}</row>`,
	);
  }

  return rows;
}

/** "Nome do perfume (automático)": looks the name up in the Perfumes tab; the cached value is shown before Excel recalculates. */
function nameFormula(row: number, name: string | null): string {
  const formula = escapeXml(`IF(A${row}="","",IFERROR(VLOOKUP(A${row},Perfumes!$A:$C,3,FALSE),"ID não encontrado"))`);
  const value = name === null ? "" : `<v>${escapeXml(name)}</v>`;
  return `<c r="B${row}" s="${STYLE_FORMULA}"${name === null ? "" : ' t="str"'}><f>${formula}</f>${value}</c>`;
}

function cellXml(row: number, column: number, value: Cell, style: number | null): string {
  const attributes = `r="${columnName(column)}${row}"${style === null ? "" : ` s="${style}"`}`;
  if (value === null || value === "") {
	return style === null ? "" : `<c ${attributes}/>`;
  }

  if (typeof value === "number") {
	return `<c ${attributes}><v>${value}</v></c>`;
  }

  return `<c ${attributes} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function replaceRows(data: Uint8Array | undefined, name: string, rows: string[], lastColumn: string): Uint8Array {
  if (data === undefined) {
	throw new Error(`Template entry ${name} not found.`);
  }

  const xml = strFromU8(data);
  const start = xml.indexOf("<sheetData>");
  const end = xml.indexOf("</sheetData>");
  const headerEnd = xml.indexOf("</row>", start);
  if (start < 0 || end < 0 || headerEnd < 0 || headerEnd > end) {
	throw new Error(`Template entry ${name} has no header row.`);
  }

  const header = xml.slice(start, headerEnd + "</row>".length);
  const updated = xml.slice(0, start) + header + rows.join("") + xml.slice(end);
  return strToU8(updated.replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:${lastColumn}${rows.length + 1}"/>`));
}

function joinList(values: readonly string[] | null): string | null {
  return values === null || values.length === 0 ? null : values.join(LIST_SEPARATOR);
}

function columnName(index: number): string {
  let name = "";
  for (let number = index + 1; number > 0; number = Math.floor((number - 1) / 26)) {
	name = String.fromCharCode(65 + ((number - 1) % 26)) + name;
  }

  return name;
}

/** Escapes XML and drops the control characters XML 1.0 does not allow (Excel refuses the file otherwise). */
function escapeXml(text: string): string {
  return text
	// deno-lint-ignore no-control-regex
	.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
	.replaceAll("&", "&amp;")
	.replaceAll("<", "&lt;")
	.replaceAll(">", "&gt;")
	.replaceAll('"', "&quot;");
}
