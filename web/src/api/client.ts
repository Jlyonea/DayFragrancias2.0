import { clearToken, getValidToken } from '../auth/token';
import type {
  ApiErrorBody,
  CatalogPhotos,
  CatalogPreview,
  CatalogResponse,
  CatalogStatus,
  MessageResponse,
  PhotoLinkInput,
  PhotoLinksResponse,
  PhotoUploadResponse,
  SellerAuthResponse,
  UndoPreview,
} from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly warnings: string[];

  constructor(message: string, status: number, warnings: string[] = []) {
	super(message);
	this.name = 'ApiError';
	this.status = status;
	this.warnings = warnings;
  }
}

export const SESSION_EXPIRED_MESSAGE = 'Sessão expirada. Entre novamente.';
const GENERIC_ERROR_MESSAGE = 'Não foi possível concluir. Tente novamente.';
export const MISSING_CONFIG_MESSAGE =
  'Site sem o endereço do servidor: configure VITE_FUNCTIONS_URL (https://<ref>.supabase.co/functions/v1) e publique novamente.';

type UnauthorizedHandler = () => void;

function defaultUnauthorizedHandler(): void {
  const returnUrl = window.location.pathname + window.location.search;
  window.location.assign(`/admin/login?returnUrl=${encodeURIComponent(returnUrl)}`);
}

let unauthorizedHandler: UnauthorizedHandler = defaultUnauthorizedHandler;

/** Lets the router replace the full page reload with a client-side navigation. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler ?? defaultUnauthorizedHandler;
}

/** Functions base URL; it must be absolute, otherwise the calls would hit the site itself and get its HTML page back. */
export function functionsBaseUrl(value: string | undefined = import.meta.env.VITE_FUNCTIONS_URL): string | null {
  const url = (value ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/]+/i.test(url) ? url : null;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return value !== null && typeof value === 'object' && typeof (value as { error?: unknown }).error === 'string';
}

function readWarnings(value: unknown): string[] {
  if (value === null || typeof value !== 'object') {
	return [];
  }

  const warnings = (value as { warnings?: unknown }).warnings;
  return Array.isArray(warnings) ? warnings.filter((item): item is string => typeof item === 'string') : [];
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  json?: unknown;
  form?: FormData;
  seller?: boolean;
  signal?: AbortSignal;
  accept?: string;
}

export interface DownloadedFile {
  blob: Blob;
  fileName: string;
}

const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const DEFAULT_SPREADSHEET_NAME = 'catalogo-dayfragrancias.xlsx';

/** Sends the call and throws ApiError on network and HTTP errors; the caller reads the successful body. */
async function send(path: string, options: RequestOptions = {}): Promise<Response> {
  const baseUrl = functionsBaseUrl();
  if (baseUrl === null) {
	console.error('VITE_FUNCTIONS_URL is missing or is not an absolute URL; it is read at build time.');
	throw new ApiError(MISSING_CONFIG_MESSAGE, 0);
  }

  const headers = new Headers({ Accept: options.accept ?? 'application/json' });
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (anonKey) {
	headers.set('apikey', anonKey);
  }

  let body: BodyInit | undefined;
  if (options.form) {
	body = options.form;
  } else if (options.json !== undefined) {
	headers.set('Content-Type', 'application/json; charset=utf-8');
	body = JSON.stringify(options.json);
  }

  if (options.seller) {
	const token = getValidToken();
	if (!token) {
	  clearToken();
	  unauthorizedHandler();
	  throw new ApiError(SESSION_EXPIRED_MESSAGE, 401);
	}

	headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
	response = await fetch(`${baseUrl}${path}`, {
	  method: options.method ?? 'GET',
	  headers,
	  body,
	  signal: options.signal,
	});
  } catch (error) {
	if (error instanceof DOMException && error.name === 'AbortError') {
	  throw error;
	}

	throw new ApiError(GENERIC_ERROR_MESSAGE, 0);
  }

  if (!response.ok) {
	const payload = parseJson(await response.text());
	if (response.status === 401 && options.seller) {
	  clearToken();
	  unauthorizedHandler();
	}

	const message = isApiErrorBody(payload) ? payload.error : GENERIC_ERROR_MESSAGE;
	throw new ApiError(message, response.status, readWarnings(payload));
  }

  return response;
}

function parseJson(text: string): unknown {
  if (!text) {
	return null;
  }

  try {
	return JSON.parse(text);
  } catch {
	return null;
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  const payload = parseJson(await response.text());

  // Every endpoint answers a JSON object; anything else (e.g. an HTML page) means the URL points to the wrong place.
  if (payload === null || typeof payload !== 'object') {
	console.error(`Unexpected non-JSON response from ${functionsBaseUrl()}${path}.`);
	throw new ApiError(GENERIC_ERROR_MESSAGE, response.status);
  }

  return payload as T;
}

/** File name from a Content-Disposition header (plain or RFC 5987 form), or the fallback when it is missing. */
export function readFileName(contentDisposition: string | null, fallback: string): string {
  const header = contentDisposition ?? '';
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (encoded) {
	try {
	  return decodeURIComponent(encoded[1].trim());
	} catch {
	  // Falls back to the plain file name below.
	}
  }

  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  const name = plain?.[1].trim() ?? '';
  return name.length > 0 ? name : fallback;
}

async function downloadSpreadsheet(): Promise<DownloadedFile> {
  const path = '/catalog-admin/spreadsheet';
  const response = await send(path, { seller: true, accept: `${XLSX_CONTENT_TYPE}, application/json` });
  if (!(response.headers.get('Content-Type') ?? '').includes('spreadsheetml')) {
	console.error(`Unexpected non-spreadsheet response from ${functionsBaseUrl()}${path}.`);
	throw new ApiError(GENERIC_ERROR_MESSAGE, response.status);
  }

  return {
	blob: await response.blob(),
	fileName: readFileName(response.headers.get('Content-Disposition'), DEFAULT_SPREADSHEET_NAME),
  };
}

export const api = {
  getCatalog: (signal?: AbortSignal) => request<CatalogResponse>('/catalog', { signal }),

  sellerAuth: (pin: string) =>
	request<SellerAuthResponse>('/seller-auth', { method: 'POST', json: { pin } }),

  getStatus: (signal?: AbortSignal) =>
	request<CatalogStatus>('/catalog-admin/status', { seller: true, signal }),

  downloadSpreadsheet,

  previewCatalog: (spreadsheet: File) => {
	const form = new FormData();
	form.append('spreadsheet', spreadsheet, spreadsheet.name);
	return request<CatalogPreview>('/catalog-admin/preview', { method: 'POST', form, seller: true });
  },

  publishCatalog: (draftId: string) =>
	request<MessageResponse>('/catalog-admin/publish', { method: 'POST', json: { draftId }, seller: true }),

  getUndoPreview: (signal?: AbortSignal) =>
    request<UndoPreview>('/catalog-admin/undo', { seller: true, signal }),

  /** currentVersionId comes from the undo preview; the server refuses when the catalog changed after it. */
  undoCatalog: (currentVersionId?: number) =>
    request<MessageResponse>('/catalog-admin/undo', {
      method: 'POST',
      json: currentVersionId === undefined ? undefined : { currentVersionId },
      seller: true,
    }),

  getPhotos: (signal?: AbortSignal) =>
	request<CatalogPhotos>('/catalog-admin/photos', { seller: true, signal }),

  uploadPhoto: (photo: Blob, fileName: string) => {
	const form = new FormData();
	form.append('photo', photo, fileName);
	return request<PhotoUploadResponse>('/catalog-admin/photos', { method: 'POST', form, seller: true });
  },

  savePhotoLinks: (links: PhotoLinkInput[]) =>
	request<PhotoLinksResponse>('/catalog-admin/photos/links', { method: 'POST', json: { links }, seller: true }),

  deletePhoto: (name: string) =>
	request<MessageResponse>('/catalog-admin/photos/delete', { method: 'POST', json: { name }, seller: true }),
};
