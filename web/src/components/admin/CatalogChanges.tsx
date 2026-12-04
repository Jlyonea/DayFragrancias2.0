import type { CatalogChange, CatalogChangeKind } from '../../api/types';

export type ChangeTitles = Record<CatalogChangeKind, string>;

export const PUBLISH_TITLES: ChangeTitles = { Added: 'Novos no site', Changed: 'Alterados', Removed: 'Saem do site' };
export const UNDO_TITLES: ChangeTitles = { Added: 'Voltam ao site', Changed: 'Voltam a ser como antes', Removed: 'Saem do site' };

const CHANGE_GROUPS: ReadonlyArray<{ kind: CatalogChangeKind; css: string }> = [
  { kind: 'Added', css: 'is-added' },
  { kind: 'Changed', css: 'is-changed' },
  { kind: 'Removed', css: 'is-removed' },
];

export function countOf(changes: readonly CatalogChange[], kind: CatalogChangeKind): number {
  return changes.filter((change) => change.kind === kind).length;
}

/** Changes grouped by kind (port of the lists in CatalogAdmin/Preview.cshtml). */
export function CatalogChanges({ changes, titles }: { changes: readonly CatalogChange[]; titles: ChangeTitles }) {
  if (changes.length === 0) {
	return (
	  <div className="catalog-sync">
		<p className="catalog-sync-text">Nenhuma mudança em relação ao que está no site.</p>
	  </div>
	);
  }

  return (
	<>
	  {CHANGE_GROUPS.map(({ kind, css }) => {
		const group = changes.filter((change) => change.kind === kind);
		if (group.length === 0) {
		  return null;
		}

		return (
		  <div className="catalog-sync" key={kind}>
			<h3 className="catalog-sync-title">
			  {titles[kind]} ({group.length})
			</h3>
			<ul className="catalog-admin-changes">
			  {group.map((change) => (
				<li className={`catalog-admin-change ${css}`} key={`${change.kind}-${change.id}`}>
				  <span className="catalog-admin-change-name">
					#{change.id} {change.name}
				  </span>
				  <ul>
					{change.details.map((detail, index) => (
					  <li key={index}>{detail}</li>
					))}
				  </ul>
				</li>
			  ))}
			</ul>
		  </div>
		);
	  })}
	</>
  );
}
