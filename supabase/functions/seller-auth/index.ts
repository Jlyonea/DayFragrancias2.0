/** POST /seller-auth { pin }: checks the seller PIN (5 attempts per minute per IP) and returns a 30-day token. */
import { getClientIp, isValidPin, signSellerToken } from "../_shared/auth.ts";
import { check, getDb } from "../_shared/db.ts";
import { HttpError, json, readJsonBody, requireMethod, serve } from "../_shared/http.ts";

const MAX_ATTEMPTS_PER_MINUTE = 5;

serve(async (request) => {
  requireMethod(request, "POST");
  const pin = Deno.env.get("SELLER_PIN")?.trim();
  const secret = Deno.env.get("SELLER_TOKEN_SECRET")?.trim();
  if (!pin || !secret) {
	throw new HttpError(500, "O PIN do vendedor ainda não foi configurado.");
  }

  const db = getDb();
  const ip = getClientIp(request);
  const now = Date.now();
  const recent = await db.from("login_attempts")
	.select("id", { count: "exact", head: true })
	.eq("ip", ip)
	.gte("attempted_at", new Date(now - 60_000).toISOString());
  check(recent, "verificar as tentativas de login");
  if ((recent.count ?? 0) >= MAX_ATTEMPTS_PER_MINUTE) {
	throw new HttpError(429, "Muitas tentativas. Aguarde um minuto e tente novamente.");
  }

  const body = await readJsonBody(request);
  const typed = typeof body.pin === "string" ? body.pin : "";
  if (typed.trim().length === 0) {
	throw new HttpError(400, "Informe o PIN.");
  }

  if (!(await isValidPin(typed, pin))) {
	check(await db.from("login_attempts").insert({ ip }), "registrar a tentativa de login");
	// Old attempts no longer count for the limit.
	check(
	  await db.from("login_attempts").delete().lt("attempted_at", new Date(now - 24 * 60 * 60_000).toISOString()),
	  "limpar as tentativas de login",
	);
	throw new HttpError(401, "PIN inválido.");
  }

  const { token, expiresAt } = await signSellerToken(secret);
  return json(request, 200, { token, expiresAt: expiresAt.toISOString() });
});
