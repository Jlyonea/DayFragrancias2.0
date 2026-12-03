import assert from "node:assert/strict";
import {
  constantTimeEquals,
  getClientIp,
  isValidPin,
  readBearerToken,
  SELLER_ROLE,
  signSellerToken,
  TOKEN_LIFETIME_SECONDS,
  verifySellerToken,
} from "./auth.ts";

const SECRET = "test-secret-not-used-anywhere";
const NOW = new Date("2026-01-10T12:00:00Z");

function base64Url(text: string): string {
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

Deno.test("signSellerToken creates an HS256 token valid for 30 days", async () => {
  const { token, expiresAt } = await signSellerToken(SECRET, NOW);
  assert.equal(token.split(".").length, 3);
  assert.equal(TOKEN_LIFETIME_SECONDS, 30 * 24 * 60 * 60);
  assert.equal(expiresAt.getTime(), NOW.getTime() + TOKEN_LIFETIME_SECONDS * 1000);

  const header = JSON.parse(atob(token.split(".")[0].replaceAll("-", "+").replaceAll("_", "/")));
  assert.deepEqual(header, { alg: "HS256", typ: "JWT" });

  const claims = await verifySellerToken(token, SECRET, NOW);
  assert.ok(claims !== null);
  assert.equal(claims.sub, "seller");
  assert.equal(claims.role, SELLER_ROLE);
  assert.equal(claims.iat, NOW.getTime() / 1000);
  assert.equal(claims.exp, claims.iat + TOKEN_LIFETIME_SECONDS);
});

Deno.test("verifySellerToken refuses expired tokens", async () => {
  const { token, expiresAt } = await signSellerToken(SECRET, NOW);
  assert.ok((await verifySellerToken(token, SECRET, new Date(expiresAt.getTime() - 1000))) !== null);
  assert.equal(await verifySellerToken(token, SECRET, expiresAt), null);
  assert.equal(await verifySellerToken(token, SECRET, new Date(expiresAt.getTime() + 1000)), null);
});

Deno.test("verifySellerToken refuses another secret and tampered tokens", async () => {
  const { token } = await signSellerToken(SECRET, NOW);
  const [header, payload, signature] = token.split(".");
  assert.equal(await verifySellerToken(token, "other-secret", NOW), null);

  const claims = JSON.parse(atob(payload.replaceAll("-", "+").replaceAll("_", "/")));
  const longer = base64Url(JSON.stringify({ ...claims, exp: claims.exp + 1000 }));
  assert.equal(await verifySellerToken(`${header}.${longer}.${signature}`, SECRET, NOW), null);

  const flipped = (signature[0] === "A" ? "B" : "A") + signature.substring(1);
  assert.equal(await verifySellerToken(`${header}.${payload}.${flipped}`, SECRET, NOW), null);

  const none = base64Url(JSON.stringify({ alg: "none", typ: "JWT" }));
  assert.equal(await verifySellerToken(`${none}.${payload}.`, SECRET, NOW), null);
  assert.equal(await verifySellerToken(`${none}.${payload}.${signature}`, SECRET, NOW), null);
});

Deno.test("verifySellerToken refuses malformed tokens", async () => {
  for (const token of ["", "abc", "a.b", "a.b.c", "a.b.c.d", "***.***.***", `${base64Url("{}")}.${base64Url("{}")}.x`]) {
	assert.equal(await verifySellerToken(token, SECRET, NOW), null, token);
  }
});

Deno.test("verifySellerToken refuses a validly signed token without the seller role", async () => {
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const iat = Math.floor(NOW.getTime() / 1000);
  const payload = base64Url(JSON.stringify({ sub: "seller", role: "Admin", iat, exp: iat + 60 }));
  const key = await crypto.subtle.importKey(
	"raw",
	new TextEncoder().encode(SECRET),
	{ name: "HMAC", hash: "SHA-256" },
	false,
	["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${header}.${payload}`)));
  const token = `${header}.${payload}.${base64Url(String.fromCharCode(...signature))}`;
  assert.equal(await verifySellerToken(token, SECRET, NOW), null);
});

Deno.test("isValidPin compares the trimmed PIN", async () => {
  assert.equal(await isValidPin("1234", "1234"), true);
  assert.equal(await isValidPin(" 1234 ", "1234 "), true);
  assert.equal(await isValidPin("1235", "1234"), false);
  assert.equal(await isValidPin("12345", "1234"), false);
  assert.equal(await isValidPin("", "1234"), false);
  assert.equal(await isValidPin(null, "1234"), false);
  assert.equal(await isValidPin("1234", "  "), false);
});

Deno.test("constantTimeEquals compares bytes", () => {
  assert.equal(constantTimeEquals(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true);
  assert.equal(constantTimeEquals(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4])), false);
  assert.equal(constantTimeEquals(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3])), false);
});

Deno.test("readBearerToken reads the Authorization header", () => {
  const request = (value?: string) =>
	new Request("http://localhost/", { headers: value === undefined ? {} : { Authorization: value } });
  assert.equal(readBearerToken(request("Bearer abc.def.ghi")), "abc.def.ghi");
  assert.equal(readBearerToken(request("bearer   abc ")), "abc");
  assert.equal(readBearerToken(request("Basic abc")), null);
  assert.equal(readBearerToken(request("Bearer")), null);
  assert.equal(readBearerToken(request()), null);
});

Deno.test("getClientIp uses the first forwarded address", () => {
  const request = (headers: Record<string, string>) => new Request("http://localhost/", { headers });
  assert.equal(getClientIp(request({ "X-Forwarded-For": " 1.2.3.4 , 10.0.0.1" })), "1.2.3.4");
  assert.equal(getClientIp(request({ "CF-Connecting-IP": "5.6.7.8" })), "5.6.7.8");
  assert.equal(getClientIp(request({})), "unknown");
});
