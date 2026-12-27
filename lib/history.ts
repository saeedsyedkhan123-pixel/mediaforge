"use client";

import type { MediaApiResult } from "@/types/cobalt";

const HISTORY_KEY = "mediaforge:history";
const HISTORY_MAX = 10;

export interface HistoryEntry {
  id: string;
  sourceUrl: string;
  platform: string | undefined;
  filename: string | undefined;
  kind: string;
  createdAt: number;
}

/**
 * Store only safe metadata in localStorage: never full signed download URLs.
 * The user can re-run a fetch on the source URL if they want a fresh link.
 */
export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => typeof entry?.sourceUrl === "string")
      .slice(0, HISTORY_MAX);
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_MAX)));
  } catch {
    // Storage might be full or blocked; history is non-critical.
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function addToHistory(
  result: MediaApiResult,
  sourceUrl: string,
): HistoryEntry[] {
  const filename =
    result.kind === "picker" ? (result.audioFilename ?? undefined) : result.kind === "local-processing" ? result.outputFilename : result.filename;

  const entry: HistoryEntry = {
    id: Math.random().toString(36).slice(2),
    sourceUrl,
    platform: "service" in result ? result.service : undefined,
    filename,
    kind: result.kind,
    createdAt: Date.now(),
  };

  const next = [entry, ...loadHistory()].slice(0, HISTORY_MAX);
  saveHistory(next);
  return next;
}