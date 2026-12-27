import { ApiError, friendlyCobaltError } from "@/lib/errors";
import { PLATFORM_CATALOG } from "@/lib/platforms";
import { guessServiceFromUrl } from "@/lib/cobalt";
import type { CobaltResponse, MediaApiResult } from "@/types/cobalt";

function detectService(inputUrl: string): string | undefined {
  const guessed = guessServiceFromUrl(inputUrl);
  if (guessed && PLATFORM_CATALOG[guessed]) return guessed;
  return guessed;
}

/**
 * Cloud-proxied ("tunnel") links are served from the Cobalt host, which the
 * browser may not be able to reach directly. They are re-routed through our
 * same-origin proxy (`/api/media/download`) so downloads always work and can
 * show progress. Falls back to the raw URL if the base URL is unknown.
 */
export function buildDownloadableUrl(
  tunnelUrl: string,
  filename: string,
): string {
  try {
    const parsed = new URL(tunnelUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return tunnelUrl;
    }
    const params = new URLSearchParams({ url: tunnelUrl });
    if (filename) params.set("filename", filename);
    const base = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
    return `${base ?? ""}/api/media/download?${params.toString()}`;
  } catch {
    return tunnelUrl;
  }
}

function showQuality(
  rawMode: string | undefined,
  rawQuality: string | undefined,
): string | undefined {
  if (rawMode === "audio") return undefined;
  return rawQuality ?? "1080";
}

function showFormat(
  rawMode: string | undefined,
  rawAudio: string | undefined,
  rawContainer: string | undefined,
): string | undefined {
  if (rawMode === "audio") return rawAudio ?? "mp3";
  return rawContainer && rawContainer !== "auto" ? rawContainer : "mp4";
}

export interface NormalizeInput {
  downloadMode?: string;
  videoQuality?: string;
  audioFormat?: string;
  youtubeVideoContainer?: string;
}

/**
 * Normalizes a validated cobalt response into the whitelisted client shape.
 * Throws ApiError for cobalt error responses. Only safe fields are returned.
 */
export function normalizeCobaltResponse(
  result: CobaltResponse,
  inputUrl: string,
  settings: NormalizeInput,
): MediaApiResult {
  const service = detectService(inputUrl);

  switch (result.status) {
    case "redirect":
      return {
        kind: result.status,
        kindLabel: "Direct link",
        filename: result.filename,
        downloadUrl: result.url,
        selectedQuality: showQuality(settings.downloadMode, settings.videoQuality),
        selectedFormat: showFormat(
          settings.downloadMode,
          settings.audioFormat,
          settings.youtubeVideoContainer,
        ),
        service,
      };
    case "tunnel":
      return {
        kind: result.status,
        kindLabel: "Proxied stream",
        filename: result.filename,
        downloadUrl: buildDownloadableUrl(result.url, result.filename),
        selectedQuality: showQuality(settings.downloadMode, settings.videoQuality),
        selectedFormat: showFormat(
          settings.downloadMode,
          settings.audioFormat,
          settings.youtubeVideoContainer,
        ),
        service,
      };
    case "picker":
      return {
        kind: "picker",
        picker: result.picker,
        audio: result.audio,
        audioFilename: result.audioFilename,
        service,
      };
    case "local-processing": {
      // Cobalt merges separate video + audio streams (so the file has sound).
      // The response carries a ready tunnel URL for the merged output — treat
      // it like a tunnel result so the client gets a download button.
      const tunnel = result.tunnel?.find((t) => t) ?? result.tunnel?.[0];
      if (tunnel && result.output.filename) {
        return {
          kind: "tunnel",
          kindLabel: "Proxied stream",
          filename: result.output.filename,
          downloadUrl: buildDownloadableUrl(tunnel, result.output.filename),
          selectedQuality: showQuality(settings.downloadMode, settings.videoQuality),
          selectedFormat: showFormat(
            settings.downloadMode,
            settings.audioFormat,
            settings.youtubeVideoContainer,
          ),
          service: result.service || service || "unknown",
        };
      }
      return {
        kind: "local-processing",
        type: result.type,
        service: result.service || service || "unknown",
        outputFilename: result.output?.filename ?? "media",
      };
    }
    case "error":
      break;
    default:
      // Unknown status: treat as malformed.
      break;
  }

  const friendly = friendlyCobaltError(result.error.code, result.error.context);
  throw new ApiError(
    friendly.httpStatus,
    friendly.code,
    friendly.message,
    friendly.retryAfterSeconds,
  );
}