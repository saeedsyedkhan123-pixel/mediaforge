"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  XCircle,
} from "lucide-react";
import type { DownloadProgress } from "@/lib/download";
import { formatBytes } from "@/lib/utils";

interface DownloadProgressProps {
  filename: string;
  loading: boolean;
  progress: DownloadProgress | null;
  error: string | null;
}

/**
 * Honest progress panel. Percentage is shown only when the server supplied
 * an Exact/Estimated-Content-Length; otherwise an indeterminate spinner
 * communicates "working" without inventing numbers.
 */
export function DownloadProgress({
  filename,
  loading,
  progress,
  error,
}: DownloadProgressProps) {
  if (!loading && !error) return null;

  if (error) {
    return (
      <div
        role="status"
        className="mf-fade-in flex items-start gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger"
      >
        <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-medium">Download couldn&apos;t start</p>
          <p className="mt-1 text-danger/80">{error}</p>
        </div>
      </div>
    );
  }

  const percent = progress?.percent ?? null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mf-fade-in rounded-2xl border border-border bg-surface-2 p-4"
    >
      <div className="flex items-center gap-3">
        {percent === null ? (
          <Loader2 className="size-5 animate-spin text-accent" aria-hidden />
        ) : (
          <CheckCircle2 className="size-5 text-accent" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {percent === null ? "Receiving file…" : `Receiving ${filename}`}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {percent === null
              ? "Waiting for the file from the processing service."
              : progress
                ? formatBytes(progress.loadedBytes) +
                  (progress.totalBytes
                    ? ` of ${formatBytes(progress.totalBytes)}`
                    : "") +
                  ` · ${percent}%`
                : ""}
          </p>
        </div>
        <Download className="size-4 shrink-0 text-muted" aria-hidden />
      </div>
      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-background/40"
        aria-hidden
      >
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${percent === null ? 8 : percent}%` }}
        />
      </div>
    </div>
  );
}