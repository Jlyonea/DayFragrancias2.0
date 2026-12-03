/**
 * Loads the published catalog from the database (current version, or the bundled sample before the first publication) and the photo
 * snapshot used to resolve image addresses.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./db.ts";
import { PhotoLibrary } from "./photos.ts";
import type { Gender, PerfumeRecord, PhotoLink, PhotoSlot, SizeRecord } from "./records.ts";
import { listPhotos, photoPublicUrl } from "./s3.ts";
import samplePerfumes from "./sample-perfumes.json" with { type: "json" };

const PAGE_SIZE = 1000;

export interface VersionInfo {
  id: number;
  publishedAt: string;
  sourceFileName: string | null;
}

export interface CatalogState {
  current: VersionInfo | null;
  previous: VersionInfo | null;
}

export interface ShownCatalog {
  state: CatalogState;
  /** Records of the current version, or of the sample catalog when nothing was published. */
  records: PerfumeRecord[];
}

export function getSampleRecords(): PerfumeRecord[] {
  return structuredClone(samplePerfumes as PerfumeRecord[]);
}

export async function loadCatalogState(db: SupabaseClient): Promise<CatalogState> {
  const state = check(
	await db.from("catalog_state").select("current_version_id, previous_version_id").eq("id", 1).maybeSingle(),
	"ler o estado do catálogo",
  ) as { current_version_id: number | null; previous_version_id: number | null } | null;
  const ids = [state?.current_version_id, state?.previous_version_id].filter((id): id is number => id != null);
  if (ids.length === 0) {
	return { current: null, previous: null };
  }

  const versions = check(
	await db.from("catalog_versions").select("id, published_at, source_file_name").in("id", ids),
	"ler as versões do catálogo",
  ) as { id: number; published_at: string; source_file_name: string | null }[];
  const find = (id: number | null | undefined): VersionInfo | null => {
	const version = versions.find((candidate) => candidate.id === id);
	return version === undefined
	  ? null
	  : { id: version.id, publishedAt: new Date(version.published_at).toISOString(), sourceFileName: version.source_file_name };
  };

  return { current: find(state?.current_version_id), previous: find(state?.previous_version_id) };
}

export async function loadShownCatalog(db: SupabaseClient): Promise<ShownCatalog> {
  const state = await loadCatalogState(db);
  const records = state.current === null ? getSampleRecords() : await loadVersionRecords(db, state.current.id);
  return { state, records };
}

interface PerfumeRow {
  id: number;
  name: string;
  brand: string;
  gender: Gender;
  is_featured: boolean;
  olfactory_family: string;
  description: string;
  concentration: string;
  longevity: string;
  projection: string;
  seasons: string[];
  times_of_day: string[];
  top_notes: string[];
  heart_notes: string[];
  base_notes: string[];
  occasions: string[];
  bottle_image: string | null;
  box_image: string | null;
}

interface SizeRow {
  perfume_id: number;
  label: string;
  price: number | string;
  stock: number;
}

export async function loadVersionRecords(db: SupabaseClient, versionId: number): Promise<PerfumeRecord[]> {
  const perfumes = await selectAll<PerfumeRow>(
	"ler os perfumes publicados",
	(from, to) =>
	  db.from("perfumes")
		.select(
		  "id, name, brand, gender, is_featured, olfactory_family, description, concentration, longevity, projection, seasons, times_of_day, top_notes, heart_notes, base_notes, occasions, bottle_image, box_image",
		)
		.eq("version_id", versionId)
		.order("position")
		.range(from, to),
  );
  const sizes = await selectAll<SizeRow>(
	"ler os tamanhos publicados",
	(from, to) =>
	  db.from("perfume_sizes")
		.select("perfume_id, label, price, stock")
		.eq("version_id", versionId)
		.order("perfume_id")
		.order("position")
		.range(from, to),
  );

  const sizesByPerfume = new Map<number, SizeRecord[]>();
  for (const size of sizes) {
	const list = sizesByPerfume.get(size.perfume_id) ?? [];
	sizesByPerfume.set(size.perfume_id, list);
	list.push({ label: size.label, price: Number(size.price), stock: size.stock });
  }

  return perfumes.map((row) => ({
	id: row.id,
	name: row.name,
	brand: row.brand,
	gender: row.gender,
	isFeatured: row.is_featured,
	olfactoryFamily: row.olfactory_family,
	description: row.description,
	concentration: row.concentration,
	longevity: row.longevity,
	projection: row.projection,
	seasons: row.seasons,
	timesOfDay: row.times_of_day,
	bottleImagePath: row.bottle_image,
	boxImagePath: row.box_image,
	topNotes: row.top_notes,
	heartNotes: row.heart_notes,
	baseNotes: row.base_notes,
	occasions: row.occasions,
	sizes: sizesByPerfume.get(row.id) ?? [],
  }));
}

export async function loadPhotoLinks(db: SupabaseClient): Promise<PhotoLink[]> {
  const rows = await selectAll<{ photo: string; perfume_id: number; slot: PhotoSlot }>(
	"ler as associações de fotos",
	(from, to) => db.from("photo_links").select("photo, perfume_id, slot").order("photo").range(from, to),
  );
  return rows.map((row) => ({ photo: row.photo, perfumeId: row.perfume_id, slot: row.slot }));
}

/**
 * Photos in the bucket plus their links. With tolerant = true (public catalog) a storage failure is logged and the catalog is shown
 * with the spreadsheet images and the sample illustrations only.
 */
export async function loadPhotoLibrary(db: SupabaseClient, tolerant = false): Promise<PhotoLibrary> {
  const links = await loadPhotoLinks(db);
  try {
	return new PhotoLibrary(await listPhotos(), links, photoPublicUrl);
  } catch (error) {
	if (!tolerant) {
	  throw error;
	}

	console.error("Photo list unavailable; showing the catalog without uploaded photos.", error);
	return new PhotoLibrary([], links, photoPublicUrl);
  }
}

type PageQuery<T> = (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

async function selectAll<T>(action: string, query: PageQuery<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0;; from += PAGE_SIZE) {
	const page = check(await query(from, from + PAGE_SIZE - 1), action) ?? [];
	rows.push(...page);
	if (page.length < PAGE_SIZE) {
	  return rows;
	}
  }
}
