import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, functionsBaseUrl, MISSING_CONFIG_MESSAGE } from './client';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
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
