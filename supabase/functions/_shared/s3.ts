/** Photo files in Supabase Storage through its S3 protocol (bucket from S3_BUCKET, objects under "photos/"). */
import {
  DeleteObjectCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { HttpError, requireEnv } from "./http.ts";
import { PHOTO_FOLDER } from "./photos.ts";
import type { StoredFile } from "./records.ts";

// Photo URLs carry ?v=<update time>, so the browser and the CDN may cache them.
const PHOTO_CACHE_CONTROL = "max-age=3600";
const MAX_ERROR_LENGTH = 300;

let client: S3Client | null = null;

export function getBucket(): string {
  return Deno.env.get("S3_BUCKET")?.trim() || "catalogo";
}

/** Public address of a photo (the bucket is public), without the version query. */
export function photoPublicUrl(name: string): string {
  const base = requireEnv("SUPABASE_URL").replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/${encodeURIComponent(getBucket())}/${PHOTO_FOLDER}/${encodeURIComponent(name)}`;
}

function getClient(): S3Client {
  client ??= new S3Client({
	endpoint: requireEnv("S3_ENDPOINT"),
	region: requireEnv("S3_REGION"),
	credentials: { accessKeyId: requireEnv("S3_ACCESS_KEY_ID"), secretAccessKey: requireEnv("S3_SECRET_ACCESS_KEY") },
	forcePathStyle: true,
	requestChecksumCalculation: "WHEN_REQUIRED",
	responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

/** Files directly inside photos/ (name relative to the folder). */
export async function listPhotos(): Promise<StoredFile[]> {
  const prefix = `${PHOTO_FOLDER}/`;
  const files: StoredFile[] = [];
  let continuationToken: string | undefined;
  do {
	const page: ListObjectsV2CommandOutput = await run(
	  "listar as fotos",
	  () =>
		getClient().send(
		  new ListObjectsV2Command({ Bucket: getBucket(), Prefix: prefix, Delimiter: "/", ContinuationToken: continuationToken }),
		),
	);
	for (const item of page.Contents ?? []) {
	  const name = item.Key?.substring(prefix.length) ?? "";
	  if (name.length > 0 && !name.includes("/")) {
		files.push({ name, size: item.Size ?? 0, updatedAt: item.LastModified ?? new Date(0) });
	  }
	}

	continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);

  return files;
}

export async function putPhoto(name: string, content: Uint8Array, contentType: string): Promise<void> {
  await run(`gravar ${PHOTO_FOLDER}/${name}`, () =>
	getClient().send(
	  new PutObjectCommand({
		Bucket: getBucket(),
		Key: `${PHOTO_FOLDER}/${name}`,
		Body: content,
		ContentType: contentType,
		CacheControl: PHOTO_CACHE_CONTROL,
	  }),
	));
}

export async function deletePhoto(name: string): Promise<void> {
  await run(`excluir ${PHOTO_FOLDER}/${name}`, () =>
	getClient().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: `${PHOTO_FOLDER}/${name}` })));
}

async function run<T>(action: string, operation: () => Promise<T>): Promise<T> {
  try {
	return await operation();
  } catch (error) {
	if (error instanceof HttpError) {
	  throw error;
	}

	console.error(`Storage failed to ${action}:`, error);
	const detail = error instanceof Error ? error.message : String(error);
	const shortDetail = detail.length > MAX_ERROR_LENGTH ? detail.substring(0, MAX_ERROR_LENGTH) + "…" : detail;
	throw new HttpError(502, `O Supabase Storage recusou ${action}. Detalhe: ${shortDetail}`);
  }
}
