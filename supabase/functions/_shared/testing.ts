/** Helpers shared by the tests: a tiny .xlsx builder (fflate + XML strings) and a photo library with fixed URLs. */
import { strToU8, zipSync } from "fflate";
import { PhotoLibrary } from "./photos.ts";
import type { PerfumeRecord, PhotoLink, StoredFile } from "./records.ts";

export type TestCell = string | number | boolean | null | { inline: string };

export interface XlsxOptions {
  /** Stores text cells as inline strings instead of shared strings. */
  inlineStrings?: boolean;
}

const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

export function buildXlsx(sheets: Record<string, TestCell[][]>, options: XlsxOptions = {}): Uint8Array {
  const shared: string[] = [];
  const files: Record<string, Uint8Array> = {};
  const sheetEntries: string[] = [];
  const relationships: string[] = [];

  Object.entries(sheets).forEach(([name, rows], index) => {
	const number = index + 1;
	sheetEntries.push(`<sheet name="${escapeXml(name)}" sheetId="${number}" r:id="rId${number}"/>`);
	relationships.push(
	  `<Relationship Id="rId${number}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${number}.xml"/>`,
	);
	const rowXml = rows.map((row, rowIndex) => {
	  const cells = row.map((value, columnIndex) => cellXml(`${columnName(columnIndex)}${rowIndex + 1}`, value, shared, options))
		.join("");
	  return `<row r="${rowIndex + 1}">${cells}</row>`;
	}).join("");
	files[`xl/worksheets/sheet${number}.xml`] = strToU8(
	  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<worksheet xmlns="${MAIN}"><sheetData>${rowXml}</sheetData></worksheet>`,
	);
  });

  files["[Content_Types].xml"] = strToU8(
	`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>`,
  );
  files["xl/workbook.xml"] = strToU8(
	`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${MAIN}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${
	  sheetEntries.join("")
	}</sheets></workbook>`,
  );
  files["xl/_rels/workbook.xml.rels"] = strToU8(
	`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
	  relationships.join("")
	}</Relationships>`,
  );
  if (shared.length > 0) {
	files["xl/sharedStrings.xml"] = strToU8(
	  `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="${MAIN}">${
		shared.map((text) => `<si><t xml:space="preserve">${escapeXml(text)}</t></si>`).join("")
	  }</sst>`,
	);
  }

  return zipSync(files);
}

function cellXml(reference: string, value: TestCell, shared: string[], options: XlsxOptions): string {
  if (value === null) {
	return "";
  }

  if (typeof value === "number") {
	return `<c r="${reference}"><v>${value}</v></c>`;
  }

  if (typeof value === "boolean") {
	return `<c r="${reference}" t="b"><v>${value ? 1 : 0}</v></c>`;
  }

  if (typeof value === "object" || options.inlineStrings) {
	const text = typeof value === "object" ? value.inline : value;
	return `<c r="${reference}" t="inlineStr"><is><t>${escapeXml(text)}</t></is></c>`;
  }

  let index = shared.indexOf(value);
  if (index < 0) {
	index = shared.push(value) - 1;
  }

  return `<c r="${reference}" t="s"><v>${index}</v></c>`;
}

function columnName(index: number): string {
  let name = "";
  for (let number = index + 1; number > 0; number = Math.floor((number - 1) / 26)) {
	name = String.fromCharCode(65 + ((number - 1) % 26)) + name;
  }

  return name;
}

function escapeXml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export const TEST_PHOTO_BASE = "https://cdn.test/photos/";
export const TEST_PHOTO_DATE = new Date("2025-01-02T03:04:05Z");
export const TEST_PHOTO_VERSION = Math.floor(TEST_PHOTO_DATE.getTime() / 1000);

export function photoLibrary(names: string[] = [], links: PhotoLink[] = []): PhotoLibrary {
  const files: StoredFile[] = names.map((name) => ({ name, size: 1000, updatedAt: TEST_PHOTO_DATE }));
  return new PhotoLibrary(files, links, (name) => TEST_PHOTO_BASE + encodeURIComponent(name));
}

/** Catalog record with sensible defaults (one 100 ml size), overridden by the given fields. */
export function perfumeRecord(overrides: Partial<PerfumeRecord> = {}): PerfumeRecord {
  return {
    id: 1,
    name: "Perfume",
    brand: "Marca",
    gender: "Male",
    isFeatured: false,
    olfactoryFamily: "Amadeirado",
    description: "Descrição",
    concentration: "Eau de Parfum",
    longevity: "Alta",
    projection: "Moderada",
    seasons: ["Inverno"],
    timesOfDay: ["Noite"],
    bottleImagePath: null,
    boxImagePath: null,
    topNotes: ["Bergamota"],
    heartNotes: ["Lavanda"],
    baseNotes: ["Âmbar"],
    occasions: ["Trabalho"],
    sizes: [{ label: "100 ml", price: 289.9, stock: 2 }],
    ...overrides,
  };
}
