/** Checks an uploaded photo: size, extension and the file signature (port of Services/ImageFileValidator.cs). */
import { getExtension } from "./profile.ts";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46];
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50];

/** Returns an error message (pt-BR), or null when the image is valid. */
export function validateImage(fileName: string, content: Uint8Array): string | null {
  if (content.length <= 0) {
	return "O arquivo está vazio.";
  }

  if (content.length > MAX_IMAGE_BYTES) {
	return "A imagem deve ter no máximo 5 MB.";
  }

  const extension = getExtension(fileName);
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
	return "Formato inválido. Use JPG, PNG ou WEBP.";
  }

  if (!hasValidSignature(extension, content.subarray(0, 12))) {
	return "O conteúdo do arquivo não corresponde a uma imagem JPG, PNG ou WEBP.";
  }

  return null;
}

function hasValidSignature(extension: string, header: Uint8Array): boolean {
  switch (extension) {
	case ".jpg":
	case ".jpeg":
	  return startsWith(header, JPEG_SIGNATURE);
	case ".png":
	  return startsWith(header, PNG_SIGNATURE);
	case ".webp":
	  return header.length >= 12 && startsWith(header, RIFF_SIGNATURE) && startsWith(header.subarray(8, 12), WEBP_SIGNATURE);
	default:
	  return false;
  }
}

function startsWith(data: Uint8Array, signature: readonly number[]): boolean {
  return data.length >= signature.length && signature.every((byte, index) => data[index] === byte);
}
