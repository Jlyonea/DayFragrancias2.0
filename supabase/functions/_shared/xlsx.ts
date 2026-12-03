/** Minimal reader for the tabs of an uploaded .xlsx file (cell values as last saved), exposed as CsvTable (port of XlsxWorkbook.cs). */
import { unzipSync } from "fflate";
import { CsvTable, normalizeHeader } from "./csv.ts";
import { parseXmlBytes, type XmlElement } from "./xml.ts";

const MAX_COLUMNS = 16384;
const MAX_ROWS = 1048576;

// A real catalog sheet is a few hundred KB uncompressed; the limit stops files crafted to expand into gigabytes.
export const MAX_ENTRY_BYTES = 50 * 1024 * 1024;

const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const DOCUMENT_RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_RELATIONSHIPS = "http://schemas.openxmlformats.org/package/2006/relationships";

/** Problem with the uploaded file; the message is shown to the seller as is. */
export class InvalidSpreadsheetError extends Error {}

/** Reads the requested tabs, matched ignoring case and accents. Throws InvalidSpreadsheetError when the file or a tab cannot be read. */
export function readXlsxTables(data: Uint8Array, fileName: string, ...tabNames: string[]): Map<string, CsvTable> {
  const archive = new ZipArchive(data, fileName);
  const sharedStrings = readSharedStrings(archive);
  const sheetPaths = readSheetPaths(archive);

  const tables = new Map<string, CsvTable>();
  for (const tabName of tabNames) {
	const sheetPath = sheetPaths.get(normalizeHeader(tabName));
	if (sheetPath === undefined || !archive.has(sheetPath)) {
	  throw new InvalidSpreadsheetError(`A aba ${tabName} não foi encontrada no arquivo ${fileName}.`);
	}

	tables.set(tabName, CsvTable.fromRecords(readRows(archive.load(sheetPath), sharedStrings)));
  }

  return tables;
}

class ZipArchive {
  private readonly sizes = new Map<string, number>();

  constructor(private readonly data: Uint8Array, readonly fileName: string) {
	try {
	  unzipSync(data, {
		filter: (file) => {
		  if (!this.sizes.has(file.name)) {
			this.sizes.set(file.name, file.originalSize);
		  }

		  return false;
		},
	  });
	} catch {
	  throw invalidFile(fileName);
	}
  }

  has(name: string): boolean {
	return this.sizes.has(name);
  }

  /** Decompresses and parses one entry (callers check has() first). */
  load(name: string): XmlElement {
	const size = this.sizes.get(name) ?? 0;
	if (size > MAX_ENTRY_BYTES) {
	  throw new InvalidSpreadsheetError(`O arquivo ${this.fileName} é grande demais para uma planilha de catálogo.`);
	}

	try {
	  const files = unzipSync(this.data, { filter: (file) => file.name === name });
	  const content = files[name];
	  if (content === undefined || content.length > MAX_ENTRY_BYTES) {
		throw new Error("Entry not found.");
	  }

	  return parseXmlBytes(content);
	} catch {
	  throw invalidFile(this.fileName);
	}
  }
}

function readSharedStrings(archive: ZipArchive): string[] {
  if (!archive.has("xl/sharedStrings.xml")) {
	return [];
  }

  return archive.load("xl/sharedStrings.xml").elements(MAIN, "si").map(readText);
}

function readSheetPaths(archive: ZipArchive): Map<string, string> {
  if (!archive.has("xl/workbook.xml") || !archive.has("xl/_rels/workbook.xml.rels")) {
	throw invalidFile(archive.fileName);
  }

  const targets = new Map<string, string>();
  for (const relationship of archive.load("xl/_rels/workbook.xml.rels").elements(PACKAGE_RELATIONSHIPS, "Relationship")) {
	const id = relationship.attribute("Id");
	const target = relationship.attribute("Target");
	if (id !== null && target !== null && !targets.has(id)) {
	  targets.set(id, target);
	}
  }

  const paths = new Map<string, string>();
  const sheets = archive.load("xl/workbook.xml").element(MAIN, "sheets")?.elements(MAIN, "sheet") ?? [];
  for (const sheet of sheets) {
	const name = sheet.attribute("name");
	const id = sheet.attribute("id", DOCUMENT_RELATIONSHIPS);
	const target = id === null ? undefined : targets.get(id);
	if (name !== null && target !== undefined) {
	  const key = normalizeHeader(name);
	  if (!paths.has(key)) {
		paths.set(key, target.startsWith("/") ? target.replace(/^\/+/, "") : "xl/" + target);
	  }
	}
  }

  return paths;
}

/** One entry per sheet row (index 0 = row 1), so row numbers in warnings match the spreadsheet. Empty rows stay as holes. */
function readRows(document: XmlElement, sharedStrings: string[]): (string[] | undefined)[] {
  const records: (string[] | undefined)[] = [];
  const sheetData = document.element(MAIN, "sheetData");
  if (sheetData === null) {
    return records;
  }

  for (const row of sheetData.elements(MAIN, "row")) {
	const values: [number, string][] = [];
	let nextColumn = 0;
	for (const cell of row.elements(MAIN, "c")) {
	  const column = getColumnIndex(cell.attribute("r")) ?? nextColumn;
	  nextColumn = column + 1;
	  const value = readCellValue(cell, sharedStrings);
	  if (value.length > 0 && column < MAX_COLUMNS) {
		values.push([column, value]);
	  }
	}

	// Rows that only carry formatting are skipped without allocating anything.
	if (values.length === 0) {
	  continue;
	}

	const number = parseRowNumber(row.attribute("r"));
	const rowIndex = number !== null && number > 0 ? number - 1 : records.length;
	if (rowIndex >= MAX_ROWS) {
	  continue;
	}

	if (records.length <= rowIndex) {
	  records.length = rowIndex + 1;
	}

	const cells = records[rowIndex] ?? (records[rowIndex] = []);
	for (const [column, value] of values) {
	  while (cells.length <= column) {
		cells.push("");
	  }

	  cells[column] = value;
	}
  }

  return records;
}

function readCellValue(cell: XmlElement, sharedStrings: string[]): string {
  const raw = cell.element(MAIN, "v")?.value ?? null;
  switch (cell.attribute("t")) {
	case "s": {
	  const index = raw !== null && /^\s*[+-]?\d+\s*$/.test(raw) ? Number(raw.trim()) : -1;
	  return index >= 0 && index < sharedStrings.length ? sharedStrings[index] : "";
	}
	case "inlineStr": {
	  const inline = cell.element(MAIN, "is");
	  return inline === null ? "" : readText(inline);
	}
	case "b":
	  return raw === "1" ? "TRUE" : raw === "0" ? "FALSE" : "";
	case "e":
	  return "";
	case "str":
	case "d":
	  return raw ?? "";
	default:
	  return formatNumber(raw);
  }
}

/** Numbers use a decimal comma ("289,9") so the value parser never mistakes a decimal point for a thousands separator. */
export function formatNumber(raw: string | null): string {
  if (raw === null || !/^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(raw)) {
	return raw ?? "";
  }

  const number = Number(raw.trim());
  if (!Number.isFinite(number)) {
	return raw;
  }

  let text = Math.abs(number) < 1e21 ? number.toFixed(10) : String(number);
  if (text.includes(".") && !text.includes("e")) {
	text = text.replace(/0+$/, "").replace(/\.$/, "");
  }

  return text.replace(".", ",");
}

/** Text of a shared or inline string, joining rich-text runs and ignoring phonetic hints. */
function readText(element: XmlElement): string {
  let text = "";
  for (const child of element.children) {
	if (typeof child === "string" || (child.ns === MAIN && child.local === "rPh")) {
	  continue;
	}

	text += child.ns === MAIN && child.local === "t" ? child.value : readText(child);
  }

  return text;
}

function getColumnIndex(reference: string | null): number | null {
  if (reference === null || reference.length === 0) {
	return null;
  }

  let index = 0;
  let letters = 0;
  for (const character of reference) {
	const upper = character.toUpperCase();
	if (upper < "A" || upper > "Z" || upper.length !== 1) {
	  break;
	}

	index = index * 26 + (upper.charCodeAt(0) - 64);
	letters++;
  }

  return letters === 0 ? null : index - 1;
}

function parseRowNumber(value: string | null): number | null {
  return value !== null && /^\s*\d+\s*$/.test(value) ? Number(value.trim()) : null;
}

function invalidFile(fileName: string): InvalidSpreadsheetError {
  return new InvalidSpreadsheetError(
	`O arquivo ${fileName} não é uma planilha .xlsx válida. Salve-o novamente no Excel como "Pasta de Trabalho do Excel (.xlsx)".`,
  );
}
