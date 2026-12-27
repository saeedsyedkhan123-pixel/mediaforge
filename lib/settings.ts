export interface DownloadSettings {
  downloadMode: "auto" | "audio" | "mute";
  videoQuality: "max" | "4320" | "2160" | "1440" | "1080" | "720" | "480" | "360" | "240" | "144";
  audioFormat: "best" | "mp3" | "ogg" | "wav" | "opus";
  audioBitrate: "320" | "256" | "128" | "96" | "64" | "8";
  filenameStyle: "classic" | "pretty" | "basic" | "nerdy";
  youtubeVideoCodec: "h264" | "av1" | "vp9";
  youtubeVideoContainer: "auto" | "mp4" | "webm" | "mkv";
  disableMetadata: boolean;
  alwaysProxy: boolean;
  localProcessing: "disabled" | "preferred" | "forced";
  subtitleLang: string;
  convertGif: boolean;
  allowH265: boolean;
  tiktokFullAudio: boolean;
  youtubeBetterAudio: boolean;
}

type DeepPartial<T> = {
  [P in keyof T]?: T[P];
};

export const DEFAULT_SETTINGS: DownloadSettings = {
  downloadMode: "auto",
  videoQuality: "1080",
  audioFormat: "mp3",
  audioBitrate: "128",
  filenameStyle: "pretty",
  youtubeVideoCodec: "h264",
  youtubeVideoContainer: "mp4",
  disableMetadata: false,
  alwaysProxy: false,
  // Keep server-side processing off: Cobalt's plain tunnel path merges the
  // separate video + audio streams itself (ffmpeg on the server), which is
  // what gives video downloads sound. Client-side "local-processing" instead
  // returns the raw streams and would need the browser to merge them.
  localProcessing: "disabled",
  subtitleLang: "",
  convertGif: true,
  allowH265: false,
  tiktokFullAudio: false,
  youtubeBetterAudio: false,
};

export function mergeSettings(patch: DeepPartial<DownloadSettings>): DownloadSettings {
  return { ...DEFAULT_SETTINGS, ...patch };
}

export function localProcessingLabel(value: DownloadSettings["localProcessing"]): string {
  switch (value) {
    case "preferred":
      return "Preferred (best quality, may need processing)";
    case "forced":
      return "Forced (browser-side processing always)";
    default:
      return "Disabled";
  }
}