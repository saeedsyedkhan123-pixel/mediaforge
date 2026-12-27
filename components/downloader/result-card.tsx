"use client";

import * as React from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Globe,
  Link2,
  MonitorPlay,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DownloadProgress } from "@/components/downloader/download-progress";
import { useDownload } from "@/components/downloader/use-download";
import { openExternalDownload } from "@/lib/download";
import { PLATFORM_CATALOG } from "@/lib/platforms";

interface ResultCardProps {
  filename: string;
  downloadUrl: string;
  kind: "redirect" | "tunnel";
  kindLabel: string;
  quality?: string;
  format?: string;
  service?: string;
  onReprocess: () => void;
  onRetry?: () => void;
}

export function ResultCard({
  filename,
  downloadUrl,
  kind,
  kindLabel,
  quality,
  format,
  service,
  onReprocess,
  onRetry,
}: ResultCardProps) {
  const { states, start } = useDownload();
  const state = states["result"];

  const platformName = service
    ? (PLATFORM_CATALOG[service]?.name ?? service)
    : undefined;

  const handleDownload = () => {
    if (kind === "tunnel") {
      void start("result", downloadUrl, filename);
    } else {
      openExternalDownload(downloadUrl);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(downloadUrl);
      toast.success("Download link copied to clipboard.");
    } catch {
      toast.error("Couldn't copy the link. Try again.");
    }
  };

  return (
    <section
      aria-label="Download result"
      className="mf-rise space-y-4 rounded-3xl border border-accent/25 bg-surface p-5 sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <CheckCircle2 className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Ready to download
          </h2>
          <p className="text-xs text-muted">Media was found for this link.</p>
        </div>
      </div>

      <dl className="grid gap-3 rounded-2xl border border-border bg-surface-2 p-4 text-sm">
        <div className="flex items-start justify-between gap-4">
          <dt className="flex items-center gap-2 text-muted">
            <FileText className="size-4 shrink-0" aria-hidden />
            Filename
          </dt>
          <dd
            className="min-w-0 break-all text-right font-medium text-foreground"
            title={filename}
          >
            {filename}
          </dd>
        </div>
        {platformName ? (
          <div className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-2 text-muted">
              <Globe className="size-4 shrink-0" aria-hidden />
              Platform
            </dt>
            <dd className="font-medium text-foreground">{platformName}</dd>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-muted">
            <MonitorPlay className="size-4 shrink-0" aria-hidden />
            Delivery
          </dt>
          <dd>
            <Badge variant={kind === "tunnel" ? "success" : "outline"}>
              {kindLabel}
            </Badge>
          </dd>
        </div>
        {quality ? (
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted">Resolution</dt>
            <dd className="font-medium text-foreground">{quality}</dd>
          </div>
        ) : null}
        {format ? (
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted">Format</dt>
            <dd className="font-medium uppercase text-foreground">{format}</dd>
          </div>
        ) : null}
      </dl>

      <p className="text-xs text-muted/80">
        File size becomes available when the download starts.
      </p>

      {state ? (
        <DownloadProgress
          filename={filename}
          loading={state.status === "downloading"}
          progress={state.progress}
          error={state.status === "error" ? state.error : null}
        />
      ) : null}

      {state?.status === "error" && onRetry ? (
        <Button variant="outline" onClick={onRetry} className="w-full sm:w-auto">
          <Download className="size-4" aria-hidden />
          Try again
        </Button>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          onClick={handleDownload}
          disabled={state?.status === "downloading"}
          className="flex-1"
          aria-label={`Download ${filename}`}
        >
          <Download className="size-4" aria-hidden />
          Download file
        </Button>
        <Button variant="outline" onClick={copyLink} aria-label="Copy the download link">
          <Copy className="size-4" aria-hidden />
          Copy link
        </Button>
        <Button variant="ghost" onClick={onReprocess} aria-label="Process another link">
          <Link2 className="size-4" aria-hidden />
          Process another
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {kind === "tunnel" && !quality ? (
          <p className="w-full text-xs text-muted/70">
            Your file is being assembled by the processing service. Downloading
            starts once it&apos;s ready.
          </p>
        ) : null}
      </div>
    </section>
  );
}