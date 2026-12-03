/**
 * Turns the text of the "Imagem frasco"/"Imagem caixa" cells into a browser address (port of CatalogImageResolver.cs): site paths
 * ("~/..." or "/...") and web links are used as is, file names point to the uploaded photos and, as a fallback, to the sample images
 * served by the web app under /images/perfumes.
 */
import type { PhotoLibrary } from "./photos.ts";

const SAMPLE_IMAGES_PATH = "/images/perfumes/";

/** Files in web/public/images/perfumes (the sample illustrations). */
export const SAMPLE_IMAGES: readonly string[] = [
  "female-1.svg",
  "female-2.svg",
  "female-3.svg",
  "female-4.svg",
  "male-1.svg",
  "male-2.svg",
  "male-3.svg",
  "male-4.svg",
];

export const DEFAULT_FEMALE_IMAGE = SAMPLE_IMAGES_PATH + "female-1.svg";
export const DEFAULT_MALE_IMAGE = SAMPLE_IMAGES_PATH + "male-1.svg";

export function isWebLink(cell: string | null | undefined): boolean {
  const value = (cell ?? "").trim();
  if (value.length === 0) {
	return false;
  }

  try {
	const url = new URL(value);
	return url.protocol === "http:" || url.protocol === "https:";
  } catch {
	return false;
  }
}

export class ImageResolver {
  constructor(private readonly photos: PhotoLibrary) {}

  /** Address of the image, or null when the cell is empty or the file was not found. */
  resolve(cell: string | null | undefined): string | null {
	const value = (cell ?? "").trim();
	if (value.length === 0) {
	  return null;
	}

	if (value.startsWith("~/")) {
	  return value.substring(1);
	}

	if (value.startsWith("/")) {
	  return value;
	}

	if (isWebLink(value)) {
	  return value;
	}

	return this.photos.findUrl(value) ?? findSampleImage(value);
  }
}

function findSampleImage(fileName: string): string | null {
  if (fileName.includes("/") || fileName.includes("\\") || fileName.includes("..")) {
	return null;
  }

  const lower = fileName.toLowerCase();
  const match = SAMPLE_IMAGES.find((name) => name === lower);
  return match === undefined ? null : SAMPLE_IMAGES_PATH + match;
}
