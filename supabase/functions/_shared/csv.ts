/** One spreadsheet tab whose first row holds the headers, matched ignoring case and accents (port of CsvTable.cs). */
import { normalize } from "./profile.ts";

const LETTER_OR_DIGIT = /[\p{L}\p{Nd}]/u;

export class CsvRow {
  constructor(
	private readonly columns: ReadonlyMap<string, number>,
	private readonly cells: readonly string[],
	/** Row number as shown in the spreadsheet (the header is row 1). */
	readonly sheetRow: number,
  ) {}

  /** Trimmed value of the first matching column; empty when the column or the cell is missing. */
  get(...names: string[]): string {
	for (const name of names) {
	  const index = this.columns.get(normalizeHeader(name));
	  if (index !== undefined) {
		return index < this.cells.length ? this.cells[index].trim() : "";
	  }
	}

	return "";
  }
}

export class CsvTable {
  private constructor(
	private readonly columns: Map<string, number>,
	/** Data rows that have at least one filled cell. */
	readonly rows: readonly CsvRow[],
  ) {}

  /** Builds the table from rows already split into cells (index 0 = sheet row 1; missing rows are empty). */
  static fromRecords(records: readonly (readonly string[] | undefined)[]): CsvTable {
	const columns = new Map<string, number>();
	const header = records[0] ?? [];
	header.forEach((cell, index) => {
	  const key = normalizeHeader(cell);
	  if (key.length > 0 && !columns.has(key)) {
		columns.set(key, index);
	  }
	});

	const rows: CsvRow[] = [];
	for (let index = 1; index < records.length; index++) {
	  const cells = records[index];
	  if (cells !== undefined && cells.some((cell) => cell.trim().length > 0)) {
		rows.push(new CsvRow(columns, cells, index + 1));
	  }
	}

	return new CsvTable(columns, rows);
  }

  hasColumn(...names: string[]): boolean {
	return names.some((name) => this.columns.has(normalizeHeader(name)));
  }
}

/** Lower case, no accents, any run of symbols or spaces becomes one space ("Preço (R$)" = "preco r"). */
export function normalizeHeader(header: string | null | undefined): string {
  let result = "";
  for (const character of normalize(header)) {
	if (LETTER_OR_DIGIT.test(character)) {
	  result += character;
	} else if (result.length > 0 && !result.endsWith(" ")) {
	  result += " ";
	}
  }

  return result.trimEnd();
}

/**
 * Splits CSV text into records (quotes with "" escapes, CRLF or LF). The delimiter is ";" when the header line has more ";" than
 * "," outside quotes (Excel in Portuguese saves CSV with ";"), otherwise ",".
 */
export function parseCsvRecords(input: string): string[][] {
  const text = input.startsWith("\uFEFF") ? input.substring(1) : input;
  const delimiter = detectDelimiter(text);
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index++) {
	const character = text[index];
	if (inQuotes) {
	  if (character !== '"') {
		field += character;
	  } else if (index + 1 < text.length && text[index + 1] === '"') {
		field += '"';
		index++;
	  } else {
		inQuotes = false;
	  }

	  continue;
	}

	if (character === '"') {
	  inQuotes = true;
	} else if (character === delimiter) {
	  record.push(field);
	  field = "";
	} else if (character === "\n") {
	  record.push(field);
	  field = "";
	  records.push(record);
	  record = [];
	} else if (character !== "\r") {
	  field += character;
	}
  }

  if (field.length > 0 || record.length > 0) {
	record.push(field);
	records.push(record);
  }

  return records;
}

function detectDelimiter(text: string): string {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;
  for (const character of text) {
	if (character === '"') {
	  inQuotes = !inQuotes;
	} else if (!inQuotes && character === "\n") {
	  break;
	} else if (!inQuotes && character === ",") {
	  commas++;
	} else if (!inQuotes && character === ";") {
	  semicolons++;
	}
  }

  return semicolons > commas ? ";" : ",";
}
