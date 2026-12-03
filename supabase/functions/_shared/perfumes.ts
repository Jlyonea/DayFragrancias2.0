/** Turns catalog records into the perfumes the site shows (port of JsonPerfumeCatalog.Load/ToViewModel). */
import { DEFAULT_FEMALE_IMAGE, DEFAULT_MALE_IMAGE, ImageResolver } from "./images.ts";
import type { PhotoLibrary } from "./photos.ts";
import { distinctIgnoreCase, isSeasonOrTimeOfDay } from "./profile.ts";
import type { Perfume, PerfumeRecord } from "./records.ts";

/** Records with a name and at least one size, without repeated IDs (the first one wins). */
export function validRecords(records: readonly PerfumeRecord[]): PerfumeRecord[] {
  const seenIds = new Set<number>();
  const result: PerfumeRecord[] = [];
  for (const record of records) {
	if (!record.name || record.name.trim().length === 0 || !record.sizes || record.sizes.length === 0) {
	  console.warn(`Catalog entry ${record.id} skipped: name and at least one size are required.`);
	  continue;
	}

	if (seenIds.has(record.id)) {
	  console.warn(`Catalog entry ${record.id} skipped: duplicated id.`);
	  continue;
	}

	seenIds.add(record.id);
	result.push(record);
  }

  return result;
}

export function toPerfumes(records: readonly PerfumeRecord[], photos: PhotoLibrary): Perfume[] {
  const resolver = new ImageResolver(photos);
  return validRecords(records).map((record) => toPerfume(record, photos, resolver));
}

export function toPerfume(record: PerfumeRecord, photos: PhotoLibrary, resolver: ImageResolver): Perfume {
  return {
	id: record.id,
	name: record.name.trim(),
	brand: record.brand?.trim() ?? "",
	gender: record.gender,
	isFeatured: record.isFeatured,
	olfactoryFamily: record.olfactoryFamily?.trim() ?? "",
	description: record.description?.trim() ?? "",
	concentration: record.concentration?.trim() ?? "",
	longevity: record.longevity?.trim() ?? "",
	projection: record.projection?.trim() ?? "",
	seasons: cleanList(record.seasons),
	timesOfDay: cleanList(record.timesOfDay),
	bottleImageUrl: photos.findLinkedUrl(record.id, "Bottle") ??
	  resolver.resolve(record.bottleImagePath) ??
	  (record.gender === "Female" ? DEFAULT_FEMALE_IMAGE : DEFAULT_MALE_IMAGE),
	boxImageUrl: photos.findLinkedUrl(record.id, "Box") ?? resolver.resolve(record.boxImagePath),
	topNotes: record.topNotes ?? [],
	heartNotes: record.heartNotes ?? [],
	baseNotes: record.baseNotes ?? [],
	occasions: cleanList(record.occasions).filter((occasion) => !isSeasonOrTimeOfDay(occasion)),
	sizes: (record.sizes ?? [])
	  .filter((size) => size.label != null && size.label.trim().length > 0 && size.price > 0)
	  .map((size) => ({ label: size.label.trim(), price: size.price, stock: Math.max(0, size.stock) })),
  };
}

function cleanList(values: readonly string[] | null | undefined): string[] {
  return distinctIgnoreCase((values ?? []).filter((value) => value != null && value.trim().length > 0).map((value) => value.trim()));
}
