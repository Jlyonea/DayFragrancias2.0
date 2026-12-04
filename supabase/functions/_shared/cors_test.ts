import assert from "node:assert/strict";
import { corsHeaders } from "./cors.ts";

function request(origin?: string): Request {
  return new Request("http://localhost/", { headers: origin === undefined ? {} : { Origin: origin } });
}

Deno.test("corsHeaders allows any origin when none is configured", () => {
  const headers = corsHeaders(request("https://site.test"), " ");
  assert.equal(headers["Access-Control-Allow-Origin"], "*");
  assert.equal(headers["Vary"], undefined);
  assert.match(headers["Access-Control-Allow-Headers"], /authorization/);
  assert.equal(headers["Access-Control-Expose-Headers"], "content-disposition");
});

Deno.test("corsHeaders echoes only configured origins", () => {
  const allowed = "https://dayfrag.vercel.app/, http://localhost:5173";
  assert.equal(corsHeaders(request("https://dayfrag.vercel.app"), allowed)["Access-Control-Allow-Origin"], "https://dayfrag.vercel.app");
  assert.equal(corsHeaders(request("http://localhost:5173"), allowed)["Access-Control-Allow-Origin"], "http://localhost:5173");
  assert.equal(corsHeaders(request("https://evil.test"), allowed)["Access-Control-Allow-Origin"], undefined);
  assert.equal(corsHeaders(request(), allowed)["Access-Control-Allow-Origin"], undefined);
  assert.equal(corsHeaders(request("https://evil.test"), allowed)["Vary"], "Origin");
});
