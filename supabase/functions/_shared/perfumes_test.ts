import assert from "node:assert/strict";
import { ImageResolver } from "./images.ts";
import { toPerfume, toPerfumes, validRecords } from "./perfumes.ts";
import { isSeasonOrTimeOfDay } from "./profile.ts";
import type { PerfumeRecord } from "./records.ts";
import samplePerfumes from "./sample-perfumes.json" with { type: "json" };
import { perfumeRecord, photoLibrary, TEST_PHOTO_BASE, TEST_PHOTO_VERSION } from "./testing.ts";

function map(record: PerfumeRecord, photos = photoLibrary()) {
  return toPerfume(record, photos, new ImageResolver(photos));
}

Deno.test("toPerfume trims text and cleans lists", () => {
  const perfume = map(perfumeRecord({
	name: "  Noir  ",
	brand: null,
	olfactoryFamily: " Amadeirado ",
	description: null,
	seasons: [" Verão ", "verão", "", "  ", "Inverno"],
	timesOfDay: ["Noite", "NOITE"],
	topNotes: null,
	heartNotes: [" Lavanda "],
	baseNotes: null,
  }));
  assert.equal(perfume.name, "Noir");
  assert.equal(perfume.brand, "");
  assert.equal(perfume.olfactoryFamily, "Amadeirado");
  assert.equal(perfume.description, "");
  assert.deepEqual(perfume.seasons, ["Verão", "Inverno"]);
  assert.deepEqual(perfume.timesOfDay, ["Noite"]);
  assert.deepEqual(perfume.topNotes, []);
  // Notes are passed as stored (the original does not clean them either).
  assert.deepEqual(perfume.heartNotes, [" Lavanda "]);
  assert.deepEqual(perfume.baseNotes, []);
});

Deno.test("toPerfume removes seasons and times of day from occasions", () => {
  const perfume = map(perfumeRecord({
	occasions: ["Noite", "Trabalho", " trabalho", "verao", "Encontros", "dia", ""],
  }));
  assert.deepEqual(perfume.occasions, ["Trabalho", "Encontros"]);
  assert.ok(perfume.occasions.every((occasion) => !isSeasonOrTimeOfDay(occasion)));
});

Deno.test("toPerfume keeps only sizes with a label and a positive price", () => {
  const perfume = map(perfumeRecord({
	sizes: [
	  { label: " 5 ml ", price: 44.9, stock: -3 },
	  { label: "", price: 10, stock: 1 },
	  { label: "  ", price: 10, stock: 1 },
	  { label: "10 ml", price: 0, stock: 1 },
	  { label: "20 ml", price: -1, stock: 1 },
	  { label: "100 ml", price: 289.9, stock: 2 },
	],
  }));
  assert.deepEqual(perfume.sizes, [{ label: "5 ml", price: 44.9, stock: 0 }, { label: "100 ml", price: 289.9, stock: 2 }]);
});

Deno.test("toPerfume uses the default illustration by gender", () => {
  assert.equal(map(perfumeRecord({ gender: "Female" })).bottleImageUrl, "/images/perfumes/female-1.svg");
  assert.equal(map(perfumeRecord({ gender: "Male" })).bottleImageUrl, "/images/perfumes/male-1.svg");
  assert.equal(map(perfumeRecord({ gender: "Male", bottleImagePath: "nao-existe.jpg" })).bottleImageUrl, "/images/perfumes/male-1.svg");
  assert.equal(map(perfumeRecord()).boxImageUrl, null);
});

Deno.test("toPerfume resolves the cells and prefers the linked photos", () => {
  const photos = photoLibrary(
	["sauvage.jpg", "frasco-escolhido.png", "caixa.webp"],
	[{ photo: "frasco-escolhido.png", perfumeId: 9, slot: "Bottle" }],
  );
  const fromCell = map(perfumeRecord({ id: 1, bottleImagePath: "Sauvage.JPG", boxImagePath: "~/images/perfumes/male-2.svg" }), photos);
  assert.equal(fromCell.bottleImageUrl, `${TEST_PHOTO_BASE}sauvage.jpg?v=${TEST_PHOTO_VERSION}`);
  assert.equal(fromCell.boxImageUrl, "/images/perfumes/male-2.svg");

  const linked = map(perfumeRecord({ id: 9, bottleImagePath: "sauvage.jpg", boxImagePath: "caixa.webp" }), photos);
  assert.equal(linked.bottleImageUrl, `${TEST_PHOTO_BASE}frasco-escolhido.png?v=${TEST_PHOTO_VERSION}`);
  assert.equal(linked.boxImageUrl, `${TEST_PHOTO_BASE}caixa.webp?v=${TEST_PHOTO_VERSION}`);
});

Deno.test("validRecords skips perfumes without name or sizes and repeated IDs", () => {
  const records = [
	perfumeRecord({ id: 1, name: "Um" }),
	perfumeRecord({ id: 2, name: "  " }),
	perfumeRecord({ id: 3, name: "Sem tamanho", sizes: [] }),
	perfumeRecord({ id: 4, name: "Nulo", sizes: null }),
	perfumeRecord({ id: 1, name: "Repetido" }),
	perfumeRecord({ id: 5, name: "Cinco" }),
  ];
  assert.deepEqual(validRecords(records).map((record) => record.name), ["Um", "Cinco"]);
  assert.deepEqual(toPerfumes(records, photoLibrary()).map((perfume) => perfume.id), [1, 5]);
});

Deno.test("the bundled sample catalog maps to the site perfumes", () => {
  const perfumes = toPerfumes(samplePerfumes as PerfumeRecord[], photoLibrary());
  assert.equal(perfumes.length, 16);
  assert.ok(perfumes.some((perfume) => perfume.gender === "Male"));
  assert.ok(perfumes.some((perfume) => perfume.gender === "Female"));
  for (const perfume of perfumes) {
	assert.match(perfume.bottleImageUrl, /^\/images\/perfumes\/(male|female)-\d\.svg$/);
	assert.ok(perfume.sizes.length > 0);
	assert.ok(perfume.occasions.every((occasion) => !isSeasonOrTimeOfDay(occasion)));
  }
});
