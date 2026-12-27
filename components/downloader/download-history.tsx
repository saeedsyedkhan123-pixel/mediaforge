"use client";

import * as React from "react";
import { History as HistoryIcon, Trash2, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PLATFORM_CATALOG } from "@/lib/platforms";
import {
  clearHistory as clearStoredHistory,
  loadHistory,
  type HistoryEntry,
} from "@/lib/history";

const HISTORY_DISABLED_KEY = "mediaforge:history-disabled";

interface DownloadHistoryProps {
  onReprocess?: (url: string) => void;
}

export function DownloadHistory({ onReprocess }: DownloadHistoryProps) {
  const [entries, setEntries] = React.useState<HistoryEntry[]>([]);
  const [disabled, setDisabled] = React.useState(false);

  React.useEffect(() => {
    // localStorage is only available after hydration; defer the initial read
    // so server-rendered HTML never differs from the client's first render.
    const timer = window.setTimeout(() => {
      setDisabled(localStorage.getItem(HISTORY_DISABLED_KEY) === "1");
      setEntries(loadHistory());
    }, 0);

    const onHistoryChanged = () => setEntries(loadHistory());
    window.addEventListener("mediaforge:history-changed", onHistoryChanged);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("mediaforge:history-changed", onHistoryChanged);
    };
  }, []);

  const handleClear = () => {
    clearStoredHistory();
    setEntries([]);
    toast("History cleared.");
  };

  const handleToggle = (checked: boolean) => {
    setDisabled(checked);
    localStorage.setItem(HISTORY_DISABLED_KEY, checked ? "1" : "0");
    if (checked) {
      clearStoredHistory();
      setEntries([]);
    }
  };

  if (entries.length === 0 && disabled) {
    return (
      <section
        aria-label="Download history"
        className="rounded-3xl border border-border bg-surface p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="size-5 text-accent" aria-hidden />
            <div>
              <h2 className="text-sm font-semibold">History is disabled</h2>
              <p className="text-xs text-muted">
                Nothing is stored in this browser.
              </p>
            </div>
          </div>
          <Switch
            checked={false}
            onCheckedChange={(value) => handleToggle(!value)}
            aria-label="Enable download history"
          />
        </div>
      </section>
    );
  }

  if (entries.length === 0) {
    return (
      <section
        aria-label="Download history"
        className="rounded-3xl border border-dashed border-border bg-surface/40 p-6 text-center"
      >
        <HistoryIcon className="mx-auto size-6 text-muted/50" aria-hidden />
        <h2 className="mt-3 text-sm font-semibold text-foreground/80">
          No downloads yet
        </h2>
        <p className="mx-auto mt-1 max-w-xs text-xs text-muted">
          Recent results will appear here. They&apos;re stored only in this
          browser and never sent to any server.
        </p>
        <div className="mt-4 flex items-center justify-center gap-2">
          <span className="text-xs text-muted/70">Disable history</span>
          <Switch
            checked={false}
            onCheckedChange={(value) => handleToggle(value)}
            aria-label="Disable download history"
          />
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Download history"
      className="rounded-3xl border border-border bg-surface p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <HistoryIcon className="size-5 text-accent" aria-hidden />
          <div>
            <h2 className="text-sm font-semibold">Recent downloads</h2>
            <p className="text-xs text-muted">
              Stored only in your browser ({entries.length} of 10)
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClear}
          aria-label="Clear download history"
        >
          <Trash2 className="size-4" aria-hidden />
          Clear
        </Button>
      </div>

      <ul className="mt-4 divide-y divide-border">
        {entries.map((entry) => {
          const platform = entry.platform
            ? (PLATFORM_CATALOG[entry.platform]?.name ?? entry.platform)
            : "Media";
          return (
            <li key={entry.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {entry.filename ?? platform}
                </p>
                <p className="truncate text-xs text-muted" title={entry.sourceUrl}>
                  {entry.sourceUrl}
                </p>
              </div>
              {onReprocess ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onReprocess(entry.sourceUrl)}
                  aria-label="Fetch this link again"
                >
                  <RefreshCw className="size-4" aria-hidden />
                  Fetch again
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
        <Label htmlFor="history-toggle" className="text-xs text-muted">
          Disable history entirely
        </Label>
        <Switch
          id="history-toggle"
          checked={disabled}
          onCheckedChange={handleToggle}
          aria-label="Disable download history"
        />
      </div>
    </section>
  );
}