import { digitsOnly, instagramHandle } from './domain/format';

/** Store contact channels (the original app read WhatsApp:PhoneNumber, Contact:Instagram and Contact:Email). */
export interface ContactConfig {
  whatsAppPhone: string;
  whatsAppDigits: string;
  instagramHandle: string;
  email: string;
}

export function readContactConfig(env: ImportMetaEnv = import.meta.env): ContactConfig {
  const whatsAppPhone = (env.VITE_WHATSAPP_PHONE ?? '').trim();
  return {
	whatsAppPhone,
	whatsAppDigits: digitsOnly(whatsAppPhone),
	instagramHandle: instagramHandle(env.VITE_CONTACT_INSTAGRAM),
	email: (env.VITE_CONTACT_EMAIL ?? '').trim(),
  };
}

export const contactConfig: ContactConfig = readContactConfig();
