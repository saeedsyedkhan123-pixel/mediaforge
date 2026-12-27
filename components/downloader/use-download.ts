"use client";

import * as React from "react";
import { toast } from "sonner";
import { streamDownload } from "@/lib/download";
import type { DownloadProgress } from "@/lib/download";

export interface DownloadState {
  id: string;
  filename: string;
  status: "idle" | "downloading" | "done" | "error";
  progress: DownloadProgress | null;
  error: string | null;
}

export function useDownload() {
  const [states, setStates] = React.useState<Record<string, DownloadState>>({});

  const update = (id: string, patch: Partial<DownloadState>) => {
    setStates((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return { ...prev, [id]: { ...current, ...patch } };
    });
  };

  const start = React.useCallback(
    async (id: string, url: string, filename: string) => {
      if (states[id]?.status === "downloading") return;

      setStates((prev) => ({
        ...prev,
        [id]: {
          id,
          filename,
          status: "downloading",
          progress: null,
          error: null,
        },
      }));

      try {
        await streamDownload(url, filename, (progress) => update(id, { progress }));
        update(id, { status: "done" });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "The download failed to start.";
        update(id, { status: "error", error: message });
        toast.error(message);
      }
    },
    [states],
  );

  const reset = React.useCallback((id: string) => {
    setStates((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  return { states, start, reset, update };
}