/** Shapes shared by the functions (port of CatalogRecords.cs and the API types in docs/api.md). */

/** Unisex perfumes are listed in both the male and the female catalogs. */
export type Gender = "Male" | "Female" | "Unisex";
export type PhotoSlot = "Bottle" | "Box";

export interface SizeRecord {
  label: string;
  price: number;
  stock: number;
}

/** One perfume as read from the spreadsheet (draft jsonb) or loaded from the published version; image cells are raw text. */
export interface PerfumeRecord {
  id: number;
  name: string;
  brand: string | null;
  gender: Gender;
  isFeatured: boolean;
  olfactoryFamily: string | null;
  description: string | null;
  concentration: string | null;
  longevity: string | null;
  projection: string | null;
  seasons: string[] | null;
  timesOfDay: string[] | null;
  bottleImagePath: string | null;
  boxImagePath: string | null;
  topNotes: string[] | null;
  heartNotes: string[] | null;
  baseNotes: string[] | null;
  occasions: string[] | null;
  sizes: SizeRecord[] | null;
}

export interface PerfumeSize {
  label: string;
  price: number;
  stock: number;
}

/** Perfume ready to show (images resolved). */
export interface Perfume {
  id: number;
  name: string;
  brand: string;
  gender: Gender;
  isFeatured: boolean;
  olfactoryFamily: string;
  description: string;
  concentration: string;
  longevity: string;
  projection: string;
  seasons: string[];
  timesOfDay: string[];
  bottleImageUrl: string;
  boxImageUrl: string | null;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  occasions: string[];
  sizes: PerfumeSize[];
}

export type CatalogChangeKind = "Added" | "Removed" | "Changed";

export interface CatalogChange {
  kind: CatalogChangeKind;
  id: number;
  name: string;
  details: string[];
}

export interface StoredFile {
  name: string;
  size: number;
  updatedAt: Date;
}

export interface PhotoLink {
  photo: string;
  perfumeId: number;
  slot: PhotoSlot;
}
