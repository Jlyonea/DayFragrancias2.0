import { useEffect } from 'react';

function tokens(classes: string | false | null | undefined): string[] {
  return classes ? classes.split(/\s+/).filter(Boolean) : [];
}

/** Adds the given classes to <body> while mounted (the original layouts set them server-side). */
export function useBodyClasses(classes: string | false | null | undefined): void {
  useEffect(() => {
	const list = tokens(classes);
	if (list.length === 0) {
	  return;
	}

	document.body.classList.add(...list);
	return () => document.body.classList.remove(...list);
  }, [classes]);
}

/** Sets the page title; seller pages also get a robots noindex tag. */
export function useDocumentTitle(title: string, noIndex = false): void {
  useEffect(() => {
	document.title = title;
  }, [title]);

  useEffect(() => {
	if (!noIndex) {
	  return;
	}

	const meta = document.createElement('meta');
	meta.name = 'robots';
	meta.content = 'noindex, nofollow';
	document.head.appendChild(meta);
	return () => meta.remove();
  }, [noIndex]);
}

export function storeTitle(title: string): string {
  return `${title} - DayFragrâncias`;
}

export function sellerTitle(title: string): string {
  return `${title} - DayFragrâncias Vendedor`;
}
