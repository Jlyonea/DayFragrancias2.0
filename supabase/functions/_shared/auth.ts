/** Seller session token: compact JWT (HS256) signed with SELLER_TOKEN_SECRET, plus the PIN check (port of SellerPinValidator.cs). */

export const TOKEN_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
export const SELLER_ROLE = "Seller";

export interface SellerToken {
  token: string;
  expiresAt: Date;
}

export interface SellerClaims {
  sub: string;
  role: string;
  iat: number;
  exp: number;
}

const encoder = new TextEncoder();

export async function signSellerToken(secret: string, now: Date = new Date()): Promise<SellerToken> {
  const iat = Math.floor(now.getTime() / 1000);
  const claims: SellerClaims = { sub: "seller", role: SELLER_ROLE, iat, exp: iat + TOKEN_LIFETIME_SECONDS };
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = base64UrlEncode(encoder.encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(`${header}.${payload}`));
  return { token: `${header}.${payload}.${base64UrlEncode(new Uint8Array(signature))}`, expiresAt: new Date(claims.exp * 1000) };
}

/** Claims of a valid, unexpired seller token, or null. */
export async function verifySellerToken(token: string, secret: string, now: Date = new Date()): Promise<SellerClaims | null> {
  const parts = token.split(".");
  if (parts.length !== 3) {
	return null;
  }

  try {
	const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));
	if (header?.alg !== "HS256") {
	  return null;
	}

	const valid = await crypto.subtle.verify(
	  "HMAC",
	  await hmacKey(secret),
	  base64UrlDecode(parts[2]),
	  encoder.encode(`${parts[0]}.${parts[1]}`),
	);
	if (!valid) {
	  return null;
	}

	const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]))) as SellerClaims;
	if (claims?.role !== SELLER_ROLE || typeof claims.exp !== "number" || claims.exp * 1000 <= now.getTime()) {
	  return null;
	}

	return claims;
  } catch {
	return null;
  }
}

/** Token from "Authorization: Bearer <token>", or null. */
export function readBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  return match === null ? null : match[1];
}

/** Compares the typed PIN with the configured one through SHA-256 hashes, in constant time. */
export async function isValidPin(typed: string | null | undefined, configured: string): Promise<boolean> {
  const expected = configured.trim();
  if (expected.length === 0 || typed == null || typed.trim().length === 0) {
	return false;
  }

  const [expectedHash, typedHash] = await Promise.all([
	crypto.subtle.digest("SHA-256", encoder.encode(expected)),
	crypto.subtle.digest("SHA-256", encoder.encode(typed.trim())),
  ]);
  return constantTimeEquals(new Uint8Array(expectedHash), new Uint8Array(typedHash));
}

export function constantTimeEquals(first: Uint8Array, second: Uint8Array): boolean {
  if (first.length !== second.length) {
	return false;
  }

  let difference = 0;
  for (let index = 0; index < first.length; index++) {
	difference |= first[index] ^ second[index];
  }

  return difference === 0;
}

/** Client IP for the login rate limit: first X-Forwarded-For entry, then CF-Connecting-IP. */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) {
	return forwarded;
  }

  return request.headers.get("cf-connecting-ip")?.trim() || "unknown";
}

function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
	binary += String.fromCharCode(byte);
  }

  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function base64UrlDecode(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) {
	throw new Error("Invalid base64url.");
  }

  const base64 = text.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
	bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}
