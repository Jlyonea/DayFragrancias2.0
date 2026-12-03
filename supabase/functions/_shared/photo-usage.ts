/** Which perfumes use each uploaded photo, and the file names typed in the spreadsheet that have no photo yet. */
import { ImageResolver, isWebLink } from "./images.ts";
import { compareOrdinal, type PhotoLibrary } from "./photos.ts";
import { ignoreCaseKey } from "./profile.ts";
import type { PerfumeRecord, PhotoSlot } from "./records.ts";

export interface MissingPhoto {
  fileName: string;
  usedBy: string[];
}

export interface PhotoUsage {
  /** Photo name → perfume names ("Nome" or "Nome (caixa)"). */
  used: Map<string, string[]>;
  missing: MissingPhoto[];
}

export function getPhotoUsage(records: readonly PerfumeRecord[], photos: PhotoLibrary): PhotoUsage {
  const resolver = new ImageResolver(photos);
  const used = new Map<string, string[]>();
  // Keyed ignoring case; the first spelling found is the one shown.
  const notFound = new Map<string, MissingPhoto>();
  for (const record of records) {
	const cells: [string | null, PhotoSlot][] = [[record.bottleImagePath, "Bottle"], [record.boxImagePath, "Box"]];
	for (const [cell, slot] of cells) {
	  const usedBy = slot === "Box" ? `${record.name} (caixa)` : record.name;
	  const linked = photos.findLinkedPhoto(record.id, slot);
	  if (linked !== null) {
		addUsage(used, linked, usedBy);
		continue;
	  }

	  if (cell === null || cell.trim().length === 0 || isWebLink(cell)) {
		continue;
	  }

	  const fileName = photos.findFileName(cell);
	  if (fileName !== null) {
		addUsage(used, fileName, usedBy);
	  } else if (resolver.resolve(cell) === null) {
		const name = cell.trim();
		const key = ignoreCaseKey(name);
		const entry = notFound.get(key) ?? { fileName: name, usedBy: [] };
		notFound.set(key, entry);
		if (!entry.usedBy.includes(usedBy)) {
		  entry.usedBy.push(usedBy);
		}
	  }
	}
  }

  const missing = [...notFound.entries()]
	.sort(([first], [second]) => compareOrdinal(first, second))
	.map(([, entry]) => entry);
  return { used, missing };
}

function addUsage(usage: Map<string, string[]>, key: string, perfumeName: string): void {
  const names = usage.get(key) ?? [];
  usage.set(key, names);
  if (!names.includes(perfumeName)) {
	names.push(perfumeName);
  }
}
