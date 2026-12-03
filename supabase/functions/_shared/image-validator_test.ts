import assert from "node:assert/strict";
import { MAX_IMAGE_BYTES, validateImage } from "./image-validator.ts";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);
const MISMATCH = "O conteúdo do arquivo não corresponde a uma imagem JPG, PNG ou WEBP.";

Deno.test("validateImage accepts JPG, PNG and WEBP signatures", () => {
  assert.equal(validateImage("foto.jpg", JPEG), null);
  assert.equal(validateImage("FOTO.JPEG", JPEG), null);
  assert.equal(validateImage("foto.png", PNG), null);
  assert.equal(validateImage("foto.webp", WEBP), null);
});

Deno.test("validateImage refuses content that does not match the extension", () => {
  assert.equal(validateImage("foto.jpg", PNG), MISMATCH);
  assert.equal(validateImage("foto.png", JPEG), MISMATCH);
  assert.equal(validateImage("foto.webp", WEBP.subarray(0, 11)), MISMATCH);
  assert.equal(validateImage("foto.webp", new Uint8Array([...WEBP.subarray(0, 8), 0x41, 0x56, 0x49, 0x20])), MISMATCH);
  assert.equal(validateImage("foto.jpg", new Uint8Array([0xff, 0xd8])), MISMATCH);
  assert.equal(validateImage("foto.png", new TextEncoder().encode("<svg></svg>")), MISMATCH);
});

Deno.test("validateImage refuses other formats, empty and large files", () => {
  assert.equal(validateImage("foto.gif", new TextEncoder().encode("GIF89a")), "Formato inválido. Use JPG, PNG ou WEBP.");
  assert.equal(validateImage("foto", JPEG), "Formato inválido. Use JPG, PNG ou WEBP.");
  assert.equal(validateImage("foto.jpg", new Uint8Array()), "O arquivo está vazio.");

  const large = new Uint8Array(MAX_IMAGE_BYTES + 1);
  large.set(JPEG);
  assert.equal(validateImage("foto.jpg", large), "A imagem deve ter no máximo 5 MB.");
  assert.equal(validateImage("foto.jpg", large.subarray(0, MAX_IMAGE_BYTES)), null);
  assert.equal(MAX_IMAGE_BYTES, 5 * 1024 * 1024);
});
