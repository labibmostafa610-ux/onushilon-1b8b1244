/**
 * Helpers to normalize Google Drive sharing URLs.
 *
 * Public Drive files can still show "Request Access" if opened with
 * `?usp=drivesdk` or certain `/view` variants. Using the `/preview`
 * embed-style URL bypasses that and works reliably for anyone with
 * the link.
 */

function extractDriveId(url: string): string | null {
  if (!url) return null;
  // /file/d/{id}/...
  const m1 = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m1) return m1[1];
  // ?id={id} or &id={id}
  const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m2) return m2[1];
  // /d/{id}
  const m3 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (m3) return m3[1];
  return null;
}

/**
 * Convert any Google Drive file URL into the `/preview` form, which renders
 * reliably for public files without the "Request Access" prompt.
 * Non-Drive URLs are returned unchanged.
 */
export function toDrivePreviewUrl(url: string): string {
  if (!url || url === "#") return url;
  if (!/drive\.google\.com/i.test(url)) return url;
  const id = extractDriveId(url);
  if (!id) {
    // Fallback: replace trailing /view... with /preview
    return url.replace(/\/view(\?[^#]*)?(#.*)?$/, "/preview");
  }
  return `https://drive.google.com/file/d/${id}/preview`;
}

/**
 * Direct download URL for a Drive file. Works for public files.
 */
export function toDriveDownloadUrl(url: string): string {
  if (!url || url === "#") return url;
  if (!/drive\.google\.com/i.test(url)) return url;
  const id = extractDriveId(url);
  if (!id) return url;
  return `https://drive.google.com/uc?export=download&id=${id}`;
}
