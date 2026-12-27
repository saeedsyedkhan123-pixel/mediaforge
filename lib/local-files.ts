import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";

/**
 * Temporary, single-serve file registry for locally produced downloads
 * (yt-dlp merges video+audio, or transcodes audio to mp3). Files are never
 * served by path — only by an unguessable id, and are deleted after download
 * or after a TTL.
 */

export interface LocalFileEntry {
  path: string;
  filename: string;
  expiresAt: number;
}

const TTL_MS = 20 * 60 * 1000;

const registry = new Map<string, LocalFileEntry>();

async function unlinkQuietly(path: string): Promise<void> {
  try {
    await fs.unlink(path);
  } catch {
    // already gone
  }
}

function sweepExpired(): void {
  const now = Date.now();
  for (const [id, entry] of registry) {
    if (entry.expiresAt <= now) {
      registry.delete(id);
      void unlinkQuietly(entry.path);
    }
  }
}

export function registerLocalFile(
  path: string,
  filename: string,
): string {
  sweepExpired();
  const id = randomUUID();
  registry.set(id, { path, filename, expiresAt: Date.now() + TTL_MS });
  return id;
}

export function takeLocalFile(id: string): LocalFileEntry | null {
  const entry = registry.get(id);
  if (!entry) return null;
  registry.delete(id);
  return entry;
}