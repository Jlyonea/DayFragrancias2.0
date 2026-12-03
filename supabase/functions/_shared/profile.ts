/** Canonical values and text helpers shared by the spreadsheet reader and the catalog (port of Models/PerfumeProfile.cs). */

export const SEASONS: readonly string[] = ["Primavera", "Verão", "Outono", "Inverno"];
export const TIMES_OF_DAY: readonly string[] = ["Dia", "Noite"];

/** Trimmed, lower case and without accents ("" for blank values). */
export function normalize(value: string | null | undefined): string {
  if (value == null || value.trim().length === 0) {
	return "";
  }

  return value.trim().toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "").normalize("NFC");
}

export function containsOption(values: readonly string[], option: string): boolean {
  const key = normalize(option);
  return values.some((value) => normalize(value) === key);
}

/** Seasons and times of day have dedicated fields, so they must not be listed as occasions. */
export function isSeasonOrTimeOfDay(value: string): boolean {
  return containsOption(SEASONS, value) || containsOption(TIMES_OF_DAY, value);
}

/** Ordinal ignore-case key (same idea as StringComparer.OrdinalIgnoreCase). */
export function ignoreCaseKey(value: string): string {
  return value.toUpperCase();
}

/** Keeps the first occurrence of each value, comparing ignoring case. */
export function distinctIgnoreCase(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
	const key = ignoreCaseKey(value);
	if (!seen.has(key)) {
	  seen.add(key);
	  result.push(value);
	}
  }

  return result;
}

/** Extension with the dot, lower case ("" when there is none), like Path.GetExtension(...).ToLowerInvariant(). */
export function getExtension(fileName: string): string {
  const name = getFileName(fileName);
  const dot = name.lastIndexOf(".");
  return dot < 0 || dot === name.length - 1 ? "" : name.substring(dot).toLowerCase();
}

/** Name without the extension, like Path.GetFileNameWithoutExtension. */
export function getFileNameWithoutExtension(fileName: string): string {
  const name = getFileName(fileName);
  const dot = name.lastIndexOf(".");
  return dot < 0 ? name : name.substring(0, dot);
}

/** Last segment of a path typed with "/" or "\\", like Path.GetFileName. */
export function getFileName(path: string): string {
  const index = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return path.substring(index + 1);
}
