/**
 * Reads the "Perfumes" and "Tamanhos" tabs of an uploaded .xlsx file (or one .csv file) into catalog records (port of
 * CatalogSpreadsheetReader.cs). Rows with problems are skipped and reported as warnings; image cells keep the typed text and are
 * resolved when the catalog is loaded, so photos uploaded later show up. A photo linked to the perfume in Catálogo > Fotos wins over
 * the cell, so the cell is not checked then.
 */
import { CsvRow, CsvTable, normalizeHeader, parseCsvRecords } from "./csv.ts";
import { ImageResolver, isWebLink } from "./images.ts";
import type { PhotoLibrary } from "./photos.ts";
import { normalize, SEASONS, TIMES_OF_DAY } from "./profile.ts";
import type { PerfumeRecord, SizeRecord } from "./records.ts";
import { parseDecimalText, parseGender, parseList, parseYesNo, roundMoney, tryParseInt } from "./sheet-values.ts";
import { InvalidSpreadsheetError, readXlsxTables } from "./xlsx.ts";

export const MAX_WARNINGS = 60;
const PERFUMES_TAB = "Perfumes";
const SIZES_TAB = "Tamanhos";
const ALL_KEYWORDS = new Set(["todas", "todos", "ambos", "qualquer"]);

export interface CatalogReadResult {
  perfumes: PerfumeRecord[];
  warnings: string[];
  error: string | null;
}

interface Tables {
  perfumes: CsvTable;
  sizes: CsvTable;
  perfumesLabel: string;
  sizesLabel: string;
}

export function readCatalogXlsx(data: Uint8Array, fileName: string, photos: PhotoLibrary): CatalogReadResult {
  let tables: Map<string, CsvTable>;
  try {
	tables = readXlsxTables(data, fileName, PERFUMES_TAB, SIZES_TAB);
  } catch (error) {
	if (error instanceof InvalidSpreadsheetError) {
	  return failure(error.message, []);
	}

	throw error;
  }

  return read(
	{ perfumes: tables.get(PERFUMES_TAB)!, sizes: tables.get(SIZES_TAB)!, perfumesLabel: "Perfumes", sizesLabel: "Tamanhos" },
	photos,
  );
}

/**
 * A .csv file holds one table, so both tabs come from it: each row is one size ("ID", "Tamanho", "Preço", "Estoque") and the perfume
 * columns are read from the first row of each ID that has a "Nome" (later rows of the same perfume may leave them blank).
 */
export function readCatalogCsv(text: string, photos: PhotoLibrary): CatalogReadResult {
  const records = parseCsvRecords(text);
  const header = records[0] ?? [];
  const idColumn = header.findIndex((cell) => normalizeHeader(cell) === "id");
  const nameColumn = header.findIndex((cell) => normalizeHeader(cell) === "nome");
  const seen = new Set<string>();
  const perfumeRecords: (string[] | undefined)[] = records.map((record, index) => {
	if (index === 0 || idColumn < 0 || nameColumn < 0) {
	  return record;
	}

	const name = (record[nameColumn] ?? "").trim();
	const key = `${(record[idColumn] ?? "").trim()}\u0000${normalize(name)}`;
	if (name.length === 0 || seen.has(key)) {
	  return undefined;
	}

	seen.add(key);
	return record;
  });

  return read(
	{ perfumes: CsvTable.fromRecords(perfumeRecords), sizes: CsvTable.fromRecords(records), perfumesLabel: "Linha", sizesLabel: "Linha" },
	photos,
  );
}

/** CSV bytes as text: UTF-8 (with or without BOM) or, when that fails, Windows-1252 (Excel "CSV (separado por vírgulas)"). */
export function decodeCsv(data: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

function read(tables: Tables, photos: PhotoLibrary): CatalogReadResult {
  const warnings: string[] = [];
  const isCsv = tables.perfumesLabel === "Linha";
  if (!tables.perfumes.hasColumn("Nome") || !tables.perfumes.hasColumn("ID")) {
	return failure(
	  isCsv
		? 'O arquivo CSV não tem as colunas "ID" e "Nome". Use os cabeçalhos da planilha modelo.'
		: 'A aba Perfumes não tem as colunas "ID" e "Nome". Use a planilha modelo sem renomear os cabeçalhos.',
	  warnings,
	);
  }

  if (!tables.sizes.hasColumn("Tamanho") || !tables.sizes.hasColumn("Preço")) {
	return failure(
	  isCsv
		? 'O arquivo CSV não tem as colunas "Tamanho" e "Preço". Use os cabeçalhos da planilha modelo.'
		: 'A aba Tamanhos não tem as colunas "Tamanho" e "Preço". Use a planilha modelo sem renomear os cabeçalhos.',
	  warnings,
	);
  }

  const resolver = new ImageResolver(photos);
  const sizesByPerfume = readSizes(tables.sizes, tables.sizesLabel, warnings);
  const records: PerfumeRecord[] = [];
  const seenIds = new Set<number>();
  for (const row of tables.perfumes.rows) {
	const record = readPerfume(row, tables.perfumesLabel, sizesByPerfume, seenIds, warnings, photos, resolver);
	if (record !== null) {
	  records.push(record);
	}
  }

  for (const orphanId of sizesByPerfume.keys()) {
	if (!seenIds.has(orphanId)) {
	  addWarning(
		warnings,
		isCsv
		  ? `O ID de perfume ${orphanId} tem tamanhos, mas nenhuma linha com "Nome".`
		  : `Tamanhos: o ID de perfume ${orphanId} não existe na aba Perfumes.`,
	  );
	}
  }

  return records.length === 0
	? failure("Nenhum perfume válido foi encontrado na planilha.", warnings)
	: { perfumes: records, warnings, error: null };
}

function readSizes(table: CsvTable, label: string, warnings: string[]): Map<number, SizeRecord[]> {
  const sizes = new Map<number, SizeRecord[]>();
  for (const row of table.rows) {
	const where = `${label}, linha ${row.sheetRow}`;
	const perfumeId = tryParseInt(row.get("ID perfume", "ID do perfume", "ID"));
	if (perfumeId === null || perfumeId <= 0) {
	  addWarning(warnings, `${where}: "ID perfume" inválido.`);
	  continue;
	}

	const sizeLabel = row.get("Tamanho");
	if (sizeLabel.length === 0) {
	  addWarning(warnings, `${where}: "Tamanho" vazio.`);
	  continue;
	}

	const priceText = parseDecimalText(row.get("Preço", "Preco", "Valor"));
	// Rounded first: a price that rounds to 0,00 would be hidden on the site (and is refused by the database).
	const price = priceText === null ? 0 : roundMoney(priceText);
	if (price <= 0) {
	  addWarning(warnings, `${where}: "Preço" inválido.`);
	  continue;
	}

	const stockText = row.get("Estoque", "Quantidade");
	let stock = 0;
	if (stockText.length > 0) {
	  const parsed = tryParseInt(stockText);
	  if (parsed === null) {
		addWarning(warnings, `${where}: "Estoque" inválido; considerado 0.`);
	  } else {
		stock = parsed;
	  }
	}

	let list = sizes.get(perfumeId);
	if (list === undefined) {
	  list = [];
	  sizes.set(perfumeId, list);
	}

	list.push({ label: sizeLabel, price, stock: Math.max(0, stock) });
  }

  return sizes;
}

function readPerfume(
  row: CsvRow,
  label: string,
  sizesByPerfume: Map<number, SizeRecord[]>,
  seenIds: Set<number>,
  warnings: string[],
  photos: PhotoLibrary,
  resolver: ImageResolver,
): PerfumeRecord | null {
  const where = `${label}, linha ${row.sheetRow}`;
  if (!parseYesNo(row.get("Ativo", "Ativo no site"), true)) {
	const hiddenId = tryParseInt(row.get("ID"));
	if (hiddenId !== null) {
	  seenIds.add(hiddenId);
	}

	return null;
  }

  const id = tryParseInt(row.get("ID"));
  if (id === null || id <= 0) {
	addWarning(warnings, `${where}: "ID" inválido (use um número inteiro maior que zero).`);
	return null;
  }

  if (seenIds.has(id)) {
	addWarning(warnings, `${where}: ID ${id} repetido; linha ignorada.`);
	return null;
  }

  seenIds.add(id);
  const name = row.get("Nome");
  if (name.length === 0) {
	addWarning(warnings, `${where}: "Nome" vazio.`);
	return null;
  }

  const gender = parseGender(row.get("Gênero", "Genero"));
  if (gender === null) {
	addWarning(warnings, `${where} (${name}): "Gênero" deve ser Masculino, Feminino ou Unissex.`);
	return null;
  }

  const sizes = sizesByPerfume.get(id);
  if (sizes === undefined || sizes.length === 0) {
	const source = label === "Linha" ? "" : " na aba Tamanhos";
	addWarning(warnings, `${where} (${name}): nenhum tamanho válido${source} para o ID ${id}.`);
	return null;
  }

  const bottleImage = row.get("Imagem frasco", "Imagem");
  const bottleLinked = photos.findLinkedPhoto(id, "Bottle") !== null;
  if (!bottleLinked && bottleImage.length === 0) {
	addWarning(
	  warnings,
	  `${where} (${name}): sem imagem do frasco; usando a ilustração padrão (associe uma foto em Catálogo > Fotos).`,
	);
  } else if (!bottleLinked) {
	checkImage(bottleImage, `${where} (${name}), imagem do frasco`, warnings, resolver);
  }

  const boxImage = row.get("Imagem caixa");
  if (boxImage.length > 0 && photos.findLinkedPhoto(id, "Box") === null) {
	checkImage(boxImage, `${where} (${name}), imagem da caixa`, warnings, resolver);
  }

  return {
	id,
	name,
	brand: row.get("Marca"),
	gender,
	isFeatured: parseYesNo(row.get("Destaque"), false),
	olfactoryFamily: row.get("Família olfativa", "Familia olfativa", "Família"),
	description: row.get("Descrição", "Descricao"),
	concentration: row.get("Concentração", "Concentracao"),
	longevity: row.get("Fixação", "Fixacao", "Duração"),
	projection: row.get("Projeção", "Projecao"),
	seasons: toCanonical(row.get("Estações", "Estacoes"), SEASONS, `${where} (${name}), Estações`, warnings),
	timesOfDay: toCanonical(
	  row.get("Períodos", "Periodos", "Período do dia"),
	  TIMES_OF_DAY,
	  `${where} (${name}), Períodos`,
	  warnings,
	),
	bottleImagePath: bottleImage.length === 0 ? null : bottleImage,
	boxImagePath: boxImage.length === 0 ? null : boxImage,
	topNotes: parseList(row.get("Notas de topo", "Notas de saída")),
	heartNotes: parseList(row.get("Notas de coração", "Notas de coracao", "Notas de corpo")),
	baseNotes: parseList(row.get("Notas de fundo", "Notas de base")),
	occasions: parseList(row.get("Ocasiões", "Ocasioes")),
	sizes,
  };
}

/** Web links are not checked (the visitor's browser loads them); file names must match an uploaded photo or a sample image. */
function checkImage(cell: string, where: string, warnings: string[], resolver: ImageResolver): void {
  if (!isWebLink(cell) && resolver.resolve(cell) === null) {
	addWarning(
	  warnings,
	  `${where}: a foto "${cell}" ainda não foi enviada em Catálogo > Fotos; até lá aparece a ilustração padrão.`,
	);
  }
}

function toCanonical(cell: string, options: readonly string[], where: string, warnings: string[]): string[] {
  const values = parseList(cell);
  if (values.some((value) => ALL_KEYWORDS.has(normalize(value)))) {
	return [...options];
  }

  const result: string[] = [];
  for (const value of values) {
	const option = options.find((candidate) => normalize(candidate) === normalize(value));
	if (option === undefined) {
	  addWarning(warnings, `${where}: "${value}" não reconhecido (use ${options.join(", ")}).`);
	} else if (!result.includes(option)) {
	  result.push(option);
	}
  }

  return result;
}

function addWarning(warnings: string[], message: string): void {
  if (warnings.length < MAX_WARNINGS) {
	warnings.push(message);
  }
}

function failure(error: string, warnings: string[]): CatalogReadResult {
  return { perfumes: [], warnings, error };
}
