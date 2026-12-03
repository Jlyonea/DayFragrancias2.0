export const PHOTO_ACCEPT = '.jpg,.jpeg,.png,.webp';

const MAX_SIDE = 1400;
const QUALITY = 0.85;
const SHRINK_ABOVE_BYTES = 1024 * 1024;

/** Scale that fits the picture in MAX_SIDE; 1 when it is already small enough. */
export function shrinkScale(width: number, height: number): number {
  return Math.min(1, MAX_SIDE / Math.max(width, height));
}

/**
 * Reduces phone/camera pictures in the browser so they do not hit the 5 MB limit (port of catalog-admin.js).
 * Keeps the type and the name, so the file name typed in the spreadsheet still matches.
 */
export async function shrinkImage(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== 'function' || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
	return file;
  }

  let bitmap: ImageBitmap;
  try {
	bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
	return file;
  }

  const scale = shrinkScale(bitmap.width, bitmap.height);
  if (scale === 1 && file.size <= SHRINK_ABOVE_BYTES) {
	bitmap.close();
	return file;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
	bitmap.close();
	return file;
  }

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type, QUALITY));

  // Some browsers cannot encode WEBP and silently return PNG; the original is sent in that case.
  return blob && blob.type === file.type && blob.size < file.size ? blob : file;
}
