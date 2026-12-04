# API (Supabase Edge Functions)

Base URL: `${SUPABASE_URL}/functions/v1` (front-end env var `VITE_FUNCTIONS_URL`).
All bodies are JSON (`application/json; charset=utf-8`) unless noted. Errors always return `{ "error": string }`
(plus optional extra fields) with a 4xx/5xx status. Every function answers CORS preflight (`OPTIONS`) and sends
`Cache-Control: no-store`.

Seller/admin calls send `Authorization: Bearer <token>` (token from `seller-auth`). Missing, invalid or expired
token → `401 { "error": "Sessão expirada. Entre novamente." }`; the SPA then drops the token and goes to `/admin/login`.

## Types

```ts
/** Unisex perfumes are listed in both the male and the female catalogs. */
type Gender = "Male" | "Female" | "Unisex";
type PhotoSlot = "Bottle" | "Box";

interface PerfumeSize { label: string; price: number; stock: number }

/** Perfume ready to show: images already resolved (linked photo > spreadsheet cell > sample image > default). */
interface Perfume {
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
  bottleImageUrl: string;        // absolute URL (photo) or site path ("/images/perfumes/male-1.svg")
  boxImageUrl: string | null;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  occasions: string[];           // seasons/times of day already removed
  sizes: PerfumeSize[];          // only label != "" and price > 0; stock >= 0
}

type CatalogChangeKind = "Added" | "Removed" | "Changed";
interface CatalogChange { kind: CatalogChangeKind; id: number; name: string; details: string[] }
```

## `catalog` (public)

`GET /catalog` → `200 { perfumes: Perfume[], publishedAt: string | null }`

Current published version; before the first publication, the bundled sample catalog (`publishedAt: null`).

## `seller-auth` (public)

`POST /seller-auth` body `{ pin: string }`
- `200 { token: string, expiresAt: string }` (token valid 30 days)
- `400 { error: "Informe o PIN." }`
- `401 { error: "PIN inválido." }`
- `429 { error: "Muitas tentativas. Aguarde um minuto e tente novamente." }` (5 attempts per minute per IP)

## `catalog-admin` (seller token required)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/catalog-admin/status` | – | `200 CatalogStatus` |
| GET | `/catalog-admin/spreadsheet` | – | `200` .xlsx file (`Content-Disposition: attachment; filename="catalogo-dayfragrancias-AAAA-MM-DD.xlsx"`) |
| POST | `/catalog-admin/preview` | `multipart/form-data`, field `spreadsheet` (.xlsx or .csv, max 10 MB) | `200 CatalogPreview` / `400 { error, warnings: string[] }` |
| POST | `/catalog-admin/publish` | `{ draftId: string }` | `200 { message }` / `400 { error }` |
| GET | `/catalog-admin/undo` | – | `200 UndoPreview` / `400 { error }` (no previous version) |
| POST | `/catalog-admin/undo` | `{ currentVersionId?: number }` (from `UndoPreview`) | `200 { message }` / `400 { error }` / `409 { error }` (catalog changed after the preview) |
| GET | `/catalog-admin/photos` | – | `200 CatalogPhotos` |
| POST | `/catalog-admin/photos` | `multipart/form-data`, field `photo` (one file, jpg/jpeg/png/webp, max 5 MB) | `200 { message, name }` / `400 { error }` |
| POST | `/catalog-admin/photos/links` | `{ links: PhotoLinkInput[] }` | `200 { message, warnings: string[] }` / `400 { error }` |
| POST | `/catalog-admin/photos/delete` | `{ name: string }` | `200 { message }` / `400 { error }` |

`/catalog-admin/spreadsheet` writes the catalog on the site (the sample catalog before the first publication) into the template
`docs/catalogo/planilha-modelo-catalogo.xlsx`, embedded in `_shared/catalog-template.ts`: tabs Perfumes and Tamanhos with the
current data, lists, validations and instructions kept, so the file can be edited and uploaded again. Inactive perfumes are not
stored when a spreadsheet is published, so they are not in the file. After changing the template, regenerate the embedded copy with
`deno run --allow-read --allow-write supabase/scripts/embed-catalog-template.ts` (a test fails while they differ). CORS exposes
`Content-Disposition` so the page can read the file name.

```ts
interface CatalogStatus {
  perfumeCount: number;
  publishedAt: string | null;         // null = sample catalog in use
  publishedFileName: string | null;
  hasPrevious: boolean;
  previousPublishedAt: string | null;
  storeName: string;                  // bucket name
  photoCount: number;
  missingPhotoCount: number;          // spreadsheet file names without an uploaded photo
}

interface CatalogPreview {
  draftId: string;
  fileName: string;
  perfumeCount: number;
  unchangedCount: number;
  isFirstPublication: boolean;
  changes: CatalogChange[];
  warnings: string[];
}

// Undo: the previous version (the one that comes back) compared with the current one. Removed perfumes are the ones the
// previous version did not have.
interface UndoPreview {
  currentVersionId: number;
  currentPublishedAt: string;
  currentFileName: string | null;
  previousPublishedAt: string;
  previousFileName: string | null;
  perfumeCount: number;               // perfumes of the previous version
  unchangedCount: number;
  changes: CatalogChange[];
}

interface CatalogPhotoItem {
  name: string;
  url: string;
  size: number;                        // bytes
  updatedAt: string;
  usedBy: string[];                    // perfume names whose spreadsheet cell points to this file
  linkedProduct: string | null;        // product label ("Nome — Marca") linked to this photo
  linkedSlot: PhotoSlot;               // "Bottle" when not linked
}

interface CatalogMissingPhoto { fileName: string; usedBy: string[] }

interface CatalogPhotos {
  photos: CatalogPhotoItem[];
  missing: CatalogMissingPhoto[];
  products: string[];                  // "Nome — Marca", "(ID n)" appended when labels repeat
}

/** Empty product removes the link of that photo. Product accepts a label, a unique name or "ID n". */
interface PhotoLinkInput { photo: string; product: string | null; slot: PhotoSlot }
```

Messages (pt-BR) follow the original app, e.g. `"Catálogo publicado com N perfumes."`,
`"Versão anterior restaurada (N perfumes)."`, `"A prévia expirou ou já foi publicada. Envie a planilha novamente."`,
`"Não há versão anterior para restaurar."`.
