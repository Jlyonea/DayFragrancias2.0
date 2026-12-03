import assert from "node:assert/strict";
import { describeProduct, findProduct, getProducts, productKey } from "./products.ts";

const products = getProducts([
  { id: 2, name: "Sauvage", brand: "Dior" },
  { id: 1, name: "sauvage", brand: "DIOR" },
  { id: 3, name: "La Vie Est Belle", brand: "Lancôme" },
  { id: 4, name: "Ômega", brand: "  " },
  { id: 5, name: "Club", brand: "Marca A" },
  { id: 6, name: "Club", brand: "Marca B" },
]);

Deno.test("getProducts labels Name — Brand, adds the ID on repeated labels and sorts", () => {
  assert.deepEqual(products.map((product) => product.label), [
	"Club — Marca A",
	"Club — Marca B",
	"La Vie Est Belle — Lancôme",
	"Ômega",
	"sauvage — DIOR (ID 1)",
	"Sauvage — Dior (ID 2)",
  ]);
});

Deno.test("findProduct accepts the label ignoring case, accents and dash style", () => {
  assert.equal(findProduct(products, "Sauvage — Dior (ID 2)"), 2);
  assert.equal(findProduct(products, "sauvage - dior (id 1)"), 1);
  assert.equal(findProduct(products, "la  vie est belle – LANCOME"), 3);
});

Deno.test("findProduct accepts a unique name alone", () => {
  assert.equal(findProduct(products, "omega"), 4);
  assert.equal(findProduct(products, " La Vie Est Belle "), 3);
  assert.equal(findProduct(products, "Club"), null);
});

Deno.test("findProduct accepts ID n", () => {
  assert.equal(findProduct(products, "ID 5"), 5);
  assert.equal(findProduct(products, "id12"), 12);
  assert.equal(findProduct(products, "Club (ID 6)"), 6);
  assert.equal(findProduct(products, "ID 0"), null);
  assert.equal(findProduct(products, "ID 99999999999"), null);
  assert.equal(findProduct(products, "PID 5"), null);
  assert.equal(findProduct(products, "Produto qualquer"), null);
});

Deno.test("describeProduct shows the label or the ID out of the catalog", () => {
  assert.equal(describeProduct(products, 3), "La Vie Est Belle — Lancôme");
  assert.equal(describeProduct(products, 99), "ID 99 (fora do catálogo publicado)");
});

Deno.test("productKey normalizes the typed text", () => {
  assert.equal(productKey("  Ômega —   Marca  "), "omega - marca");
  assert.equal(productKey("A – B"), "a - b");
});
