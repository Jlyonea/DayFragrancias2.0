/** Hands a downloaded file to the browser, which saves it with the given name. */
export function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked later: some browsers start reading the file only after click() returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
