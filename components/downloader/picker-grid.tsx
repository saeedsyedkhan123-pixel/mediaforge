"use client";

import * as React from "react";
import {
  Film,
  ImageIcon,
  FileType2,
  Check,
  Loader2,
  Download,
} from "lucide-react";
import type { PickerItem } from "@/types/cobalt";
import { DownloadProgress } from "@/components/downloader/download-progress";
import { useDownload } from "@/components/downloader/use-download";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PickerGridProps {
  items: PickerItem[];
  onDownloadAll?: (ids: { id: string; url: string; filename: string }[]) => void;
  audio?: string;
  audioFilename?: string;
}

type KindLabel = { label: string; icon: React.ElementType };

const KIND_LABELS: Record<PickerItem["type"], KindLabel> = {
  photo: { label: "Photo", icon: ImageIcon },
  video: { label: "Video", icon: Film },
  gif: { label: "GIF", icon: FileType2 },
};

export function PickerGrid({ items, audio, audioFilename }: PickerGridProps) {
  const { states, start } = useDownload();

  const filenameFor = (item: PickerItem, index: number) => {
    const type = item.type === "photo" ? "image" : item.type;
    return `media-${index + 1}.${type}`;
  };

  const startItem = (id: string, url: string, filename: string) => {
    void start(id, url, filename);
  };

  const downloadAll = () => {
    items.forEach((item, index) => {
      const filename = filenameFor(item, index);
      void start(`all-${index}`, item.url, filename);
    });
  };

  const allDownloading = items.every(
    (_, index) => states[`all-${index}`]?.status === "downloading",
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          This link contains <strong className="text-foreground">{items.length}</strong>{" "}
          {items.length === 1 ? "item" : "items"}. Choose which one to save.
        </p>
        <Button
          onClick={downloadAll}
          disabled={allDownloading}
          variant="outline"
          size="sm"
        >
          {allDownloading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Check className="size-4" aria-hidden />
          )}
          Download all ({items.length})
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item, index) => {
          const id = `item-${index}`;
          const state = states[id];
          const filename = filenameFor(item, index);
          return (
            <figure
              key={`${item.url}-${index}`}
              className="mf-rise group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface-2"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-background/60">
                {item.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.thumb}
                    alt={`${KIND_LABELS[item.type].label} number ${index + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-surface-2">
                    {(() => {
                      const Icon = KIND_LABELS[item.type].icon;
                      return <Icon className="size-8 text-muted/50" aria-hidden />;
                    })()}
                  </div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur">
                  {index + 1}
                </span>
                <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-accent backdrop-blur">
                  {KIND_LABELS[item.type].label}
                </span>
              </div>
              <figcaption className="flex items-center justify-between gap-2 p-3">
                <p className="min-w-0 truncate text-xs text-muted" title={filename}>
                  {filename}
                </p>
                <Button
                  size="sm"
                  variant={state?.status === "done" ? "default" : "outline"}
                  onClick={() => startItem(id, item.url, filename)}
                  aria-label={`Download ${KIND_LABELS[item.type].label.toLowerCase()} number ${index + 1}`}
                  className="shrink-0"
                  disabled={state?.status === "downloading"}
                >
                  {state?.status === "downloading" ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : state?.status === "done" ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    <Download className="size-4" aria-hidden />
                  )}
                </Button>
              </figcaption>
              {state && (
                <div className="px-3 pb-3">
                  <DownloadProgress
                    filename={filename}
                    loading={state.status === "downloading"}
                    progress={state.progress}
                    error={state.status === "error" ? state.error : null}
                  />
                </div>
              )}
            </figure>
          );
        })}
      </div>

      {audio ? (
        <div className={cn("rounded-2xl border border-border bg-surface-2 p-4")}>
          <p className="text-sm font-medium text-foreground">
            Background audio is available for this post.
          </p>
          <p className="mt-1 text-xs text-muted">
            Save the original sound used in this post as a separate audio file.
          </p>
          <Button
            className="mt-3"
            size="sm"
            variant="outline"
            onClick={() =>
              start("audio", audio, audioFilename ?? "background-audio.mp3")
            }
            disabled={states["audio"]?.status === "downloading"}
            aria-label="Download the background audio used in this post"
          >
            {states["audio"]?.status === "downloading" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Download className="size-4" aria-hidden />
            )}
            Download audio
          </Button>
          {states["audio"] && (
            <div className="mt-3">
              <DownloadProgress
                filename={audioFilename ?? "background-audio.mp3"}
                loading={states["audio"].status === "downloading"}
                progress={states["audio"].progress}
                error={states["audio"].status === "error" ? states["audio"].error : null}
              />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}