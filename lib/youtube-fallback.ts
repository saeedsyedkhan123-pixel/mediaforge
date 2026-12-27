import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SettingsInput } from "@/lib/validation";

const execFileAsync = promisify(execFile);

/**
 * YouTube intermittently forces a "Sign in to confirm you're not a bot" wall
 * on popular videos/abuses. yt-dlp can authenticate using the browser's own
 * YouTube cookies; we retry with progressively more browsers when that wall
 * shows up, and remember which one worked.
 */
const COOKIE_BROWSERS = ["edge", "chrome"];
let usableCookieBrowser: string | null = null;
let validatedCookiesFile: string | null = null;
const PLAYER_CLIENTS = ["android"];

let cookiesFileChecked = false;
async function resolveCookiesFile(): Promise<string | null> {
  const configured = process.env.YT_COOKIES_PATH?.trim();
  const candidate = configured
    ? configured
    : join(process.cwd(), "youtube-cookies.txt");
  if (cookiesFileChecked) return validatedCookiesFile;

  cookiesFileChecked = true;
  if (!configured) {
    try {
      const stat = await fs.stat(candidate);
      if (stat.size < 32) return (validatedCookiesFile = null);
    } catch {
      return (validatedCookiesFile = null);
    }
  }
  validatedCookiesFile = candidate;
  return validatedCookiesFile;
}

async function ytDlpExec(
  bin: string,
  args: string[],
  opts: { timeout: number; maxBuffer: number },
) {
  // A real YouTube session cookie file (youtube-cookies.txt in the project
  // root, or YT_COOKIES_PATH) clears the anti-bot wall at full quality. When
  // one exists it is preferred on every call, which also skips the initial
  // walled attempt.
  const cookieFile = await resolveCookiesFile();
  if (cookieFile) {
    try {
      return await execFileAsync(bin, [...args, "--cookies", cookieFile], {
        ...opts,
        windowsHide: true,
      });
    } catch {
      // fall through: expired/invalid cookie file
    }
  }

  let firstError: unknown = new Error("yt-dlp could not extract this video.");
  try {
    return await execFileAsync(bin, args, {
      ...opts,
      windowsHide: true,
    });
  } catch (error) {
    firstError = error;
  }

  // YouTube intermittently forces a "Sign in to confirm you're not a bot"
  // wall without cookies. Silent retries with alternate player clients - the
  // `android` client reliably passes it, though it may cap quality lower.
  for (const client of PLAYER_CLIENTS) {
    try {
      return await execFileAsync(
        bin,
        [...args, "--extractor-args", `youtube:player_client=${client}`],
        { ...opts, windowsHide: true },
      );
    } catch {
      // try the next client
    }
  }

  // Last resort: use the browser's own YouTube cookies.
  const browsers = usableCookieBrowser ? [usableCookieBrowser] : COOKIE_BROWSERS;
  let lastError: unknown = firstError;
  for (const browser of browsers) {
    try {
      const result = await execFileAsync(
        bin,
        [...args, "--cookies-from-browser", browser],
        { ...opts, windowsHide: true },
      );
      usableCookieBrowser = browser;
      console.error(`youtube_fallback.cookies ok=${browser}`);
      return result;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

export interface YtFormat {
  ext?: string;
  acodec?: string;
  vcodec?: string;
  abr?: number | string;
  height?: number;
  url?: string;
  manifest_url?: string;
}

export interface YtEntry {
  id?: string;
  title?: string;
  formats?: YtFormat[];
  requested_formats?: YtFormat[];
}

export interface YoutubeStreamSelection {
  /** Absolute direct URL (googlevideo) OR, when `local` is set, a MediaForge /api/media/local?id= URL. */
  url: string;
  ext: string;
  height?: number;
  filename?: string;
  /** Set when the stream was produced locally (merged or transcoded). */
  local?: boolean;
  /** Temp file path of a locally produced stream (must be registered before serving). */
  localPath?: string;
  /** True when the selected stream is video-only and needs a merge to have sound. */
  needsMerge?: boolean;
  /** Separate audio URL for live (on-the-fly) merging of video + sound. */
  audioUrl?: string;
  /** When live-merging into mp4, the audio track needs re-encoding to AAC. */
  reencodeAudio?: boolean;
}

/** Raised when the youtube-dl fallback engine can't produce a stream. */
export class YoutubeExtractionError extends Error {
  constructor(
    public readonly code: "missing" | "failed" | "no_format" | "unavailable",
    message: string,
  ) {
    super(message);
    this.name = "YoutubeExtractionError";
  }
}

const EXT_PREFERENCE = ["m4a", "mp4", "webm", "mp3", "opus", "ogg", "flac"];

function numeric(value: number | string | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function codecOk(format: YtFormat, wantH264: boolean): boolean {
  if (!wantH264) return true;
  const codec = format.vcodec ?? "";
  return codec.includes("avc1") || codec.includes("h264") || codec === "none";
}

function sortBestAudio(a: YtFormat, b: YtFormat): number {
  const abr = numeric(b.abr) - numeric(a.abr);
  if (abr !== 0) return abr;
  const ae = b.ext ?? "";
  const be = a.ext ?? "";
  return EXT_PREFERENCE.indexOf(ae) - EXT_PREFERENCE.indexOf(be);
}

function sortBestVideo(a: YtFormat, b: YtFormat): number {
  const h = (b.height ?? 0) - (a.height ?? 0);
  if (h !== 0) return h;
  const ae = b.ext ?? "";
  const be = a.ext ?? "";
  return EXT_PREFERENCE.indexOf(ae) - EXT_PREFERENCE.indexOf(be);
}

/**
 * Selects a single downloadable format from a yt-dlp info entry, honoring the
 * mode (audio/video), quality cap, and codec preference. Prefers direct URLs
 * over HLS manifests so the bytes can be streamed through MediaForge.
 */
export function pickStreamFormat(
  entry: YtEntry,
  settings: SettingsInput,
): YoutubeStreamSelection | null {
  const formats = entry.formats ?? [];
  const direct = formats.filter((f) => typeof f.url === "string" && f.url);

  const audioTracks = direct.filter(
    (f) => f.acodec && f.acodec !== "none" && f.url,
  );

  if (settings.downloadMode === "audio") {
    const best = [...audioTracks].sort(sortBestAudio)[0];
    if (!best?.url) return null;
    return { url: best.url, ext: best.ext ?? "m4a", height: undefined };
  }

  const cap =
    settings.videoQuality === "max"
      ? Number.POSITIVE_INFINITY
      : numeric(settings.videoQuality) || 1080;
  const wantH264 = (settings.youtubeVideoCodec ?? "h264") === "h264";

  const withinCap = (f: YtFormat) => (f.height ?? 0) <= cap;

  const combined = direct.filter(
    (f) =>
      f.vcodec &&
      f.vcodec !== "none" &&
      f.acodec &&
      f.acodec !== "none" &&
      withinCap(f),
  );

  const videoOnly = direct.filter(
    (f) =>
      f.vcodec &&
      f.vcodec !== "none" &&
      (!f.acodec || f.acodec === "none") &&
      withinCap(f),
  );

  const best =
    [...combined].filter((f) => codecOk(f, wantH264)).sort(sortBestVideo)[0] ??
    [...combined].sort(sortBestVideo)[0] ??
    [...videoOnly].filter((f) => codecOk(f, wantH264)).sort(sortBestVideo)[0] ??
    [...videoOnly].sort(sortBestVideo)[0] ??
    [...audioTracks].sort(sortBestAudio)[0];
  if (!best?.url) return null;

  const hasAudio = Boolean(best.acodec && best.acodec !== "none");
  return {
    url: best.url,
    ext:
      best.ext ??
      (hasAudio ? "m4a" : "mp4"),
    height: best.height,
    // Video-only picks lack sound; the caller must merge them with the best
    // audio track (yt-dlp does video+audio separately on YouTube).
    needsMerge: !hasAudio,
  };
}

/** Strips characters that break filenames and caps the length. */
export function sanitizeTitle(title: string): string {
  return (
    title
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120) || "video"
  );
}

export function buildYoutubeFilename(
  title: string,
  ext: string,
): string {
  return `${sanitizeTitle(title)} (youtube).${ext}`;
}

function resolveYtDlpPath(): string {
  const configured = process.env.YTDLP_PATH?.trim();
  return configured ? configured : "yt-dlp";
}

function resolveFfmpegPath(): string | undefined {
  const configured = process.env.FFMPEG_PATH?.trim();
  return configured || undefined;
}

let fallbackMissingLogged = false;

async function makeTempDir(): Promise<string> {
  return fs.mkdtemp(join(tmpdir(), `mediaforge-${process.pid}-`));
}

async function removeDir(dir: string): Promise<void> {
  try {
    await fs.rm(dir, { recursive: true, force: true });
  } catch {
    // best effort
  }
}

const LIST_ARGS = [
  "--no-playlist",
  "--no-warnings",
  "--quiet",
  "--skip-download",
  "-J",
];

async function getInfo(
  bin: string,
  url: string,
  formatSelector?: string,
): Promise<YtEntry> {
  const { stdout } = await ytDlpExec(
    bin,
    [...LIST_ARGS, ...(formatSelector ? ["-f", formatSelector] : []), url],
    {
      timeout: 45_000,
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  return JSON.parse(stdout) as YtEntry;
}

function computeVideoSelector(settings: SettingsInput): string {
  const cap = numeric(settings.videoQuality) || 1080;
  const wantH264 = (settings.youtubeVideoCodec ?? "h264") === "h264";
  // Preferred codec first, then any codec, always with the best audio track so
  // the result has sound. `b` is the muxed (already combined) fallback.
  const videoPre = wantH264
    ? `bv*[height<=${cap}][vcodec^=avc1]`
    : settings.youtubeVideoCodec === "vp9"
      ? `bv*[height<=${cap}][vcodec^=vp9]`
      : `bv*[height<=${cap}]`;
  return `${videoPre}+ba/bv*[height<=${cap}]+ba/b[height<=${cap}]`;
}

/**
 * Derives the two direct streams (video-only + audio-only) YouTube exposes for
 * a video so MediaForge can mux them live. Returns null when the info entry
 * didn't include separate URLs (in which case the caller should merge locally).
 */
function liveFromRequestedFormats(
  entry: YtEntry,
  title: string,
): YoutubeStreamSelection | null {
  const rfs = (entry.requested_formats ?? []).filter(
    (f) => typeof f.url === "string" && f.url && !f.manifest_url,
  );
  if (!rfs.length) return null;

  const video = rfs.find((f) => f.vcodec && f.vcodec !== "none");
  if (!video?.url) return null;

  // Already muxed (progressive) stream — no merging needed, has sound.
  if (video.acodec && video.acodec !== "none") {
    const ext = video.ext ?? "mp4";
    return {
      url: video.url,
      ext,
      height: video.height,
      filename: buildYoutubeFilename(title, ext),
    };
  }

  const audio = rfs.find((f) => f.acodec && f.acodec !== "none");
  if (!audio?.url || audio.url === video.url) return null;

  const vcodec = (video.vcodec ?? "").toLowerCase();
  const isH264 = vcodec.includes("avc1") || vcodec.includes("h264");
  const ext: "mp4" | "mkv" = isH264 ? "mp4" : "mkv";
  const acodec = (audio.acodec ?? "").toLowerCase();
  const mp4SafeAudio =
    acodec.includes("aac") || acodec.includes("mp4a") || acodec.includes("m4a");
  return {
    url: video.url,
    audioUrl: audio.url,
    reencodeAudio: ext === "mp4" && !mp4SafeAudio,
    ext,
    height: video.height,
    filename: buildYoutubeFilename(title, ext),
  };
}

async function pickBiggestFile(dir: string, extensions: string[]) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  let best: { path: string; ext: string; size: number } | null = null;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = entry.name.split(".").pop() ?? "";
    if (entry.name.endsWith(".part") || entry.name.endsWith(".ytdl")) continue;
    const size = (await fs.stat(join(dir, entry.name))).size;
    if (!extensions.length || extensions.includes(ext.toLowerCase())) {
      if (!best || size > best.size) {
        best = { path: join(dir, entry.name), ext: ext.toLowerCase(), size };
      }
    }
  }
  return best;
}

/** Downloads and merges the best video (within quality/codec) + best audio. */
async function mergeVideoWithAudio(
  bin: string,
  url: string,
  title: string,
  settings: SettingsInput,
): Promise<YoutubeStreamSelection | null> {
  const ffmpeg = resolveFfmpegPath();
  const cap = numeric(settings.videoQuality) || 1080;
  const container = settings.youtubeVideoContainer === "auto"
    ? "mp4"
    : settings.youtubeVideoContainer;
  const selector = computeVideoSelector(settings);

  const dir = await makeTempDir();
  try {
    const args = [
      "--no-playlist",
      "--no-warnings",
      "--quiet",
      "--no-progress",
      "--ffmpeg-location",
      ffmpeg ?? "ffmpeg",
      "-f",
      selector,
      "--merge-output-format",
      container,
      "-P",
      dir,
      "-o",
      "%(id)s.%(ext)s",
      url,
    ];
    await ytDlpExec(bin, args, {
      timeout: 900_000,
      maxBuffer: 8 * 1024 * 1024,
    });
    const file = await pickBiggestFile(dir, []);
    if (!file) {
      throw new YoutubeExtractionError("failed", "merge produced no file.");
    }
    return {
      url: "",
      ext: file.ext,
      height: cap === Number.POSITIVE_INFINITY ? undefined : cap,
      filename: buildYoutubeFilename(title, file.ext),
      local: true,
      localPath: file.path,
    };
  } catch (error) {
    await removeDir(dir);
    if (error instanceof YoutubeExtractionError) throw error;
    return null;
  }
}

/**
 * Produces a downloadable stream for a YouTube URL using a local yt-dlp
 * binary. Used when the primary processing service returns an empty stream for
 * a video. Guarantees sound: merged video+audio for video mode, mp3 for audio
 * mode (or the native best audio track). The caller must verify the URL
 * belongs to YouTube before invoking this.
 */
export async function getYoutubeStream(
  inputUrl: string,
  settings: SettingsInput,
): Promise<YoutubeStreamSelection> {
  const bin = resolveYtDlpPath();
  const isVideo = settings.downloadMode !== "audio";

  let entry: YtEntry;
  try {
    entry = await getInfo(
      bin,
      inputUrl,
      isVideo ? computeVideoSelector(settings) : undefined,
    );
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (!fallbackMissingLogged && err.code === "ENOENT") {
      fallbackMissingLogged = true;
      console.error(
        "youtube_fallback.missing Set YTDLP_PATH (or install yt-dlp) to enable the fallback engine.",
      );
    }
    throw new YoutubeExtractionError(
      err.code === "ENOENT" ? "missing" : "failed",
      "yt-dlp could not extract this video.",
    );
  }

  const title = entry.title ?? "";
  const picked = pickStreamFormat(entry, settings);
  if (!picked) {
    throw new YoutubeExtractionError(
      "no_format",
      "yt-dlp found no downloadable format for this video.",
    );
  }

  if (settings.downloadMode === "audio") {
    // Serve the native best audio track directly (instant). Re-encoding to mp3
    // would require downloading the whole track first, which is what made
    // downloads feel stuck. m4a/opus/webm play everywhere.
    const ext = picked.ext || "m4a";
    return {
      ...picked,
      ext,
      filename: buildYoutubeFilename(title, ext),
    };
  }

  // Video mode: prefer muxing the two direct streams live (the download starts
  // immediately). Fall back to merging to a local temp file, then to audio-only.
  const live = liveFromRequestedFormats(entry, title);
  if (live) return live;

  const merged = await mergeVideoWithAudio(bin, inputUrl, title, settings);
  if (merged) return merged;

  return getYoutubeStream(inputUrl, { ...settings, downloadMode: "audio" });
}