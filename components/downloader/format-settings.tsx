"use client";

import * as React from "react";
import { ChevronDown, Settings2 } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { DownloadSettings } from "@/lib/settings";

interface FormatSettingsProps {
  settings: DownloadSettings;
  onChange: (patch: Partial<DownloadSettings>) => void;
}

const QUALITY_OPTIONS = [
  { value: "max", label: "Highest available (max)" },
  { value: "4320", label: "4320p (8K)" },
  { value: "2160", label: "2160p (4K)" },
  { value: "1440", label: "1440p (2K)" },
  { value: "1080", label: "1080p (Full HD)" },
  { value: "720", label: "720p (HD)" },
  { value: "480", label: "480p" },
  { value: "360", label: "360p" },
  { value: "240", label: "240p" },
  { value: "144", label: "144p" },
] as const;

const MODE_OPTIONS = [
  { value: "auto", label: "Auto (best match)" },
  { value: "audio", label: "Audio only" },
  { value: "mute", label: "Mute audio (video)" },
] as const;

const AUDIO_FORMAT_OPTIONS = [
  { value: "best", label: "Best available" },
  { value: "mp3", label: "MP3" },
  { value: "ogg", label: "OGG" },
  { value: "wav", label: "WAV" },
  { value: "opus", label: "Opus" },
] as const;

const BITRATE_OPTIONS = [
  { value: "320", label: "320 kbps" },
  { value: "256", label: "256 kbps" },
  { value: "128", label: "128 kbps" },
  { value: "96", label: "96 kbps" },
  { value: "64", label: "64 kbps" },
  { value: "8", label: "8 kbps" },
] as const;

const CONTAINER_OPTIONS = [
  { value: "auto", label: "Auto" },
  { value: "mp4", label: "MP4" },
  { value: "webm", label: "WebM" },
  { value: "mkv", label: "MKV" },
] as const;

const CODEC_OPTIONS = [
  { value: "h264", label: "H.264 (most compatible)" },
  { value: "av1", label: "AV1" },
  { value: "vp9", label: "VP9" },
] as const;

const FILENAME_OPTIONS = [
  { value: "classic", label: "Classic" },
  { value: "pretty", label: "Pretty" },
  { value: "basic", label: "Basic" },
  { value: "nerdy", label: "Nerdy" },
] as const;

export function FormatSettings({ settings, onChange }: FormatSettingsProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="w-full">
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-medium text-foreground/85 transition-colors hover:border-accent/40 hover:text-accent focus-visible:outline-2 focus-visible:outline-ring data-[state=open]:border-accent/40">
        <span className="flex items-center gap-2">
          <Settings2 className="size-4 text-muted" aria-hidden />
          Advanced settings
        </span>
        <ChevronDown
          className={cn("size-4 text-muted transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </CollapsibleTrigger>

      <CollapsibleContent className="overflow-hidden transition-all data-[state=closed]:hidden">
        <div
          className={cn(
            "-mt-2 grid gap-4 rounded-b-2xl border border-t-0 border-border bg-surface p-4 pt-6 sm:grid-cols-2",
          )}
        >
          <SettingField label="Download mode">
            <Select
              value={settings.downloadMode}
              onValueChange={(value) =>
                onChange({ downloadMode: value as DownloadSettings["downloadMode"] })
              }
            >
              <SelectTrigger aria-label="Download mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingField>

          <SettingField label="Video quality">
            <Select
              value={settings.videoQuality}
              onValueChange={(value) =>
                onChange({ videoQuality: value as DownloadSettings["videoQuality"] })
              }
            >
              <SelectTrigger aria-label="Video quality">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {QUALITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingField>

          <SettingField label="Container (YouTube)">
            <Select
              value={settings.youtubeVideoContainer}
              onValueChange={(value) =>
                onChange({
                  youtubeVideoContainer: value as DownloadSettings["youtubeVideoContainer"],
                })
              }
            >
              <SelectTrigger aria-label="Video container">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CONTAINER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingField>

          <SettingField label="Video codec (YouTube)">
            <Select
              value={settings.youtubeVideoCodec}
              onValueChange={(value) =>
                onChange({ youtubeVideoCodec: value as DownloadSettings["youtubeVideoCodec"] })
              }
            >
              <SelectTrigger aria-label="Video codec">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CODEC_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingField>

          <SettingField label="Audio format">
            <Select
              value={settings.audioFormat}
              onValueChange={(value) =>
                onChange({ audioFormat: value as DownloadSettings["audioFormat"] })
              }
            >
              <SelectTrigger aria-label="Audio format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AUDIO_FORMAT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingField>

          <SettingField label="Audio bitrate">
            <Select
              value={settings.audioBitrate}
              onValueChange={(value) =>
                onChange({ audioBitrate: value as DownloadSettings["audioBitrate"] })
              }
            >
              <SelectTrigger aria-label="Audio bitrate">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BITRATE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingField>

          <SettingField label="Filename style">
            <Select
              value={settings.filenameStyle}
              onValueChange={(value) =>
                onChange({ filenameStyle: value as DownloadSettings["filenameStyle"] })
              }
            >
              <SelectTrigger aria-label="Filename style">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FILENAME_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingField>

          <SettingField label="Subtitle language" hint="ISO 639-1, e.g. en, fr, de">
            <Input
              value={settings.subtitleLang}
              onChange={(event) =>
                onChange({ subtitleLang: event.target.value.toLowerCase() })
              }
              placeholder="Optional"
              aria-label="Subtitle language"
              maxLength={8}
              autoComplete="off"
            />
          </SettingField>

          <ToggleRow
            label="Preserve metadata"
            description="Keep titles and artist info in files"
            checked={!settings.disableMetadata}
            onCheckedChange={(checked) => onChange({ disableMetadata: !checked })}
          />
          <ToggleRow
            label="Convert GIFs"
            description="Convert supported images to animated GIF"
            checked={settings.convertGif}
            onCheckedChange={(checked) => onChange({ convertGif: checked })}
          />
          <ToggleRow
            label="Allow H.265/HEVC (TikTok)"
            description="May not work in every browser"
            checked={settings.allowH265}
            onCheckedChange={(checked) => onChange({ allowH265: checked })}
          />
          <ToggleRow
            label="TikTok original / full audio"
            description="Include the original sound from the video"
            checked={settings.tiktokFullAudio}
            onCheckedChange={(checked) => onChange({ tiktokFullAudio: checked })}
          />
          <ToggleRow
            label="Better YouTube audio"
            description="Request higher-quality audio streams"
            checked={settings.youtubeBetterAudio}
            onCheckedChange={(checked) => onChange({ youtubeBetterAudio: checked })}
          />
          <ToggleRow
            label="Proxy all files"
            description="Always route downloads through the processing server"
            checked={settings.alwaysProxy}
            onCheckedChange={(checked) => onChange({ alwaysProxy: checked })}
          />

          <SettingField
            label="Local processing"
            hint="Requires FFmpeg in the browser; most formats default to disabled"
          >
            <Select
              value={settings.localProcessing}
              onValueChange={(value) =>
                onChange({ localProcessing: value as DownloadSettings["localProcessing"] })
              }
            >
              <SelectTrigger aria-label="Local processing">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="disabled">Disabled</SelectItem>
                <SelectItem value="preferred">Preferred</SelectItem>
                <SelectItem value="forced">Forced</SelectItem>
              </SelectContent>
            </Select>
          </SettingField>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function SettingField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div>
        <span className="text-xs font-medium text-foreground/70">{label}</span>
        {hint ? <p className="mt-0.5 text-[11px] text-muted/60">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-border/60 bg-surface-2/50 p-3">
      <div>
        <Label className="text-xs font-medium">{label}</Label>
        <p className="mt-0.5 text-[11px] text-muted/60">{description}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={label}
      />
    </div>
  );
}