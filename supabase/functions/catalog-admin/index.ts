/**
 * Seller area of the catalog (port of CatalogAdminController.cs): status, spreadsheet download/preview/publish/undo and the product
 * photos.
 * Every call needs the seller token from seller-auth.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readBearerToken, verifySellerToken } from "../_shared/auth.ts";
import { loadCatalogState, loadPhotoLibrary, loadShownCatalog, loadVersionRecords } from "../_shared/catalog.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { check, getDb } from "../_shared/db.ts";
import { HttpError, json, readJsonBody, requireEnv, requireMethod, serve } from "../_shared/http.ts";
import { MAX_IMAGE_BYTES, validateImage } from "../_shared/image-validator.ts";
import { getPhotoUsage } from "../_shared/photo-usage.ts";
import { normalizePhotoName, PHOTO_CONTENT_TYPES, type PhotoLibrary, planLinkUpdate } from "../_shared/photos.ts";
import { describeProduct, findProduct, getProducts, type ProductOption } from "../_shared/products.ts";
import { toPerfumes, validRecords } from "../_shared/perfumes.ts";
import { getExtension, getFileName, getFileNameWithoutExtension } from "../_shared/profile.ts";
import {
  compareCatalogs,
  countUnchanged,
  DRAFT_EMPTY_MESSAGE,
  DRAFT_EXPIRED_MESSAGE,
  NO_PREVIOUS_MESSAGE,
  PUBLISHED_MESSAGE,
  REMOVED_BY_UNDO,
  RESTORED_MESSAGE,
  UNDO_OUTDATED_MESSAGE,
} from "../_shared/publisher.ts";
import type { PerfumeRecord, PhotoLink, PhotoSlot } from "../_shared/records.ts";
import { deletePhoto, getBucket, putPhoto } from "../_shared/s3.ts";
import { decodeCsv, readCatalogCsv, readCatalogXlsx } from "../_shared/spreadsheet-reader.ts";
import { spreadsheetFileName, writeCatalogXlsx, XLSX_CONTENT_TYPE } from "../_shared/spreadsheet-writer.ts";

const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024;
// Room for the multipart boundaries and headers around the file.
const MULTIPART_OVERHEAD_BYTES = 512 * 1024;
const DRAFT_LIFETIME_MS = 24 * 60 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

serve(async (request) => {
  await requireSeller(request);
  const path = new URL(request.url).pathname.replace(/\/+$/, "");
  const db = getDb();
  if (path.endsWith("/status")) {
	requireMethod(request, "GET");
	return json(request, 200, await getStatus(db));
  }

  if (path.endsWith("/spreadsheet")) {
	requireMethod(request, "GET");
	return await downloadSpreadsheet(request, db);
  }

  if (path.endsWith("/preview")) {
	requireMethod(request, "POST");
	return await preview(request, db);
  }

  if (path.endsWith("/publish")) {
	requireMethod(request, "POST");
	return json(request, 200, { message: await publish(request, db) });
  }

  if (path.endsWith("/undo")) {
	if (request.method === "GET") {
	  return json(request, 200, await previewUndo(db));
	}

	requireMethod(request, "POST");
	return json(request, 200, { message: await undo(request, db) });
  }

  if (path.endsWith("/photos/links")) {
	requireMethod(request, "POST");
	return json(request, 200, await linkPhotos(request, db));
  }

  if (path.endsWith("/photos/delete")) {
	requireMethod(request, "POST");
	return json(request, 200, { message: await removePhoto(request, db) });
  }

  if (path.endsWith("/photos")) {
	if (request.method === "GET") {
	  return json(request, 200, await getPhotos(db));
	}

	requireMethod(request, "POST");
	return json(request, 200, await uploadPhoto(request));
  }

  throw new HttpError(404, "Rota não encontrada.");
});

async function requireSeller(request: Request): Promise<void> {
  const secret = requireEnv("SELLER_TOKEN_SECRET");
  const token = readBearerToken(request);
  if (token === null || (await verifySellerToken(token, secret)) === null) {
	throw new HttpError(401, "Sessão expirada. Entre novamente.");
  }
}

async function getStatus(db: SupabaseClient) {
  const [shown, photos] = await Promise.all([loadShownCatalog(db), loadPhotoLibrary(db)]);
  return {
	perfumeCount: validRecords(shown.records).length,
	publishedAt: shown.state.current?.publishedAt ?? null,
	publishedFileName: shown.state.current?.sourceFileName ?? null,
	hasPrevious: shown.state.previous !== null,
	previousPublishedAt: shown.state.previous?.publishedAt ?? null,
	storeName: getBucket(),
	photoCount: photos.count,
	missingPhotoCount: getPhotoUsage(shown.records, photos).missing.length,
  };
}

/** The catalog on the site as an .xlsx file in the template layout, ready to edit and upload again. */
async function downloadSpreadsheet(request: Request, db: SupabaseClient): Promise<Response> {
  const shown = await loadShownCatalog(db);
  const fileName = spreadsheetFileName();
  return new Response(writeCatalogXlsx(validRecords(shown.records)), {
	status: 200,
	headers: {
	  ...corsHeaders(request),
	  "Content-Type": XLSX_CONTENT_TYPE,
	  "Content-Disposition": `attachment; filename="${fileName}"`,
	  "Cache-Control": "no-store",
	},
  });
}

async function preview(request: Request, db: SupabaseClient): Promise<Response> {
  const fail = (status: number, error: string, warnings: string[] = []) => json(request, status, { error, warnings });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_SPREADSHEET_BYTES + MULTIPART_OVERHEAD_BYTES) {
	return fail(400, "A planilha deve ter no máximo 10 MB.");
  }

  const file = await readFormFile(request, "spreadsheet");
  if (file === null || file.size === 0) {
	return fail(400, "Escolha o arquivo .xlsx ou .csv da planilha.");
  }

  const fileName = getFileName(file.name);
  const extension = getExtension(fileName);
  if (extension !== ".xlsx" && extension !== ".csv") {
	return fail(400, "O arquivo deve ser uma planilha .xlsx ou .csv (no Excel: Salvar como > Pasta de Trabalho do Excel).");
  }

  if (file.size > MAX_SPREADSHEET_BYTES) {
	return fail(400, "A planilha deve ter no máximo 10 MB.");
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const [shown, photos] = await Promise.all([loadShownCatalog(db), loadPhotoLibrary(db)]);
  const reading = extension === ".csv" ? readCatalogCsv(decodeCsv(data), photos) : readCatalogXlsx(data, fileName, photos);
  if (reading.error !== null) {
	return fail(400, reading.error, reading.warnings);
  }

  check(
	await db.from("catalog_drafts").delete().lt("created_at", new Date(Date.now() - DRAFT_LIFETIME_MS).toISOString()),
	"apagar as prévias vencidas",
  );
  const draft = check(
	await db.from("catalog_drafts")
	  .insert({ file_name: fileName, perfumes: reading.perfumes, warnings: reading.warnings })
	  .select("id")
	  .single(),
	"guardar a prévia",
  ) as { id: string };

  const changes = compareCatalogs(shown.records, reading.perfumes);
  return json(request, 200, {
	draftId: draft.id,
	fileName,
	perfumeCount: reading.perfumes.length,
	unchangedCount: countUnchanged(reading.perfumes, changes),
	isFirstPublication: shown.state.current === null,
	changes,
	warnings: reading.warnings,
  });
}

async function publish(request: Request, db: SupabaseClient): Promise<string> {
  const body = await readJsonBody(request);
  const draftId = typeof body.draftId === "string" ? body.draftId.trim() : "";
  if (!UUID_PATTERN.test(draftId)) {
	throw new HttpError(400, DRAFT_EXPIRED_MESSAGE);
  }

  const { data, error } = await db.rpc("publish_catalog", { p_draft_id: draftId });
  if (error) {
	if (error.code === "DF001") {
	  throw new HttpError(400, DRAFT_EXPIRED_MESSAGE);
	}

	if (error.code === "DF002") {
	  throw new HttpError(400, DRAFT_EMPTY_MESSAGE);
	}

	console.error("publish_catalog failed:", error);
	throw new HttpError(500, `Não foi possível publicar: ${error.message}`);
  }

  return PUBLISHED_MESSAGE(Number(data));
}

/** What the site would show after undo: the previous version compared with the current one. */
async function previewUndo(db: SupabaseClient) {
  const state = await loadCatalogState(db);
  if (state.current === null || state.previous === null) {
    throw new HttpError(400, NO_PREVIOUS_MESSAGE);
  }

  const [current, previous] = await Promise.all([
    loadVersionRecords(db, state.current.id),
    loadVersionRecords(db, state.previous.id),
  ]);
  const changes = compareCatalogs(current, previous, REMOVED_BY_UNDO);
  return {
    currentVersionId: state.current.id,
    currentPublishedAt: state.current.publishedAt,
    currentFileName: state.current.sourceFileName,
    previousPublishedAt: state.previous.publishedAt,
    previousFileName: state.previous.sourceFileName,
    perfumeCount: validRecords(previous).length,
    unchangedCount: countUnchanged(previous, changes),
    changes,
  };
}

/** With currentVersionId (from the undo preview), refuses to undo when another publication happened after the preview. */
async function undo(request: Request, db: SupabaseClient): Promise<string> {
  const body = await readJsonBody(request);
  if (body.currentVersionId !== undefined) {
    const state = await loadCatalogState(db);
    if (state.current?.id !== Number(body.currentVersionId)) {
      throw new HttpError(409, UNDO_OUTDATED_MESSAGE);
    }
  }

  const { data, error } = await db.rpc("undo_catalog");
  if (error) {
	if (error.code === "DF003") {
	  throw new HttpError(400, NO_PREVIOUS_MESSAGE);
	}

	console.error("undo_catalog failed:", error);
	throw new HttpError(500, `Não foi possível desfazer: ${error.message}`);
  }

  return RESTORED_MESSAGE(Number(data));
}

async function getPhotos(db: SupabaseClient) {
  const [shown, photos] = await Promise.all([loadShownCatalog(db), loadPhotoLibrary(db)]);
  const products = getProductOptions(shown.records, photos);
  const usage = getPhotoUsage(shown.records, photos);
  return {
	photos: photos.getAll().map((photo) => {
	  const link = photos.getLink(photo.name);
	  return {
		name: photo.name,
		url: photos.findUrl(photo.name) ?? photos.getUrl(photo.name),
		size: photo.size,
		updatedAt: photo.updatedAt.toISOString(),
		usedBy: usage.used.get(photo.name) ?? [],
		linkedProduct: link === null ? null : describeProduct(products, link.perfumeId),
		linkedSlot: link?.slot ?? "Bottle",
	  };
	}),
	missing: usage.missing,
	products: products.map((product) => product.label),
  };
}

/** Saves the perfume chosen for each photo; rows whose product is not found keep their previous link. */
async function linkPhotos(request: Request, db: SupabaseClient): Promise<{ message: string; warnings: string[] }> {
  const body = await readJsonBody(request);
  const inputs = Array.isArray(body.links) ? body.links : [];
  const [shown, photos] = await Promise.all([loadShownCatalog(db), loadPhotoLibrary(db)]);
  const products = getProductOptions(shown.records, photos);
  const changedPhotos: string[] = [];
  const newLinks: PhotoLink[] = [];
  const problems: string[] = [];

  for (const input of inputs) {
	const photo = typeof input?.photo === "string" ? input.photo : null;
	const slot = input?.slot as PhotoSlot;
	if (photo === null || !photos.has(photo) || (slot !== "Bottle" && slot !== "Box")) {
	  continue;
	}

	const current = photos.getLink(photo);
	const text = typeof input.product === "string" ? input.product.trim() : "";
	if (text.length === 0) {
	  if (current !== null) {
		changedPhotos.push(photo);
	  }

	  continue;
	}

	const perfumeId = findProduct(products, text);
	if (perfumeId === null) {
	  problems.push(`${photo}: produto "${text}" não encontrado; escolha um nome da lista.`);
	  continue;
	}

	if (current === null || current.perfumeId !== perfumeId || current.slot !== slot) {
	  changedPhotos.push(photo);
	  newLinks.push({ photo, perfumeId, slot });
	}
  }

  if (changedPhotos.length === 0) {
	return { message: "Nenhuma associação foi alterada.", warnings: problems };
  }

  const plan = planLinkUpdate(photos.getAllLinks(), changedPhotos, newLinks);
  check(
	await db.rpc("save_photo_links", {
	  p_remove: plan.remove,
	  p_links: plan.insert.map((link) => ({ photo: link.photo, perfume_id: link.perfumeId, slot: link.slot })),
	}),
	"salvar as associações das fotos",
  );

  const notes = plan.unlinked.map((old) =>
	`A foto ${old.photo} deixou de ser ${old.slot === "Box" ? "a caixa" : "o frasco"} de ${
	  describeProduct(products, old.perfumeId)
	} (cada perfume tem uma foto de frasco e uma de caixa).`
  );
  return {
	message: changedPhotos.length === 1 ? "1 associação salva." : `${changedPhotos.length} associações salvas.`,
	warnings: [...notes, ...problems],
  };
}

/** One photo per request (the page sends them one by one, already reduced in the browser). */
async function uploadPhoto(request: Request): Promise<{ message: string; name: string }> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + MULTIPART_OVERHEAD_BYTES) {
	throw new HttpError(400, "A imagem deve ter no máximo 5 MB.");
  }

  const file = await readFormFile(request, "photo");
  if (file === null || file.size === 0) {
	throw new HttpError(400, "Nenhum arquivo recebido.");
  }

  if (file.size > MAX_IMAGE_BYTES) {
	throw new HttpError(400, "A imagem deve ter no máximo 5 MB.");
  }

  const name = normalizePhotoName(file.name);
  const contentType = PHOTO_CONTENT_TYPES[getExtension(name)];
  if (getFileNameWithoutExtension(name).length === 0 || contentType === undefined) {
	throw new HttpError(400, "Formato inválido. Use JPG, PNG ou WEBP.");
  }

  const content = new Uint8Array(await file.arrayBuffer());
  const error = validateImage(name, content);
  if (error !== null) {
	throw new HttpError(400, error);
  }

  try {
	await putPhoto(name, content, contentType);
  } catch (failure) {
	// The original page shows upload failures next to the file, as a rejected upload.
	if (failure instanceof HttpError && failure.status === 502) {
	  throw new HttpError(400, failure.message);
	}

	throw failure;
  }

  return { message: `Enviada como ${name}`, name };
}

async function removePhoto(request: Request, db: SupabaseClient): Promise<string> {
  const body = await readJsonBody(request);
  const name = typeof body.name === "string" ? body.name : "";
  if (name.trim().length === 0) {
	throw new HttpError(400, "Foto não encontrada.");
  }

  const photos = await loadPhotoLibrary(db);
  if (!photos.has(name)) {
	throw new HttpError(400, "Foto não encontrada.");
  }

  await deletePhoto(name);
  check(await db.from("photo_links").delete().eq("photo", name), "remover a associação da foto");
  return `Foto ${name} excluída.`;
}

function getProductOptions(records: readonly PerfumeRecord[], photos: PhotoLibrary): ProductOption[] {
  return getProducts(toPerfumes(records, photos));
}

async function readFormFile(request: Request, field: string): Promise<File | null> {
  let form: FormData;
  try {
	form = await request.formData();
  } catch {
	return null;
  }

  const value = form.get(field);
  return value instanceof File ? value : null;
}
