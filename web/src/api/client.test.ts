import { afterEach, describe, expect, it, vi } from 'vitest';
import { setToken } from '../auth/token';
import { jwtExpiringIn } from '../test/fixtures';
import {
  ApiError,
  api,
  DEFAULT_SPREADSHEET_NAME,
  functionsBaseUrl,
  MISSING_CONFIG_MESSAGE,
  readFileName,
  setUnauthorizedHandler,
} from './client';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
});

describe('functionsBaseUrl', () => {
  it.each([
	['https://abc.supabase.co/functions/v1', 'https://abc.supabase.co/functions/v1'],
	[' https://abc.supabase.co/functions/v1/ ', 'https://abc.supabase.co/functions/v1'],
  ])('accepts the absolute URL %s', (value, expected) => {
	expect(functionsBaseUrl(value)).toBe(expected);
  });

  it.each([undefined, '', '   ', 'abc.supabase.co/functions/v1', '/functions/v1'])('rejects %s', (value) => {
	expect(functionsBaseUrl(value)).toBeNull();
  });
});

describe('api requests', () => {
  it('fails with the configuration message when VITE_FUNCTIONS_URL is missing', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', '');
	const fetchMock = vi.fn();
	vi.stubGlobal('fetch', fetchMock);
	vi.spyOn(console, 'error').mockImplementation(() => {});

	await expect(api.getCatalog()).rejects.toThrow(MISSING_CONFIG_MESSAGE);
	expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when the server answers an HTML page instead of JSON', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', 'https://abc.supabase.co/functions/v1');
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<!doctype html><html></html>', { status: 200 })));
	vi.spyOn(console, 'error').mockImplementation(() => {});

	await expect(api.getCatalog()).rejects.toBeInstanceOf(ApiError);
  });

  it('returns the JSON body from the functions URL', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', 'https://abc.supabase.co/functions/v1/');
	const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ perfumes: [], publishedAt: null }), { status: 200 }));
	vi.stubGlobal('fetch', fetchMock);

	await expect(api.getCatalog()).resolves.toEqual({ perfumes: [], publishedAt: null });
	expect(fetchMock.mock.calls[0][0]).toBe('https://abc.supabase.co/functions/v1/catalog');
  });
});

describe('readFileName', () => {
  it.each([
	['attachment; filename="catalogo-2026-12-03.xlsx"', 'catalogo-2026-12-03.xlsx'],
	['attachment; filename=catalogo.xlsx', 'catalogo.xlsx'],
	["attachment; filename=\"x.xlsx\"; filename*=UTF-8''cat%C3%A1logo.xlsx", 'catálogo.xlsx'],
  ])('reads %s', (header, expected) => {
	expect(readFileName(header, 'padrao.xlsx')).toBe(expected);
  });

  it.each([null, '', 'attachment'])('falls back when the header is %s', (header) => {
	expect(readFileName(header, 'padrao.xlsx')).toBe('padrao.xlsx');
  });
});

describe('api.downloadSpreadsheet', () => {
  it('sends the seller token and returns the file with the server name', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', 'https://abc.supabase.co/functions/v1');
	const token = jwtExpiringIn(3600);
	setToken(token);
	const fetchMock = vi.fn().mockResolvedValue(
	  new Response(new Uint8Array([80, 75, 3, 4]), {
		status: 200,
		headers: { 'Content-Type': XLSX_TYPE, 'Content-Disposition': 'attachment; filename="catalogo-dayfragrancias-2026-12-03.xlsx"' },
	  }),
	);
	vi.stubGlobal('fetch', fetchMock);

	const file = await api.downloadSpreadsheet();

	expect(file.fileName).toBe('catalogo-dayfragrancias-2026-12-03.xlsx');
	expect(new Uint8Array(await file.blob.arrayBuffer())).toEqual(new Uint8Array([80, 75, 3, 4]));
	const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect(url).toBe('https://abc.supabase.co/functions/v1/catalog-admin/spreadsheet');
	expect(new Headers(init.headers).get('Authorization')).toBe(`Bearer ${token}`);
  });

  it('uses the default name when the header is not exposed', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', 'https://abc.supabase.co/functions/v1');
	setToken(jwtExpiringIn(3600));
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('PK', { status: 200, headers: { 'Content-Type': XLSX_TYPE } })));

	await expect(api.downloadSpreadsheet()).resolves.toMatchObject({ fileName: DEFAULT_SPREADSHEET_NAME });
  });

  it('shows the server error message', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', 'https://abc.supabase.co/functions/v1');
	setToken(jwtExpiringIn(3600));
	vi.stubGlobal(
	  'fetch',
	  vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Falha ao ler o catálogo.' }), { status: 500 })),
	);

	await expect(api.downloadSpreadsheet()).rejects.toThrow('Falha ao ler o catálogo.');
  });

  it('refuses an answer that is not a spreadsheet', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', 'https://abc.supabase.co/functions/v1');
	setToken(jwtExpiringIn(3600));
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } })));
	vi.spyOn(console, 'error').mockImplementation(() => {});

	await expect(api.downloadSpreadsheet()).rejects.toBeInstanceOf(ApiError);
  });

  it('sends the seller to the login page when there is no session', async () => {
	vi.stubEnv('VITE_FUNCTIONS_URL', 'https://abc.supabase.co/functions/v1');
	const fetchMock = vi.fn();
	vi.stubGlobal('fetch', fetchMock);
	const onUnauthorized = vi.fn();
	setUnauthorizedHandler(onUnauthorized);

	await expect(api.downloadSpreadsheet()).rejects.toMatchObject({ status: 401 });
	expect(onUnauthorized).toHaveBeenCalledOnce();
	expect(fetchMock).not.toHaveBeenCalled();
  });
});
