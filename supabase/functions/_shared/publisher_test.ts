import assert from "node:assert/strict";
import {
  compareCatalogs,
  countUnchanged,
  DRAFT_EXPIRED_MESSAGE,
  formatMoney,
  NO_PREVIOUS_MESSAGE,
  PUBLISHED_MESSAGE,
  REMOVED_BY_UNDO,
  RESTORED_MESSAGE,
} from "./publisher.ts";
import { perfumeRecord } from "./testing.ts";

const NBSP = "\u00a0";

Deno.test("formatMoney follows the pt-BR currency format", () => {
  assert.equal(formatMoney(1299.9), `R$${NBSP}1.299,90`);
  assert.equal(formatMoney(289.9), `R$${NBSP}289,90`);
  assert.equal(formatMoney(0.5), `R$${NBSP}0,50`);
  assert.equal(formatMoney(10), `R$${NBSP}10,00`);
  assert.equal(formatMoney(1234567.891), `R$${NBSP}1.234.567,89`);
  assert.equal(formatMoney(0), `R$${NBSP}0,00`);
});

Deno.test("compareCatalogs lists added, changed and removed perfumes", () => {
  const current = [
	perfumeRecord({ id: 1, name: "Um" }),
	perfumeRecord({ id: 2, name: "Dois" }),
	perfumeRecord({ id: 3, name: "Três" }),
  ];
  const next = [
	perfumeRecord({ id: 1, name: "Um", isFeatured: true }),
	perfumeRecord({ id: 2, name: " Dois " }),
	perfumeRecord({
	  id: 4,
	  name: "Quatro",
	  sizes: [{ label: "5 ml", price: 44.9, stock: 8 }, { label: "100 ml", price: 1299.9, stock: 0 }],
	}),
  ];

  const changes = compareCatalogs(current, next);
  assert.deepEqual(changes, [
	{ kind: "Changed", id: 1, name: "Um", details: ["Passa a ser destaque"] },
	{
	  kind: "Added",
	  id: 4,
	  name: "Quatro",
	  details: [`5 ml R$${NBSP}44,90 (estoque 8), 100 ml R$${NBSP}1.299,90 (estoque 0)`],
	},
	{ kind: "Removed", id: 3, name: "Três", details: ["Sai do site (removido da planilha ou marcado como inativo)."] },
  ]);
  assert.equal(countUnchanged(next, changes), 1);
});

Deno.test("compareCatalogs uses the given text for removed perfumes (undo preview)", () => {
  const changes = compareCatalogs([perfumeRecord({ id: 7, name: "Novo" })], [perfumeRecord({ id: 1 })], REMOVED_BY_UNDO);
  assert.deepEqual(changes.find((change) => change.kind === "Removed"), {
    kind: "Removed",
    id: 7,
    name: "Novo",
    details: ["Sai do site (não existia na versão anterior)."],
  });
});

Deno.test("compareCatalogs describes every changed field", () => {
  const old = perfumeRecord({
	id: 7,
	name: "Antigo",
	brand: null,
	gender: "Male",
	isFeatured: true,
	bottleImagePath: "a.jpg",
	boxImagePath: null,
	sizes: [
	  { label: "100 ml", price: 289.9, stock: 2 },
	  { label: "50 ml", price: 150, stock: 1 },
	  { label: "Decant 5 ml", price: 40, stock: 3 },
	],
  });
  const next = perfumeRecord({
	id: 7,
	name: "Novo",
	brand: "Marca X",
	gender: "Female",
	isFeatured: false,
	olfactoryFamily: "Floral",
	description: "Outra",
	concentration: " Eau de Parfum ",
	seasons: ["Verão"],
	timesOfDay: ["Noite"],
	heartNotes: ["Rosa"],
	occasions: ["Festa"],
	bottleImagePath: " a.jpg ",
	boxImagePath: "caixa.jpg",
	sizes: [
	  { label: "100ML", price: 299.9, stock: 2 },
	  { label: "50 ml", price: 150, stock: 4 },
	  { label: "10 ml", price: 70, stock: 5 },
	],
  });

  const [change] = compareCatalogs([old], [next]);
  assert.equal(change.kind, "Changed");
  assert.deepEqual(change.details, [
	"Nome: Antigo → Novo",
	"Marca: (vazio) → Marca X",
	"Gênero: Masculino → Feminino",
	"Deixa de ser destaque",
	`100ML: preço R$${NBSP}289,90 → R$${NBSP}299,90`,
	"50 ml: estoque 1 → 4",
	`Novo tamanho 10 ml: R$${NBSP}70,00, estoque 5`,
	"Tamanho Decant 5 ml removido",
	"Imagem da caixa alterada",
	"Também mudou: família olfativa, descrição, estações, notas, ocasiões",
  ]);
});

Deno.test("compareCatalogs labels the unisex gender", () => {
  const [change] = compareCatalogs([perfumeRecord({ gender: "Female" })], [perfumeRecord({ gender: "Unisex" })]);
  assert.deepEqual(change.details, ["Gênero: Feminino → Unissex"]);
});

Deno.test("compareCatalogs ignores surrounding spaces and reports nothing for equal perfumes", () => {
  const old = perfumeRecord({ topNotes: ["Bergamota "], brand: "Marca" });
  const next = perfumeRecord({ topNotes: [" Bergamota"], brand: " Marca " });
  assert.deepEqual(compareCatalogs([old], [next]), []);
  assert.equal(countUnchanged([next], []), 1);
});

Deno.test("compareCatalogs: a first publication compares with the sample (only the first of repeated IDs counts)", () => {
  const current = [perfumeRecord({ id: 1, name: "A" }), perfumeRecord({ id: 1, name: "B" })];
  const changes = compareCatalogs(current, [perfumeRecord({ id: 1, name: "A" })]);
  assert.deepEqual(changes, []);
});

Deno.test("operation messages follow the original app", () => {
  assert.equal(PUBLISHED_MESSAGE(12), "Catálogo publicado com 12 perfumes.");
  assert.equal(RESTORED_MESSAGE(3), "Versão anterior restaurada (3 perfumes).");
  assert.equal(DRAFT_EXPIRED_MESSAGE, "A prévia expirou ou já foi publicada. Envie a planilha novamente.");
  assert.equal(NO_PREVIOUS_MESSAGE, "Não há versão anterior para restaurar.");
});
