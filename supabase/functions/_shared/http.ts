/** JSON responses and errors shared by the functions. Every response carries CORS and Cache-Control: no-store. */
import { corsHeaders } from "./cors.ts";

/** Error whose message (pt-BR) is returned to the client as { error, ...extra }. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly extra: Record<string, unknown> = {}) {
	super(message);
  }
}

export function json(request: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
	status,
	headers: {
	  ...corsHeaders(request),
	  "Content-Type": "application/json; charset=utf-8",
	  "Cache-Control": "no-store",
	},
  });
}

export function errorResponse(request: Request, error: unknown): Response {
  if (error instanceof HttpError) {
	return json(request, error.status, { error: error.message, ...error.extra });
  }

  console.error(error);
  return json(request, 500, { error: "Erro inesperado no servidor. Tente novamente em instantes." });
}

export function preflight(request: Request): Response {
  return new Response(null, { status: 204, headers: { ...corsHeaders(request), "Cache-Control": "no-store" } });
}

/** Answers OPTIONS, runs the handler and turns thrown errors into JSON responses. */
export function serve(handler: (request: Request) => Promise<Response>): void {
  Deno.serve(async (request) => {
	if (request.method === "OPTIONS") {
	  return preflight(request);
	}

	try {
	  return await handler(request);
	} catch (error) {
	  return errorResponse(request, error);
	}
  });
}

export function requireMethod(request: Request, method: string): void {
  if (request.method !== method) {
	throw new HttpError(405, "Método não permitido.");
  }
}

/** Parsed JSON object body; an empty body is an empty object. */
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.trim().length === 0) {
	return {};
  }

  try {
	const body = JSON.parse(text);
	if (body !== null && typeof body === "object" && !Array.isArray(body)) {
	  return body as Record<string, unknown>;
	}
  } catch {
	// Falls through to the error below.
  }

  throw new HttpError(400, "Requisição inválida.");
}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
	throw new HttpError(500, `Configuração ausente no servidor (${name}).`);
  }

  return value;
}
