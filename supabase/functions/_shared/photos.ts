/**
 * Photos uploaded in Catálogo > Fotos (port of CatalogPhotoLibrary.cs, without the I/O). A photo is tied to a perfume either by a link
 * chosen on that page or by the file name typed in the spreadsheet, matched ignoring case, accents and spaces
 * ("Sauvage Dior.JPG" = "sauvage-dior.jpg"); when the extension differs but only one photo has that name, it is used too.
 */
import { getExtension, getFileNameWithoutExtension, normalize } from "./profile.ts";
import type { PhotoLink, PhotoSlot, StoredFile } from "./records.ts";

export const PHOTO_FOLDER = "photos";

export const PHOTO_CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export function isPhotoFileName(name: string): boolean {
  return getExtension(name) in PHOTO_CONTENT_TYPES;
}

/** Lower case, no accents, spaces as "-", only letters, digits, ".", "-" and "_" (also strips any folder in front of the name). */
export function normalizePhotoName(value: string | null | undefined): string {
  let fileName = (value ?? "").trim().replaceAll("\\", "/");
  fileName = fileName.substring(fileName.lastIndexOf("/") + 1);

  let result = "";
  for (const character of normalize(fileName)) {
	if ((character >= "a" && character <= "z") || (character >= "0" && character <= "9") || ".-_".includes(character)) {
	  result += character;
	} else if (/\s/u.test(character) && result.length > 0 && !result.endsWith("-")) {
	  result += "-";
	}
  }

  return result.replace(/^[-.]+/, "").replace(/[-.]+$/, "");
}

export type PhotoUrlBuilder = (name: string) => string;

/** Snapshot of the uploaded photos and their links, with the lookups used by the catalog and the admin pages. */
export class PhotoLibrary {
  private readonly photos = new Map<string, StoredFile>();
  private readonly links = new Map<string, PhotoLink>();

  constructor(files: readonly StoredFile[], links: readonly PhotoLink[], private readonly buildUrl: PhotoUrlBuilder) {
	for (const file of files) {
	  if (isPhotoFileName(file.name)) {
		this.photos.set(file.name, file);
	  }
	}

	for (const link of links) {
	  if (link.photo.trim().length > 0 && link.perfumeId > 0) {
		this.links.set(link.photo, link);
	  }
	}
  }

  static empty(buildUrl: PhotoUrlBuilder): PhotoLibrary {
	return new PhotoLibrary([], [], buildUrl);
  }

  getAll(): StoredFile[] {
	return [...this.photos.values()].sort((first, second) => compareOrdinal(first.name, second.name));
  }

  has(name: string): boolean {
	return this.photos.has(name);
  }

  get count(): number {
	return this.photos.size;
  }

  getAllLinks(): PhotoLink[] {
	return [...this.links.values()];
  }

  /** Name of the uploaded photo that matches the spreadsheet cell, or null. */
  findFileName(cell: string | null | undefined): string | null {
	const key = normalizePhotoName(cell);
	if (key.length === 0) {
	  return null;
	}

	if (this.photos.has(key)) {
	  return key;
	}

	const stem = getFileNameWithoutExtension(key);
	const matches: string[] = [];
	for (const name of this.photos.keys()) {
	  if (getFileNameWithoutExtension(name) === stem) {
		matches.push(name);
		if (matches.length === 2) {
		  break;
		}
	  }
	}

	return matches.length === 1 ? matches[0] : null;
  }

  /** Browser address of the photo named in the cell (with a version so a replaced photo is not served from cache), or null. */
  findUrl(cell: string | null | undefined): string | null {
	const name = this.findFileName(cell);
	const photo = name === null ? undefined : this.photos.get(name);
	if (photo === undefined) {
	  return null;
	}

	return `${this.getUrl(photo.name)}?v=${Math.floor(photo.updatedAt.getTime() / 1000)}`;
  }

  getUrl(name: string): string {
	return this.buildUrl(name);
  }

  getLink(photoName: string): PhotoLink | null {
	return this.links.get(photoName) ?? null;
  }

  /** Name of the photo linked to the perfume, or null (links to photos that no longer exist are ignored). */
  findLinkedPhoto(perfumeId: number, slot: PhotoSlot): string | null {
	for (const link of this.links.values()) {
	  if (link.perfumeId === perfumeId && link.slot === slot && this.photos.has(link.photo)) {
		return link.photo;
	  }
	}

	return null;
  }

  findLinkedUrl(perfumeId: number, slot: PhotoSlot): string | null {
	const name = this.findLinkedPhoto(perfumeId, slot);
	return name === null ? null : this.findUrl(name);
  }
}

export interface LinkUpdate {
  /** Photos whose link row must be removed before inserting the new links. */
  remove: string[];
  /** Links to insert. */
  insert: PhotoLink[];
  /** Links dropped because another photo took the same perfume and slot. */
  unlinked: PhotoLink[];
}

/**
 * Replaces the links of the changed photos (a changed photo missing from newLinks loses its link). A perfume keeps one photo per slot,
 * so another photo linked to the same perfume and slot is unlinked and returned.
 */
export function planLinkUpdate(
  existing: readonly PhotoLink[],
  changedPhotos: readonly string[],
  newLinks: readonly PhotoLink[],
): LinkUpdate {
  const updated = new Map(existing.map((link) => [link.photo, link]));
  const remove = new Set<string>(changedPhotos);
  for (const name of changedPhotos) {
	updated.delete(name);
  }

  const unlinked: PhotoLink[] = [];
  for (const link of newLinks) {
	for (const taken of [...updated.values()]) {
	  if (taken.perfumeId === link.perfumeId && taken.slot === link.slot) {
		updated.delete(taken.photo);
		remove.add(taken.photo);
		unlinked.push(taken);
	  }
	}

	updated.set(link.photo, link);
  }

  const insert = [...updated.values()].filter((link) => newLinks.includes(link));
  return { remove: [...remove], insert, unlinked };
}

export function compareOrdinal(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}
