/** CORS headers: origins from ALLOWED_ORIGINS (comma list); any origin when it is empty. */

const ALLOWED_HEADERS = "authorization, content-type, x-client-info, apikey";
const ALLOWED_METHODS = "GET, POST, OPTIONS";
// Lets the page read the file name of the spreadsheet download.
const EXPOSED_HEADERS = "content-disposition";

export function corsHeaders(request: Request, allowedOrigins = Deno.env.get("ALLOWED_ORIGINS") ?? ""): Record<string, string> {
  const headers: Record<string, string> = {
	"Access-Control-Allow-Headers": ALLOWED_HEADERS,
	"Access-Control-Allow-Methods": ALLOWED_METHODS,
	"Access-Control-Expose-Headers": EXPOSED_HEADERS,
	"Access-Control-Max-Age": "86400",
  };

  const origins = allowedOrigins.split(",").map((origin) => origin.trim().replace(/\/+$/, "")).filter((origin) => origin.length > 0);
  if (origins.length === 0) {
	headers["Access-Control-Allow-Origin"] = "*";
	return headers;
  }

  headers["Vary"] = "Origin";
  const origin = request.headers.get("origin");
  if (origin !== null && origins.includes(origin)) {
	headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}
