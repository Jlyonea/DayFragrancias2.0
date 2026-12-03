import assert from "node:assert/strict";
import {
  parseDecimalText,
  parseGender,
  parseList,
  parseYesNo,
  roundMoney,
  tryParseDecimal,
  tryParseInt,
} from "./sheet-values.ts";
import { formatNumber } from "./xlsx.ts";
import { normalizeHeader, parseCsvRecords } from "./csv.ts";
import { isSeasonOrTimeOfDay, normalize } from "./profile.ts";

Deno.test("parseDecimalText accepts Brazilian and plain prices", () => {
  assert.equal(parseDecimalText("R$ 1.299,90"), "1299.90");
  assert.equal(parseDecimalText("289,90"), "289.90");
  assert.equal(parseDecimalText("289.90"), "289.90");
  assert.equal(parseDecimalText("1.299"), "1299");
  assert.equal(parseDecimalText("1,299.50"), "1299.50");
  assert.equal(parseDecimalText("1.234.567"), "1234567");
  assert.equal(parseDecimalText("-5"), "-5");
  assert.equal(parseDecimalText(",5"), "0.5");
  assert.equal(parseDecimalText("abc"), null);
  assert.equal(parseDecimalText(""), null);
  assert.equal(parseDecimalText("1,2,3.4.5"), null);
  assert.equal(tryParseDecimal("R$ 1.299,90"), 1299.9);
});

Deno.test("tryParseInt accepts whole numbers only within 32 bits", () => {
  assert.equal(tryParseInt("12"), 12);
  assert.equal(tryParseInt("2,0"), 2);
  assert.equal(tryParseInt("1.000"), 1000);
  assert.equal(tryParseInt(" 7 "), 7);
  assert.equal(tryParseInt("1,5"), null);
  assert.equal(tryParseInt("abc"), null);
  assert.equal(tryParseInt(""), null);
  assert.equal(tryParseInt("99999999999"), null);
  assert.equal(tryParseInt("-3"), -3);
});

Deno.test("roundMoney rounds half to even on the exact text", () => {
  assert.equal(roundMoney("289.9"), 289.9);
  assert.equal(roundMoney("289.905"), 289.9);
  assert.equal(roundMoney("289.915"), 289.92);
  assert.equal(roundMoney("1.2351"), 1.24);
  assert.equal(roundMoney("0.004"), 0);
  assert.equal(roundMoney("1299"), 1299);
  assert.equal(roundMoney("-2.5"), -2.5);
});

Deno.test("parseYesNo and parseGender", () => {
  for (const yes of ["Sim", "s", "X", "1", "TRUE", "yes", "Verdadeiro"]) {
	assert.equal(parseYesNo(yes, false), true, yes);
  }

  assert.equal(parseYesNo("Não", true), false);
  assert.equal(parseYesNo("FALSE", true), false);
  assert.equal(parseYesNo("  ", true), true);
  assert.equal(parseYesNo(null, false), false);
  assert.equal(parseGender("Masculino"), "Male");
  assert.equal(parseGender(" homem "), "Male");
  assert.equal(parseGender("F"), "Female");
  assert.equal(parseGender("Feminino"), "Female");
  assert.equal(parseGender("Unissex"), "Unisex");
  assert.equal(parseGender("unisex"), "Unisex");
  assert.equal(parseGender("Outro"), null);
  assert.equal(parseGender(""), null);
});

Deno.test("parseList splits by comma, semicolon and line break without repeats", () => {
  assert.deepEqual(parseList("Bergamota, Pimenta;Lavanda\nbergamota ; ;"), ["Bergamota", "Pimenta", "Lavanda"]);
  assert.deepEqual(parseList("  "), []);
  assert.deepEqual(parseList(null), []);
});

Deno.test("formatNumber renders xlsx numbers with a decimal comma", () => {
  assert.equal(formatNumber("289.9"), "289,9");
  assert.equal(formatNumber("289.89999999999998"), "289,9");
  assert.equal(formatNumber("12"), "12");
  assert.equal(formatNumber("1E3"), "1000");
  assert.equal(formatNumber("0.1"), "0,1");
  assert.equal(formatNumber("abc"), "abc");
  assert.equal(formatNumber(null), "");
});

Deno.test("headers and profile values ignore case and accents", () => {
  assert.equal(normalizeHeader("Preço (R$)"), "preco r");
  assert.equal(normalizeHeader("  GÊNERO "), "genero");
  assert.equal(normalize(" Verão "), "verao");
  assert.equal(isSeasonOrTimeOfDay("verao"), true);
  assert.equal(isSeasonOrTimeOfDay("NOITE"), true);
  assert.equal(isSeasonOrTimeOfDay("Encontro"), false);
});

Deno.test("parseCsvRecords handles quotes, BOM and the semicolon delimiter", () => {
  assert.deepEqual(parseCsvRecords('\uFEFFa;b;c\r\n1;"x; ""y""";3\n'), [["a", "b", "c"], ["1", 'x; "y"', "3"]]);
  assert.deepEqual(parseCsvRecords("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsvRecords('a,b\n"linha\nquebrada",2'), [["a", "b"], ["linha\nquebrada", "2"]]);
});
