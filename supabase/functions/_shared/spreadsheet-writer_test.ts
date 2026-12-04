import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { readCatalogXlsx } from "./spreadsheet-reader.ts";
import { catalogTemplate, spreadsheetFileName, writeCatalogXlsx } from "./spreadsheet-writer.ts";
import { perfumeRecord, photoLibrary } from "./testing.ts";

const RECORDS = [
  perfumeRecord({
	id: 3,
	name: "Yara Elixir",
	brand: "Lattafa",
	gender: "Female",
	isFeatured: true,
	description: 'Doce & frutado, com "toque" <cremoso>.\nSegunda linha.',
	seasons: ["Primavera", "Verão"],
	timesOfDay: ["Dia", "Noite"],
	bottleImagePath: "yara-elixir.png",
	boxImagePath: "https://cdn.test/yara-caixa.png",
	topNotes: ["Frutas vermelhas", "Pera"],
	occasions: [],
	sizes: [{ label: "Frasco 100 ml", price: 289.9, stock: 4 }, { label: "Decant 5 ml", price: 39, stock: 0 }],
  }),
  perfumeRecord({
    id: 9,
    name: "Vanilla Voyage",
    brand: "Maison Asrar",
    gender: "Unisex",
    seasons: [],
    timesOfDay: [],
    bottleImagePath: "https://cdn.test/vanilla.png",
  }),
];

function sheets(data: Uint8Array): Record<string, string> {
  const files = unzipSync(data);
  return Object.fromEntries(Object.entries(files).map(([name, content]) => [name, strFromU8(content)]));
}

Deno.test("catalogTemplate is the model spreadsheet in docs (regenerate with supabase/scripts/embed-catalog-template.ts)", () => {
  const docs = Deno.readFileSync(new URL("../../../docs/catalogo/planilha-modelo-catalogo.xlsx", import.meta.url));
  assert.deepEqual(catalogTemplate(), docs);
});

Deno.test("writeCatalogXlsx output is read back as the same catalog", () => {
  const result = readCatalogXlsx(writeCatalogXlsx(RECORDS), "catalogo.xlsx", photoLibrary(["yara-elixir.png"]));
  assert.equal(result.error, null);
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(result.perfumes, RECORDS);
});

Deno.test("writeCatalogXlsx replaces the template samples and keeps lists, validations and blank formatted rows", () => {
  const files = sheets(writeCatalogXlsx(RECORDS));
  const perfumes = files["xl/worksheets/sheet1.xml"];
  const sizes = files["xl/worksheets/sheet2.xml"];

  assert.doesNotMatch(perfumes, /<v>20<\/v>/, "template sample rows must be gone");
  assert.match(perfumes, /<dimension ref="A1:S500"\/>/);
  assert.match(perfumes, /<c r="E3" s="3" t="inlineStr"><is><t xml:space="preserve">Unissex<\/t><\/is><\/c>/);
  assert.match(perfumes, /<c r="S500" s="3"\/><\/row><\/sheetData><dataValidations/);
  assert.match(sizes, /<c r="B3" s="6" t="str"><f>IF\(A3=&quot;&quot;.*?<\/f><v>Yara Elixir<\/v><\/c>/);
  assert.match(sizes, /<c r="D3" s="7"><v>39<\/v><\/c>/);
  assert.match(sizes, /<row r="1000" spans="1:5"><c r="A1000" s="5"\/><c r="B1000" s="6"><f>/);
  assert.match(sizes, /<dimension ref="A1:E1000"\/>/);
  assert.match(files["xl/workbook.xml"], /<definedName name="Lista_Genero">Listas!\$B\$2:\$B\$4<\/definedName>/);
  assert.ok(files["xl/worksheets/sheet4.xml"] !== undefined, "Instruções tab kept");
  assert.ok(files["xl/comments1.xml"] !== undefined, "header comments kept");
});

Deno.test("writeCatalogXlsx grows the tabs when the catalog has more rows than the template", () => {
  const many = Array.from({ length: 600 }, (_, index) => perfumeRecord({ id: index + 1, name: `Perfume ${index + 1}` }));
  const files = sheets(writeCatalogXlsx(many));
  assert.match(files["xl/worksheets/sheet1.xml"], /<dimension ref="A1:S601"\/>/);
  assert.match(files["xl/worksheets/sheet2.xml"], /<dimension ref="A1:E1000"\/>/);
});

Deno.test("spreadsheetFileName uses the Brasília date", () => {
  assert.equal(spreadsheetFileName(new Date("2026-12-04T01:30:00Z")), "catalogo-dayfragrancias-2026-12-03.xlsx");
  assert.equal(spreadsheetFileName(new Date("2026-12-04T03:30:00Z")), "catalogo-dayfragrancias-2026-12-04.xlsx");
});
