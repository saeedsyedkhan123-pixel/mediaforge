"use client";

import * as React from "react";
import {
  AlarmClockOff,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Link2Off,
  Loader2,
  Search,
  TriangleAlert,
  WifiOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { FormatSettings } from "@/components/downloader/format-settings";
import { ResultCard } from "@/components/downloader/result-card";
import { PickerGrid } from "@/components/downloader/picker-grid";
import { DownloadHistory } from "@/components/downloader/download-history";
import { DEFAULT_SETTINGS, mergeSettings, type DownloadSettings } from "@/lib/settings";
import { addToHistory } from "@/lib/history";
import type { MediaApiResponse } from "@/types/cobalt";
import { cn } from "@/lib/utils";

type FormStatus =
  | "empty"
  | "invalid-url"
  | "processing"
  | "success"
  | "picker"
  | "local-processing"
  | "rate-limited"
  | "error";

interface FormResult {
  response: MediaApiResponse;
}

const QUICK_MODES = [
  { value: "auto", label: "Video" },
  { value: "audio", label: "Audio" },
  { value: "mute", label: "Muted" },
] as const;

const PLATFORM_CHIPS = [
  "YouTube",
  "Instagram",
  "TikTok",
  "Facebook",
  "Reddit",
  "Vimeo",
  "SoundCloud",
  "X",
];

export function DownloaderForm() {
  const [url, setUrl] = React.useState("");
  const [settings, setSettings] = React.useState<DownloadSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = React.useState<FormStatus>("empty");
  const [result, setResult] = React.useState<FormResult | null>(null);
  const [errorMessage, setErrorMessage] = React.useState("");
  const [retryAfter, setRetryAfter] = React.useState<number | undefined>();

  const formRef = React.useRef<HTMLFormElement>(null);
  const statusRef = React.useRef<HTMLDivElement>(null);
  const urlInputRef = React.useRef<HTMLInputElement>(null);
  const processingAbortRef = React.useRef<AbortController | null>(null);

  const processingStartedAtRef = React.useRef<number>(0);
  const [processingElapsed, setProcessingElapsed] = React.useState(0);

  React.useEffect(() => {
    if (status !== "processing") return;
    processingStartedAtRef.current = Date.now();
    const id = window.setInterval(() => {
      setProcessingElapsed(
        Math.round((Date.now() - processingStartedAtRef.current) / 1000),
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const urlValid = isValidHttpUrl(url.trim());

  const canSubmit =
    url.trim().length > 0 &&
    urlValid &&
    status !== "processing";

  const resetForReprocess = () => {
    setResult(null);
    setStatus("empty");
    setErrorMessage("");
    setRetryAfter(undefined);
    urlInputRef.current?.focus();
  };

  const handleReprocessUrl = (sourceUrl: string) => {
    setUrl(sourceUrl);
    setResult(null);
    setStatus("empty");
    setErrorMessage("");
    setTimeout(() => {
      urlInputRef.current?.focus();
    }, 50);
  };

  const submit = async (explicitUrl?: string) => {
    if (status === "processing") return;

    const target = (explicitUrl ?? url).trim();
    const targetValid = isValidHttpUrl(target);

    if (target.length === 0) {
      setStatus("invalid-url");
      setErrorMessage("Please paste a link first.");
      urlInputRef.current?.focus();
      return;
    }
    if (!targetValid) {
      setStatus("invalid-url");
      setErrorMessage(
        "That doesn't look like a valid link. Use a full URL such as https://www.youtube.com/watch?v=...",
      );
      urlInputRef.current?.focus();
      return;
    }
    if (explicitUrl) setUrl(target);

    setStatus("processing");
    setResult(null);
    setErrorMessage("");
    setRetryAfter(undefined);
    setProcessingElapsed(0);

    const controller = new AbortController();
    processingAbortRef.current = controller;

    try {
      const response = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: target,
          settings,
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as MediaApiResponse | null;

      if (!payload || payload.status !== "ok") {
        const error =
          payload && payload.status === "error"
            ? payload
            : { status: "error" as const, code: "unknown", message: "Unexpected response." };

        if (response.status === 429) {
          setStatus("rate-limited");
        } else {
          setStatus("error");
        }
        setErrorMessage(error.message);
        setRetryAfter(
          "retryAfterSeconds" in error ? error.retryAfterSeconds : undefined,
        );

        if (response.status === 429) {
          toast.error(error.message);
        }
        announce(error.message);
        return;
      }

      const r = payload.result;

      if (r.kind === "local-processing") {
        setStatus("local-processing");
        setResult({ response: payload });
        addToHistory(r, url.trim());
        persistHistoryForMessages();
        return;
      }

      setStatus(r.kind === "picker" ? "picker" : "success");
      setResult({ response: payload });

      addToHistory(r, url.trim());
      persistHistoryForMessages();
    } catch (error) {
      if (controller.signal.aborted) {
        setStatus("error");
        setErrorMessage("The request was cancelled. Please try again.");
        return;
      }
      void error;
      setStatus("error");
      setErrorMessage(
        "Couldn't reach the MediaForge service. Check your connection and try again.",
      );
    } finally {
      processingAbortRef.current = null;
    }
  };

  // Refresh the history panel after a successful fetch.
  function persistHistoryForMessages() {
    window.dispatchEvent(new CustomEvent("mediaforge:history-changed"));
  }

  function announce(message: string) {
    if (statusRef.current) {
      statusRef.current.textContent = message;
    }
  }

  const pasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        if (isValidHttpUrl(text.trim())) {
          setStatus("empty");
        }
      }
    } catch {
      toast.error("Clipboard access isn't available. Paste manually with Ctrl+V.");
    }
  };

  const updateSettings = (patch: Partial<DownloadSettings>) => {
    setSettings(() => mergeSettings(patch));
  };

  const quickMode = settings.downloadMode;

  return (
    <div className="w-full">
      <form
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) void submit();
        }}
        className="space-y-4"
        noValidate
      >
        <div className="relative">
          <Label htmlFor="media-url" className="sr-only">
            Media link
          </Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted/60"
              aria-hidden
            />
            <Input
              ref={urlInputRef}
              id="media-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste a public link — e.g. youtube.com/watch…"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (status === "invalid-url") {
                  setStatus("empty");
                  setErrorMessage("");
                }
              }}
              className={cn(
                "h-14 pl-12 pr-28 text-base sm:text-base",
                urlValid && url.trim() ? "border-accent/40" : "",
              )}
              aria-invalid={status === "invalid-url" || undefined}
              aria-describedby="url-hint"
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {url ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-10 text-muted hover:text-foreground"
                  onClick={() => {
                    setUrl("");
                    setStatus("empty");
                    setErrorMessage("");
                    urlInputRef.current?.focus();
                  }}
                  aria-label="Clear input"
                >
                  <X className="size-4" />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-10 text-muted hover:text-foreground"
                onClick={() => void pasteUrl()}
                aria-label="Paste from clipboard"
              >
                <ClipboardPaste className="size-4" />
              </Button>
            </div>
          </div>
          <p id="url-hint" className="sr-only">
            Paste a complete link to public media you own or have permission to
            save.
          </p>
        </div>

        {status === "invalid-url" && errorMessage ? (
          <FieldError id="url-error" message={errorMessage} />
        ) : null}

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Mode">
          <span className="text-xs font-medium text-muted">Mode</span>
          <div className="flex rounded-xl border border-border bg-surface p-1">
            {QUICK_MODES.map((mode) => (
              <button
                key={mode.value}
                type="button"
                onClick={() => updateSettings({ downloadMode: mode.value })}
                aria-pressed={quickMode === mode.value}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  quickMode === mode.value
                    ? "bg-accent font-semibold text-accent-foreground"
                    : "text-muted hover:text-foreground",
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        <FormatSettings settings={settings} onChange={updateSettings} />

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!canSubmit}
          aria-busy={status === "processing"}
          aria-label={
            status === "processing" ? "Fetching media, please wait" : "Fetch media"
          }
        >
          {status === "processing" ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden />
              Fetching media…
            </>
          ) : (
            <>
              Fetch Media
              <ArrowRight className="size-5" aria-hidden />
            </>
          )}
        </Button>
      </form>

      {status === "processing" ? (
        <div className="mf-fade-in mt-6 space-y-4" role="status" aria-live="polite">
          <div className="rounded-3xl border border-border bg-surface p-6">
            <div className="flex items-center gap-3">
              <Loader2 className="size-6 animate-spin text-accent" aria-hidden />
              <div>
                <h3 className="text-sm font-semibold">Preparing your file…</h3>
                <p className="mt-0.5 text-xs text-muted">
                  Audio takes a few seconds. Videos are downloaded and merged
                  with sound, which can take up to a minute.
                </p>
                {processingElapsed >= 5 ? (
                  <p className="mt-1 text-xs font-medium text-accent">
                    In progress… {processingElapsed}s elapsed
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-5 space-y-3">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-10 w-full rounded-2xl" />
            </div>
          </div>
        </div>
      ) : null}

      {status === "success" &&
        result?.response.status === "ok" &&
        (result.response.result.kind === "redirect" ||
          result.response.result.kind === "tunnel") && (
        <div className="mf-rise mt-6">
          <ResultCard
            filename={result.response.result.filename}
            downloadUrl={result.response.result.downloadUrl}
            kind={result.response.result.kind}
            kindLabel={result.response.result.kindLabel}
            quality={result.response.result.selectedQuality}
            format={result.response.result.selectedFormat}
            service={result.response.result.service}
            onReprocess={resetForReprocess}
            onRetry={() => void submit(url.trim())}
          />
        </div>
      )}

      {status === "picker" &&
        result?.response.status === "ok" &&
        result.response.result.kind === "picker" && (
        <div className="mf-rise mt-6 space-y-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-5 text-accent" aria-hidden />
            <div>
              <h3 className="text-sm font-semibold">Multiple items found</h3>
              <p className="text-xs text-muted">
                Select what you want to save. Nothing downloads until you choose.
              </p>
            </div>
          </div>
          <PickerGrid
            items={result.response.result.picker}
            audio={result.response.result.audio}
            audioFilename={result.response.result.audioFilename}
          />
          <Button variant="ghost" size="sm" onClick={resetForReprocess}>
            <X className="size-4" aria-hidden />
            Process another link
          </Button>
        </div>
      )}

      {status === "local-processing" && (
        <div className="mf-fade-in mt-6 rounded-3xl border border-border bg-surface p-6" role="alert">
          <div className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
            <div>
              <h3 className="text-sm font-semibold">
                This format needs additional processing
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                This format requires additional local media processing. Please
                select MP4/H.264 or another directly supported format.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    updateSettings({ localProcessing: "disabled" });
                    resetForReprocess();
                  }}
                >
                  Back to downloader
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {status === "rate-limited" && (
        <ErrorState
          icon={<AlarmClockOff className="size-6" aria-hidden />}
          title="You've hit the request limit"
          message={errorMessage}
          retryAfter={retryAfter}
        />
      )}
      {status === "error" && (
        <ErrorState
          icon={<WifiOff className="size-6" aria-hidden />}
          title="Couldn't fetch that media"
          message={errorMessage}
        />
      )}

      <div
        ref={statusRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />

      {status !== "processing" && (
        <div className="mt-8 space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Supported platforms">
            <span className="text-xs text-muted/70">Works with</span>
            {PLATFORM_CHIPS.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted"
              >
                {chip}
              </span>
            ))}
            <span className="rounded-full border border-border/60 bg-surface/60 px-3 py-1 text-xs text-muted/70">
              + more public platforms
            </span>
          </div>
          <DownloadHistory onReprocess={handleReprocessUrl} />
        </div>
      )}
    </div>
  );
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <div
      id={id}
      role="alert"
      className="mf-fade-in flex items-start gap-2 rounded-2xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

function ErrorState({
  icon,
  title,
  message,
  retryAfter,
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
  retryAfter?: number;
}) {
  return (
    <div
      className="mf-fade-in mt-6 rounded-3xl border border-danger/40 bg-surface p-6"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl bg-danger/10 text-danger">
          {icon}
        </span>
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-muted">{message}</p>
          {retryAfter ? (
            <p className="mt-2 text-xs text-muted/80">
              Please wait {retryAfter} seconds before trying again.
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-4">
        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
          <Link2Off className="size-4" aria-hidden />
          Reload the page
        </Button>
      </div>
    </div>
  );
}