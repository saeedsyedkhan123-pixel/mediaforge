"use client";

export interface DownloadProgress {
  loadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
}

/**
 * Files at or above this size are handed to the browser as a direct download
 * instead of being buffered into memory (a multi-GB blob can crash the tab).
 */
const BIG_FILE_LIMIT_BYTES = 512 * 1024 * 1024;

function isSameOrigin(url: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Download a file in the browser by streaming it. Progress is shown only when
 * the server reports a Content-Length or Estimated-Content-Length header;
 * otherwise we report an indeterminate state. The file is never routed
 * through the Next.js server for tunnel/redirect links.
 */
export async function streamDownload(
  url: string,
  filename: string,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<void> {
  // MediaForge's own endpoints (stream merge, download proxy, local files)
  // stream incrementally. Hand them straight to the browser's native download
  // manager so the file starts saving immediately with real progress — never
  // buffer the whole video into a memory blob first.
  if (isSameOrigin(url)) {
    downloadFromUrl(url, filename);
    onProgress?.({ loadedBytes: 0, totalBytes: null, percent: null });
    return;
  }

  let response: Response;
  try {
    // The tunnel/redirect host is a different origin (the Cobalt instance).
    // Its CORS response uses `Access-Control-Allow-Origin: *`, which browsers
    // reject when the fetch carries credentials — so request with none.
    response = await fetch(url, { credentials: "same-origin" });
  } catch {
    // Browser-level failure (CORS, DNS, offline, tunnel expiry...). Fall back
    // to a direct browser download so the file still comes through whenever
    // the server can serve it.
    openExternalDownload(url);
    onProgress?.({ loadedBytes: 0, totalBytes: null, percent: null });
    return;
  }

  if (!response.ok) {
    let message = `Download failed (HTTP ${response.status}).`;
    try {
      const json = (await response.json()) as { message?: string };
      if (json?.message) message = json.message;
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new Error(message);
  }

  const contentLengthHeader =
    response.headers.get("content-length") ??
    response.headers.get("estimated-content-length");
  const totalBytes = contentLengthHeader
    ? Number.parseInt(contentLengthHeader, 10)
    : null;
  const total = totalBytes && Number.isFinite(totalBytes) ? totalBytes : null;

  if (total !== null && total >= BIG_FILE_LIMIT_BYTES) {
    // Avoid buffering huge files into memory: let the browser stream it.
    openExternalDownload(url);
    onProgress?.({ loadedBytes: 0, totalBytes: total, percent: 100 });
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    openExternalDownload(url);
    return;
  }

  const chunks: Uint8Array[] = [];
  let loaded = 0;

  onProgress?.({ loadedBytes: 0, totalBytes: total, percent: total ? 0 : null });

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    loaded += value.byteLength;
    chunks.push(value);
    onProgress?.({
      loadedBytes: loaded,
      totalBytes: total,
      percent: total ? Math.min(99, Math.round((loaded / total) * 100)) : null,
    });
  }

  if (loaded === 0) {
    throw new Error(
      "The file came back empty. The processing service may be having trouble with this link — please try again.",
    );
  }

  const type = response.headers.get("content-type") ?? "application/octet-stream";
  const blob = new Blob(chunks as BlobPart[], { type });
  const objectUrl = URL.createObjectURL(blob);
  try {
    downloadFromUrl(objectUrl, filename);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }
  onProgress?.({
    loadedBytes: loaded,
    totalBytes: total,
    percent: total ? 100 : null,
  });
}

/**
 * Trigger a download via anchor click. Callers must always pass an
 * object/blob URL (same-origin) so the `download` attribute is honoured.
 * Do not use this with cross-origin URLs (the attribute is ignored).
 */
export function downloadFromUrl(url: string, filename?: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || "download";
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Open a cross-origin link in a new tab and let the browser download it.
 * Used for cobalt "redirect" responses and as a fallback for tunnel links
 * that can't be fetched (CORS, expired session, huge file sizes).
 */
export function openExternalDownload(url: string): void {
  const win = window.open(url, "_blank", "noopener,noreferrer");
  if (win) win.opener = null;
}