import { spriteHref } from '../domain/noteIllustrations';

export const HEART_PATH =
  'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';

export const WHATSAPP_LOGO_PATH =
  'M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.47 9.47 0 0 1-4.83-1.32l-.35-.21-3.59.94.96-3.5-.23-.36a9.45 9.45 0 0 1-1.45-5.04c0-5.23 4.26-9.49 9.5-9.49 2.54 0 4.92.99 6.72 2.78a9.43 9.43 0 0 1 2.78 6.72c0 5.24-4.26 9.48-9.5 9.48zm8.08-17.56A11.36 11.36 0 0 0 12.05.6C5.75.6.63 5.72.62 12.01c0 2.01.53 3.98 1.53 5.71L.53 23.6l6.03-1.58a11.4 11.4 0 0 0 5.48 1.4h.01c6.29 0 11.41-5.12 11.41-11.41 0-3.05-1.19-5.91-3.34-8.07z';

export function HeartIcon() {
  return (
	<svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
	  <path d={HEART_PATH}></path>
	</svg>
  );
}

export function CloseIcon({ strokeWidth = '2.5' }: { strokeWidth?: string }) {
  return (
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" aria-hidden="true">
	  <path d="M6 6l12 12M18 6L6 18"></path>
	</svg>
  );
}

export function WhatsAppLogo() {
  return (
	<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
	  <path d={WHATSAPP_LOGO_PATH}></path>
	</svg>
  );
}

export function ChatIcon() {
  return (
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
	  <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.5A8.4 8.4 0 1 1 21 11.5z"></path>
	</svg>
  );
}

export function InstagramIcon() {
  return (
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
	  <rect x="3" y="3" width="18" height="18" rx="5"></rect>
	  <circle cx="12" cy="12" r="4"></circle>
	  <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor"></circle>
	</svg>
  );
}

export function EmailIcon() {
  return (
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
	  <rect x="3" y="5" width="18" height="14" rx="2"></rect>
	  <path d="m3 7 9 6 9-6"></path>
	</svg>
  );
}

export function PlusIcon() {
  return (
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
	  <path d="M12 5v14M5 12h14"></path>
	</svg>
  );
}

/** Icon from the notes sprite (/images/notes/notes.svg). */
export function SpriteIcon({ icon, className }: { icon: string; className?: string }) {
  return (
	<svg className={className} aria-hidden="true">
	  <use href={spriteHref(icon)}></use>
	</svg>
  );
}
