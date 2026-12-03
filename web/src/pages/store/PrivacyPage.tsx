import { storeTitle, useDocumentTitle } from '../../hooks/usePage';

/** Port of Home/Privacy.cshtml (placeholder text kept as in the original). */
export function PrivacyPage() {
  useDocumentTitle(storeTitle('Privacy Policy'));

  return (
	<>
	  <h1>Privacy Policy</h1>

	  <p>Use this page to detail your site's privacy policy.</p>
	</>
  );
}
