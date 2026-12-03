import assert from "node:assert/strict";
import { DEFAULT_FEMALE_IMAGE, DEFAULT_MALE_IMAGE, ImageResolver, isWebLink } from "./images.ts";
import { photoLibrary, TEST_PHOTO_BASE, TEST_PHOTO_VERSION } from "./testing.ts";

const resolver = new ImageResolver(photoLibrary(["sauvage.jpg", "male-2.png"]));

Deno.test("image resolver: empty cells resolve to null", () => {
  assert.equal(resolver.resolve(null), null);
  assert.equal(resolver.resolve(undefined), null);
  assert.equal(resolver.resolve("   "), null);
});

Deno.test("image resolver keeps site paths and web links", () => {
  assert.equal(resolver.resolve("~/images/perfumes/male-1.svg"), "/images/perfumes/male-1.svg");
  assert.equal(resolver.resolve(" /img/frasco.png "), "/img/frasco.png");
  assert.equal(resolver.resolve("https://example.com/a.jpg"), "https://example.com/a.jpg");
  assert.equal(resolver.resolve("http://example.com/a.jpg"), "http://example.com/a.jpg");
});

Deno.test("image resolver prefers uploaded photos, then sample images", () => {
  assert.equal(resolver.resolve("Sauvage.JPG"), `${TEST_PHOTO_BASE}sauvage.jpg?v=${TEST_PHOTO_VERSION}`);
  assert.equal(resolver.resolve("male-2.svg"), `${TEST_PHOTO_BASE}male-2.png?v=${TEST_PHOTO_VERSION}`);
  assert.equal(resolver.resolve("female-3.svg"), "/images/perfumes/female-3.svg");
  assert.equal(resolver.resolve("Female-3.SVG"), "/images/perfumes/female-3.svg");
});

Deno.test("image resolver refuses unknown files and paths outside the sample folder", () => {
  assert.equal(resolver.resolve("nao-existe.jpg"), null);
  assert.equal(resolver.resolve("..\\male-1.svg"), null);
  assert.equal(resolver.resolve("ftp://example.com/a.jpg"), null);
});

Deno.test("isWebLink accepts only http and https addresses", () => {
  assert.equal(isWebLink("https://example.com/a.jpg"), true);
  assert.equal(isWebLink(" http://example.com "), true);
  assert.equal(isWebLink("ftp://example.com/a.jpg"), false);
  assert.equal(isWebLink("foto.jpg"), false);
  assert.equal(isWebLink(""), false);
  assert.equal(isWebLink(null), false);
});

Deno.test("default images are the site illustrations", () => {
  assert.equal(DEFAULT_FEMALE_IMAGE, "/images/perfumes/female-1.svg");
  assert.equal(DEFAULT_MALE_IMAGE, "/images/perfumes/male-1.svg");
});
