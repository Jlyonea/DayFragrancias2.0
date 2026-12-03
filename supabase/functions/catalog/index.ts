/** GET /catalog: the published catalog (or the bundled sample before the first publication), images already resolved. */
import { loadPhotoLibrary, loadShownCatalog } from "../_shared/catalog.ts";
import { getDb } from "../_shared/db.ts";
import { json, requireMethod, serve } from "../_shared/http.ts";
import { toPerfumes } from "../_shared/perfumes.ts";

serve(async (request) => {
  requireMethod(request, "GET");
  const db = getDb();
  const [shown, photos] = await Promise.all([loadShownCatalog(db), loadPhotoLibrary(db, true)]);
  return json(request, 200, {
	perfumes: toPerfumes(shown.records, photos),
	publishedAt: shown.state.current?.publishedAt ?? null,
  });
});
