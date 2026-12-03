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

function baseUrl(): string {
  return (import.meta.env.VITE_FUNCTIONS_URL ?? '').replace(/\/+$/, '');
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
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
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
	response = await fetch(`${baseUrl()}${path}`, {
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

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
	try {
	  payload = JSON.parse(text);
	} catch {
	  payload = null;
	}
  }

  if (!response.ok) {
	if (response.status === 401 && options.seller) {
	  clearToken();
	  unauthorizedHandler();
	}

	const message = isApiErrorBody(payload) ? payload.error : GENERIC_ERROR_MESSAGE;
	throw new ApiError(message, response.status, readWarnings(payload));
  }

  return payload as T;
}

export const api = {
  getCatalog: (signal?: AbortSignal) => request<CatalogResponse>('/catalog', { signal }),

  sellerAuth: (pin: string) =>
	request<SellerAuthResponse>('/seller-auth', { method: 'POST', json: { pin } }),

  getStatus: (signal?: AbortSignal) =>
	request<CatalogStatus>('/catalog-admin/status', { seller: true, signal }),

  previewCatalog: (spreadsheet: File) => {
	const form = new FormData();
	form.append('spreadsheet', spreadsheet, spreadsheet.name);
	return request<CatalogPreview>('/catalog-admin/preview', { method: 'POST', form, seller: true });
  },

  publishCatalog: (draftId: string) =>
	request<MessageResponse>('/catalog-admin/publish', { method: 'POST', json: { draftId }, seller: true }),

  undoCatalog: () => request<MessageResponse>('/catalog-admin/undo', { method: 'POST', seller: true }),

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
