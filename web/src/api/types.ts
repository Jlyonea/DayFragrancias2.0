// Keep in sync with docs/api.md (API contract of the Supabase Edge Functions).

/** Unisex perfumes are listed in both the male and the female catalogs. */
export type Gender = 'Male' | 'Female' | 'Unisex';
/** Genders that have their own catalog page. */
export type CatalogGender = Exclude<Gender, 'Unisex'>;
export type PhotoSlot = 'Bottle' | 'Box';

export interface PerfumeSize {
  label: string;
  price: number;
  stock: number;
}

/** Perfume ready to show: images already resolved (linked photo > spreadsheet cell > sample image > default). */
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
  /** Absolute URL (photo) or site path ("/images/perfumes/male-1.svg"). */
  bottleImageUrl: string;
  boxImageUrl: string | null;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  /** Seasons/times of day already removed. */
  occasions: string[];
  /** Only label != "" and price > 0; stock >= 0. */
  sizes: PerfumeSize[];
}

export type CatalogChangeKind = 'Added' | 'Removed' | 'Changed';

export interface CatalogChange {
  kind: CatalogChangeKind;
  id: number;
  name: string;
  details: string[];
}

export interface CatalogResponse {
  perfumes: Perfume[];
  publishedAt: string | null;
}

export interface SellerAuthResponse {
  token: string;
  expiresAt: string;
}

export interface CatalogStatus {
  perfumeCount: number;
  /** null = sample catalog in use. */
  publishedAt: string | null;
  publishedFileName: string | null;
  hasPrevious: boolean;
  previousPublishedAt: string | null;
  /** Bucket name. */
  storeName: string;
  photoCount: number;
  /** Spreadsheet file names without an uploaded photo. */
  missingPhotoCount: number;
}

export interface CatalogPreview {
  draftId: string;
  fileName: string;
  perfumeCount: number;
  unchangedCount: number;
  isFirstPublication: boolean;
  changes: CatalogChange[];
  warnings: string[];
}

/** What undo would do: the previous version (the one that comes back) compared with the current one. */
export interface UndoPreview {
  currentVersionId: number;
  currentPublishedAt: string;
  currentFileName: string | null;
  previousPublishedAt: string;
  previousFileName: string | null;
  /** Perfumes of the previous version. */
  perfumeCount: number;
  unchangedCount: number;
  changes: CatalogChange[];
}

export interface CatalogPhotoItem {
  name: string;
  url: string;
  /** Bytes. */
  size: number;
  updatedAt: string;
  /** Perfume names whose spreadsheet cell points to this file. */
  usedBy: string[];
  /** Product label ("Nome — Marca") linked to this photo. */
  linkedProduct: string | null;
  /** "Bottle" when not linked. */
  linkedSlot: PhotoSlot;
}

export interface CatalogMissingPhoto {
  fileName: string;
  usedBy: string[];
}

export interface CatalogPhotos {
  photos: CatalogPhotoItem[];
  missing: CatalogMissingPhoto[];
  /** "Nome — Marca", "(ID n)" appended when labels repeat. */
  products: string[];
}

/** Empty product removes the link of that photo. Product accepts a label, a unique name or "ID n". */
export interface PhotoLinkInput {
  photo: string;
  product: string | null;
  slot: PhotoSlot;
}

export interface MessageResponse {
  message: string;
}

export interface PhotoUploadResponse {
  message: string;
  name: string;
}

export interface PhotoLinksResponse {
  message: string;
  warnings: string[];
}

export interface ApiErrorBody {
  error: string;
  warnings?: string[];
}
