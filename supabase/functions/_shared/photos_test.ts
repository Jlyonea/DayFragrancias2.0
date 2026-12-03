import assert from "node:assert/strict";
import { isPhotoFileName, normalizePhotoName, PhotoLibrary, planLinkUpdate } from "./photos.ts";
import type { PhotoLink, StoredFile } from "./records.ts";
import { photoLibrary, TEST_PHOTO_BASE, TEST_PHOTO_VERSION } from "./testing.ts";

Deno.test("normalizePhotoName lowers case, strips accents, folders and symbols", () => {
  assert.equal(normalizePhotoName("Sauvage Dior.JPG"), "sauvage-dior.jpg");
  assert.equal(normalizePhotoName("C:\\fotos\\Perfume Ação  Final.png"), "perfume-acao-final.png");
  assert.equal(normalizePhotoName("pasta/sub/La Vie Est Belle.webp"), "la-vie-est-belle.webp");
  assert.equal(normalizePhotoName("  --.Foto!@#.webp-- "), "foto.webp");
  assert.equal(normalizePhotoName("frasco_01 - caixa.jpeg"), "frasco_01--caixa.jpeg");
  assert.equal(normalizePhotoName("Ômega Ç.jpg"), "omega-c.jpg");
  assert.equal(normalizePhotoName(""), "");
  assert.equal(normalizePhotoName(null), "");
  assert.equal(normalizePhotoName(undefined), "");
});

Deno.test("isPhotoFileName accepts jpg, jpeg, png and webp only", () => {
  for (const name of ["a.jpg", "a.JPEG", "a.png", "a.webp"]) {
	assert.equal(isPhotoFileName(name), true, name);
  }

  for (const name of ["a.gif", "a.svg", "a", "a.jpg.txt"]) {
	assert.equal(isPhotoFileName(name), false, name);
  }
});

Deno.test("PhotoLibrary keeps only photo files, sorted by name", () => {
  const files: StoredFile[] = ["b.png", "notes.txt", "a.jpg", ".emptyFolderPlaceholder", "C.webp"].map((name) => ({
	name,
	size: 10,
	updatedAt: new Date(0),
  }));
  const library = new PhotoLibrary(files, [], (name) => name);
  assert.deepEqual(library.getAll().map((photo) => photo.name), ["C.webp", "a.jpg", "b.png"]);
  assert.equal(library.count, 3);
  assert.equal(library.has("a.jpg"), true);
  assert.equal(library.has("notes.txt"), false);
});

Deno.test("findFileName matches the normalized name, then a unique stem", () => {
  const library = photoLibrary(["sauvage-dior.jpg", "la-vie.png", "duplo.jpg", "duplo.webp"]);
  assert.equal(library.findFileName("Sauvage Dior.JPG"), "sauvage-dior.jpg");
  assert.equal(library.findFileName("C:\\fotos\\sauvage dior.jpg"), "sauvage-dior.jpg");
  assert.equal(library.findFileName("La Vie.jpg"), "la-vie.png");
  assert.equal(library.findFileName("la-vie"), "la-vie.png");
  assert.equal(library.findFileName("duplo.png"), null);
  assert.equal(library.findFileName("duplo.webp"), "duplo.webp");
  assert.equal(library.findFileName("nao-existe.jpg"), null);
  assert.equal(library.findFileName("   "), null);
  assert.equal(library.findFileName(null), null);
});

Deno.test("findUrl adds the update time as version", () => {
  const library = photoLibrary(["sauvage-dior.jpg"]);
  assert.equal(library.findUrl("Sauvage Dior.jpg"), `${TEST_PHOTO_BASE}sauvage-dior.jpg?v=${TEST_PHOTO_VERSION}`);
  assert.equal(library.findUrl("outro.jpg"), null);
  assert.equal(library.getUrl("a b.jpg"), `${TEST_PHOTO_BASE}a%20b.jpg`);
});

Deno.test("linked photos win only while the photo exists", () => {
  const links: PhotoLink[] = [
	{ photo: "frasco.jpg", perfumeId: 1, slot: "Bottle" },
	{ photo: "caixa.jpg", perfumeId: 1, slot: "Box" },
	{ photo: "apagada.jpg", perfumeId: 2, slot: "Bottle" },
	{ photo: "invalida.jpg", perfumeId: 0, slot: "Bottle" },
  ];
  const library = photoLibrary(["frasco.jpg", "caixa.jpg", "invalida.jpg"], links);
  assert.equal(library.findLinkedPhoto(1, "Bottle"), "frasco.jpg");
  assert.equal(library.findLinkedPhoto(1, "Box"), "caixa.jpg");
  assert.equal(library.findLinkedPhoto(2, "Bottle"), null);
  assert.equal(library.findLinkedUrl(1, "Box"), `${TEST_PHOTO_BASE}caixa.jpg?v=${TEST_PHOTO_VERSION}`);
  assert.equal(library.findLinkedUrl(3, "Box"), null);
  assert.deepEqual(library.getLink("frasco.jpg"), links[0]);
  assert.equal(library.getLink("invalida.jpg"), null);
  assert.equal(library.getAllLinks().length, 3);
});

Deno.test("planLinkUpdate keeps one photo per perfume and slot", () => {
  const existing: PhotoLink[] = [
	{ photo: "a.jpg", perfumeId: 1, slot: "Bottle" },
	{ photo: "b.jpg", perfumeId: 2, slot: "Box" },
	{ photo: "c.jpg", perfumeId: 3, slot: "Bottle" },
  ];
  const newLink: PhotoLink = { photo: "d.jpg", perfumeId: 1, slot: "Bottle" };
  const plan = planLinkUpdate(existing, ["d.jpg", "b.jpg"], [newLink]);
  assert.deepEqual(plan.remove.sort(), ["a.jpg", "b.jpg", "d.jpg"]);
  assert.deepEqual(plan.insert, [newLink]);
  assert.deepEqual(plan.unlinked, [existing[0]]);
});

Deno.test("planLinkUpdate moves a photo to another slot without unlinking others", () => {
  const existing: PhotoLink[] = [
	{ photo: "a.jpg", perfumeId: 1, slot: "Bottle" },
	{ photo: "b.jpg", perfumeId: 1, slot: "Box" },
  ];
  const moved: PhotoLink = { photo: "a.jpg", perfumeId: 2, slot: "Box" };
  const plan = planLinkUpdate(existing, ["a.jpg"], [moved]);
  assert.deepEqual(plan.remove, ["a.jpg"]);
  assert.deepEqual(plan.insert, [moved]);
  assert.deepEqual(plan.unlinked, []);
});

Deno.test("planLinkUpdate: the last of two new photos for the same slot wins", () => {
  const first: PhotoLink = { photo: "x.jpg", perfumeId: 5, slot: "Bottle" };
  const second: PhotoLink = { photo: "y.jpg", perfumeId: 5, slot: "Bottle" };
  const plan = planLinkUpdate([], ["x.jpg", "y.jpg"], [first, second]);
  assert.deepEqual(plan.insert, [second]);
  assert.deepEqual(plan.unlinked, [first]);
  assert.deepEqual(plan.remove.sort(), ["x.jpg", "y.jpg"]);
});
