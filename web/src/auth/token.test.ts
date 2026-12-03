import { describe, expect, it } from 'vitest';
import { jwtExpiringIn, makeJwt } from '../test/fixtures';
import {
  clearToken,
  decodeJwtPayload,
  getTokenExpiry,
  getValidToken,
  isTokenValid,
  safeReturnUrl,
  setToken,
  subscribeToken,
  TOKEN_STORAGE_KEY,
} from './token';

describe('seller token', () => {
  it('decodes the payload and the expiry', () => {
	const token = makeJwt({ exp: 1_700_000_000, name: 'ação' });
	expect(decodeJwtPayload(token)).toMatchObject({ name: 'ação' });
	expect(getTokenExpiry(token)).toBe(1_700_000_000_000);
  });

  it('checks "exp" against the current time', () => {
	const now = Date.now();
	expect(isTokenValid(jwtExpiringIn(60, now), now)).toBe(true);
	expect(isTokenValid(jwtExpiringIn(-1, now), now)).toBe(false);
  });

  it('rejects malformed tokens and tokens without exp', () => {
	expect(isTokenValid(null)).toBe(false);
	expect(isTokenValid('abc')).toBe(false);
	expect(isTokenValid('a.!!!.c')).toBe(false);
	expect(isTokenValid(makeJwt({ sub: 'seller' }))).toBe(false);
	expect(isTokenValid(makeJwt({ exp: 'soon' }))).toBe(false);
  });

  it('stores, validates and clears the token, notifying listeners', () => {
	let calls = 0;
	const unsubscribe = subscribeToken(() => {
	  calls++;
	});

	const valid = jwtExpiringIn(3600);
	setToken(valid);
	expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(valid);
	expect(getValidToken()).toBe(valid);

	setToken(jwtExpiringIn(-10));
	expect(getValidToken()).toBeNull();

	clearToken();
	expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
	expect(calls).toBe(3);
	unsubscribe();
  });

  it('accepts only local return URLs outside the login page', () => {
	expect(safeReturnUrl('/admin/male?x=1')).toBe('/admin/male?x=1');
	expect(safeReturnUrl('https://evil.example')).toBe('/admin');
	expect(safeReturnUrl('//evil.example')).toBe('/admin');
	expect(safeReturnUrl('/\\evil.example')).toBe('/admin');
	expect(safeReturnUrl('/admin/login?returnUrl=/admin')).toBe('/admin');
	expect(safeReturnUrl(null)).toBe('/admin');
  });
});
