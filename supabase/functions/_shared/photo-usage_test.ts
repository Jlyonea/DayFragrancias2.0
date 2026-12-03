import assert from "node:assert/strict";
import { getPhotoUsage } from "./photo-usage.ts";
import { perfumeRecord, photoLibrary } from "./testing.ts";

Deno.test("getPhotoUsage lists who uses each photo and the missing file names", () => {
  const photos = photoLibrary(
	["sauvage.jpg", "escolhida.png", "caixa-la-vie.webp"],
	[{ photo: "escolhida.png", perfumeId: 3, slot: "Bottle" }],
  );
  const records = [
	perfumeRecord({ id: 1, name: "Sauvage", bottleImagePath: "Sauvage.JPG", boxImagePath: "Faltando.jpg" }),
	perfumeRecord({ id: 2, name: "La Vie", bottleImagePath: "sauvage.jpg", boxImagePath: "Caixa La Vie.webp" }),
	perfumeRecord({ id: 3, name: "Escolhido", bottleImagePath: "outra-faltando.png", boxImagePath: "faltando.JPG" }),
	perfumeRecord({ id: 4, name: "Web", bottleImagePath: "https://example.com/a.jpg", boxImagePath: "~/images/perfumes/male-2.svg" }),
	perfumeRecord({ id: 5, name: "Amostra", bottleImagePath: "female-2.svg", boxImagePath: "  " }),
  ];

  const usage = getPhotoUsage(records, photos);
  assert.deepEqual(Object.fromEntries(usage.used), {
	"sauvage.jpg": ["Sauvage", "La Vie"],
	"caixa-la-vie.webp": ["La Vie (caixa)"],
	"escolhida.png": ["Escolhido"],
  });
  assert.deepEqual(usage.missing, [{ fileName: "Faltando.jpg", usedBy: ["Sauvage (caixa)", "Escolhido (caixa)"] }]);
});

Deno.test("getPhotoUsage sorts the missing names ignoring case", () => {
  const records = [
	perfumeRecord({ id: 1, name: "B", bottleImagePath: "zeta.jpg" }),
	perfumeRecord({ id: 2, name: "A", bottleImagePath: "Alfa.jpg" }),
	perfumeRecord({ id: 3, name: "C", bottleImagePath: "beta.jpg" }),
  ];
  const usage = getPhotoUsage(records, photoLibrary());
  assert.deepEqual(usage.missing.map((missing) => missing.fileName), ["Alfa.jpg", "beta.jpg", "zeta.jpg"]);
  assert.equal(usage.used.size, 0);
});
