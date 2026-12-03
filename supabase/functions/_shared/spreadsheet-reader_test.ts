import assert from "node:assert/strict";
import { decodeCsv, MAX_WARNINGS, readCatalogCsv, readCatalogXlsx } from "./spreadsheet-reader.ts";
import { buildXlsx, photoLibrary, type TestCell } from "./testing.ts";
import { strToU8, zipSync } from "fflate";
import { MAX_ENTRY_BYTES } from "./xlsx.ts";

const PERFUMES_HEADER: TestCell[] = [
  "ID",
  "Nome",
  "Marca",
  "Gênero",
  "Destaque",
  "Ativo no site",
  "Família olfativa",
  "Descrição",
  "Estações",
  "Períodos",
  "Notas de topo",
  "Ocasiões",
  "Imagem frasco",
  "Imagem caixa",
];
const SIZES_HEADER: TestCell[] = ["ID perfume", "Tamanho", "Preço", "Estoque"];

function catalogXlsx(perfumes: TestCell[][], sizes: TestCell[][], inlineStrings = false): Uint8Array {
  return buildXlsx({ Perfumes: [PERFUMES_HEADER, ...perfumes], Tamanhos: [SIZES_HEADER, ...sizes] }, { inlineStrings });
}

Deno.test("xlsx reader applies the catalog rules and reports warnings", () => {
  const data = catalogXlsx(
	[
	  [1, "Sauvage", "Dior", "Masculino", "Sim", "", "Aromático", "Fresco", "todas", "Noite; dia", "Bergamota, Pimenta", "Trabalho", "Sauvage.JPG", null],
	  [2, "La Vie", "Lancôme", "F", "", "sim", "", "", "Verão, Chuva", "", "", "", "", "https://example.com/caixa.jpg"],
	  [3, "Oculto", "Marca", "Masculino", "", "Não", "", "", "", "", "", "", "", ""],
	  [2, "Repetido", "Marca", "Feminino", "", "", "", "", "", "", "", "", "", ""],
	  [4, "Sem gênero", "Marca", "Outro", "", "", "", "", "", "", "", "", "", ""],
	  [5, "Sem tamanho", "Marca", "Masculino", "", "", "", "", "", "", "", "", "male-2.svg", "nao-existe.jpg"],
	  ["abc", "ID ruim", "", "", "", "", "", "", "", "", "", "", "", ""],
	],
	[
	  [1, "100 ml", "R$ 1.299,90", 3],
	  [1, "50 ml", 289.9, "muitos"],
	  [2, "30 ml", "289.90", ""],
	  [3, "10 ml", 10, 1],
	  [9, "10 ml", 10, 1],
	  [1, "", 10, 1],
	  [1, "5 ml", "0,001", 1],
	  ["x", "5 ml", 10, 1],
	  [2, "75 ml", "-10", 1],
	  [2, "90 ml", 100, -4],
	],
  );

  const result = readCatalogXlsx(data, "catalogo.xlsx", photoLibrary(["sauvage.jpg"]));
  assert.equal(result.error, null);
  assert.deepEqual(result.perfumes.map((perfume) => perfume.id), [1, 2]);

  const [sauvage, laVie] = result.perfumes;
  assert.equal(sauvage.name, "Sauvage");
  assert.equal(sauvage.gender, "Male");
  assert.equal(sauvage.isFeatured, true);
  assert.equal(sauvage.olfactoryFamily, "Aromático");
  assert.deepEqual(sauvage.seasons, ["Primavera", "Verão", "Outono", "Inverno"]);
  assert.deepEqual(sauvage.timesOfDay, ["Noite", "Dia"]);
  assert.deepEqual(sauvage.topNotes, ["Bergamota", "Pimenta"]);
  assert.deepEqual(sauvage.occasions, ["Trabalho"]);
  assert.equal(sauvage.bottleImagePath, "Sauvage.JPG");
  assert.equal(sauvage.boxImagePath, null);
  assert.deepEqual(sauvage.sizes, [{ label: "100 ml", price: 1299.9, stock: 3 }, { label: "50 ml", price: 289.9, stock: 0 }]);

  assert.equal(laVie.gender, "Female");
  assert.equal(laVie.isFeatured, false);
  assert.deepEqual(laVie.seasons, ["Verão"]);
  assert.deepEqual(laVie.sizes, [{ label: "30 ml", price: 289.9, stock: 0 }, { label: "90 ml", price: 100, stock: 0 }]);

  assert.deepEqual(result.warnings, [
	'Tamanhos, linha 3: "Estoque" inválido; considerado 0.',
	'Tamanhos, linha 7: "Tamanho" vazio.',
	'Tamanhos, linha 8: "Preço" inválido.',
	'Tamanhos, linha 9: "ID perfume" inválido.',
	'Tamanhos, linha 10: "Preço" inválido.',
	"Perfumes, linha 3 (La Vie): sem imagem do frasco; usando a ilustração padrão (associe uma foto em Catálogo > Fotos).",
	'Perfumes, linha 3 (La Vie), Estações: "Chuva" não reconhecido (use Primavera, Verão, Outono, Inverno).',
	"Perfumes, linha 5: ID 2 repetido; linha ignorada.",
	'Perfumes, linha 6 (Sem gênero): "Gênero" deve ser Masculino, Feminino ou Unissex.',
	"Perfumes, linha 7 (Sem tamanho): nenhum tamanho válido na aba Tamanhos para o ID 5.",
	'Perfumes, linha 8: "ID" inválido (use um número inteiro maior que zero).',
	"Tamanhos: o ID de perfume 9 não existe na aba Perfumes.",
  ]);
});

Deno.test("xlsx reader checks image cells unless a photo is linked", () => {
  const data = catalogXlsx(
	[
	  [1, "Um", "", "M", "", "", "", "", "", "", "", "", "", "caixa-faltando.png"],
	  [2, "Dois", "", "M", "", "", "", "", "", "", "", "", "frasco-faltando.jpg", ""],
	  [3, "Três", "", "M", "", "", "", "", "", "", "", "", "~/images/perfumes/male-3.svg", ""],
	],
	[[1, "10 ml", 10, 1], [2, "10 ml", 10, 1], [3, "10 ml", 10, 1]],
	true,
  );
  const links = [{ photo: "um.jpg", perfumeId: 1, slot: "Bottle" as const }];
  const result = readCatalogXlsx(data, "c.xlsx", photoLibrary(["um.jpg"], links));
  assert.equal(result.error, null);
  assert.deepEqual(result.warnings, [
	'Perfumes, linha 2 (Um), imagem da caixa: a foto "caixa-faltando.png" ainda não foi enviada em Catálogo > Fotos; até lá aparece a ilustração padrão.',
	'Perfumes, linha 3 (Dois), imagem do frasco: a foto "frasco-faltando.jpg" ainda não foi enviada em Catálogo > Fotos; até lá aparece a ilustração padrão.',
  ]);

  const linkedBox = readCatalogXlsx(
	data,
	"c.xlsx",
	photoLibrary(["um.jpg", "cx.jpg"], [...links, { photo: "cx.jpg", perfumeId: 1, slot: "Box" }]),
  );
  assert.equal(linkedBox.warnings.length, 1);
});

Deno.test("xlsx reader: a boolean FALSE in Ativo hides the perfume", () => {
  const data = catalogXlsx(
	[[{ inline: "7" }, { inline: "Inline" }, "Marca", "Feminino", true, false, "", "", "", "", "", "", "female-2.svg", ""]],
	[[7, "50 ml", 199.5, 2]],
  );
  const result = readCatalogXlsx(data, "c.xlsx", photoLibrary());
  assert.equal(result.error, "Nenhum perfume válido foi encontrado na planilha.");
  assert.deepEqual(result.perfumes, []);
  assert.deepEqual(result.warnings, []);
});

Deno.test("xlsx reader: a boolean TRUE marks the perfume as featured", () => {
  const data = catalogXlsx(
	[[{ inline: "7" }, { inline: "Inline" }, "Marca", "Feminino", true, true, "", "", "", "", "", "", "female-2.svg", ""]],
	[[7, "50 ml", 199.5, 2]],
  );
  const result = readCatalogXlsx(data, "c.xlsx", photoLibrary());
  assert.equal(result.error, null);
  assert.equal(result.perfumes[0].name, "Inline");
  assert.equal(result.perfumes[0].isFeatured, true);
  assert.deepEqual(result.perfumes[0].sizes, [{ label: "50 ml", price: 199.5, stock: 2 }]);
  assert.deepEqual(result.warnings, []);
});

Deno.test("xlsx reader: an inactive perfume alone leaves no valid perfume", () => {
  const data = catalogXlsx([[1, "Oculto", "", "M", "", "não", "", "", "", "", "", "", "", ""]], [[1, "10 ml", 10, 1]]);
  const result = readCatalogXlsx(data, "c.xlsx", photoLibrary());
  assert.equal(result.error, "Nenhum perfume válido foi encontrado na planilha.");
  assert.deepEqual(result.warnings, []);
});

Deno.test("xlsx reader keeps at most 60 warnings", () => {
  const sizes: TestCell[][] = Array.from({ length: 100 }, () => ["x", "10 ml", 10, 1]);
  const data = catalogXlsx([[1, "Um", "", "M", "", "", "", "", "", "", "", "", "male-1.svg", ""]], [[1, "10 ml", 10, 1], ...sizes]);
  const result = readCatalogXlsx(data, "c.xlsx", photoLibrary());
  assert.equal(result.error, null);
  assert.equal(result.warnings.length, MAX_WARNINGS);
});

Deno.test("xlsx reader rejects missing tabs, columns and invalid files", () => {
  const onlyPerfumes = buildXlsx({ Perfumes: [PERFUMES_HEADER] });
  assert.equal(
	readCatalogXlsx(onlyPerfumes, "cat.xlsx", photoLibrary()).error,
	"A aba Tamanhos não foi encontrada no arquivo cat.xlsx.",
  );

  const accentTabs = buildXlsx({ PERFUMES: [["Nome"]], "tamanhos ": [SIZES_HEADER] });
  assert.equal(
	readCatalogXlsx(accentTabs, "cat.xlsx", photoLibrary()).error,
	'A aba Perfumes não tem as colunas "ID" e "Nome". Use a planilha modelo sem renomear os cabeçalhos.',
  );

  const noPrice = buildXlsx({ Perfumes: [PERFUMES_HEADER], Tamanhos: [["ID perfume", "Tamanho"]] });
  assert.equal(
	readCatalogXlsx(noPrice, "cat.xlsx", photoLibrary()).error,
	'A aba Tamanhos não tem as colunas "Tamanho" e "Preço". Use a planilha modelo sem renomear os cabeçalhos.',
  );

  const invalid = 'O arquivo cat.xlsx não é uma planilha .xlsx válida. Salve-o novamente no Excel como "Pasta de Trabalho do Excel (.xlsx)".';
  assert.equal(readCatalogXlsx(strToU8("not a zip"), "cat.xlsx", photoLibrary()).error, invalid);
  assert.equal(readCatalogXlsx(zipSync({ "a.txt": strToU8("x") }), "cat.xlsx", photoLibrary()).error, invalid);
});

Deno.test("xlsx reader refuses entries that expand beyond the limit", () => {
  const big = new Uint8Array(MAX_ENTRY_BYTES + 1);
  const data = zipSync({
	"xl/workbook.xml": strToU8("<workbook/>"),
	"xl/_rels/workbook.xml.rels": strToU8("<Relationships/>"),
	"xl/sharedStrings.xml": [big, { level: 9 }],
  });
  assert.equal(
	readCatalogXlsx(data, "bomba.xlsx", photoLibrary()).error,
	"O arquivo bomba.xlsx é grande demais para uma planilha de catálogo.",
  );
});

Deno.test("the real template spreadsheet parses without errors", () => {
  const data = Deno.readFileSync(new URL("./testdata/planilha-modelo-catalogo.xlsx", import.meta.url));
  const result = readCatalogXlsx(data, "planilha-modelo-catalogo.xlsx", photoLibrary());
  assert.equal(result.error, null, result.warnings.join("\n"));
  assert.ok(result.perfumes.length > 0);
  for (const perfume of result.perfumes) {
	assert.ok(perfume.id > 0);
	assert.ok(perfume.name.length > 0);
	const sizes = perfume.sizes ?? [];
	assert.ok(sizes.length > 0);
	assert.ok(sizes.every((size) => size.price > 0 && size.stock >= 0));
  }
});

Deno.test("csv reader: one row per size, perfume columns from the first named row", () => {
  const text = [
	"ID;Nome;Marca;Gênero;Estações;Imagem frasco;Tamanho;Preço;Estoque",
	'1;Sauvage;Dior;Masculino;Inverno;male-1.svg;100 ml;"R$ 1.299,90";3',
	"1;;;;;;50 ml;289,90;2",
	"2;Sem tamanho;Marca;Masculino;;male-1.svg;;;",
	"3;;;;;;10 ml;10;1",
  ].join("\r\n");
  const result = readCatalogCsv(text, photoLibrary());
  assert.equal(result.error, null);
  assert.equal(result.perfumes.length, 1);
  assert.equal(result.perfumes[0].brand, "Dior");
  assert.deepEqual(result.perfumes[0].seasons, ["Inverno"]);
  assert.deepEqual(result.perfumes[0].sizes, [{ label: "100 ml", price: 1299.9, stock: 3 }, { label: "50 ml", price: 289.9, stock: 2 }]);
  assert.deepEqual(result.warnings, [
	'Linha, linha 4: "Tamanho" vazio.',
	"Linha, linha 4 (Sem tamanho): nenhum tamanho válido para o ID 2.",
	'O ID de perfume 3 tem tamanhos, mas nenhuma linha com "Nome".',
  ]);
});

Deno.test("csv reader reports missing columns", () => {
  assert.equal(
	readCatalogCsv("Nome,Marca\nA,B", photoLibrary()).error,
	'O arquivo CSV não tem as colunas "ID" e "Nome". Use os cabeçalhos da planilha modelo.',
  );
  assert.equal(
	readCatalogCsv("ID,Nome,Tamanho\n1,A,10 ml", photoLibrary()).error,
	'O arquivo CSV não tem as colunas "Tamanho" e "Preço". Use os cabeçalhos da planilha modelo.',
  );
});

Deno.test("decodeCsv falls back to Windows-1252", () => {
  assert.equal(decodeCsv(new Uint8Array([0x47, 0xea, 0x6e, 0x65, 0x72, 0x6f])), "Gênero");
  assert.equal(decodeCsv(new TextEncoder().encode("Gênero")), "Gênero");
});
