export type DownloadMode = "auto" | "audio" | "mute";

export type VideoQuality =
  | "max"
  | "4320"
  | "2160"
  | "1440"
  | "1080"
  | "720"
  | "480"
  | "360"
  | "240"
  | "144";

export type AudioFormat = "best" | "mp3" | "ogg" | "wav" | "opus";

export type AudioBitrate = "320" | "256" | "128" | "96" | "64" | "8";

export type FilenameStyle = "classic" | "pretty" | "basic" | "nerdy";

export type YoutubeVideoCodec = "h264" | "av1" | "vp9";

export type YoutubeVideoContainer = "auto" | "mp4" | "webm" | "mkv";

export type LocalProcessing = "disabled" | "preferred" | "forced";

export interface CobaltRequestBody {
  url: string;
  downloadMode?: DownloadMode;
  videoQuality?: VideoQuality;
  audioFormat?: AudioFormat;
  audioBitrate?: AudioBitrate;
  filenameStyle?: FilenameStyle;
  youtubeVideoCodec?: YoutubeVideoCodec;
  youtubeVideoContainer?: YoutubeVideoContainer;
  disableMetadata?: boolean;
  alwaysProxy?: boolean;
  localProcessing?: LocalProcessing;
  subtitleLang?: string;
  convertGif?: boolean;
  allowH265?: boolean;
  tiktokFullAudio?: boolean;
  youtubeBetterAudio?: boolean;
}

export interface CobaltRequestOptions {
  audioFormat?: AudioFormat;
  audioBitrate?: AudioBitrate;
  filenameStyle?: FilenameStyle;
  youtubeVideoCodec?: YoutubeVideoCodec;
  youtubeVideoContainer?: YoutubeVideoContainer;
  disableMetadata?: boolean;
  alwaysProxy?: boolean;
  localProcessing?: LocalProcessing;
}

export type CobaltStatus =
  | "redirect"
  | "tunnel"
  | "picker"
  | "local-processing"
  | "error";

export interface RedirectResult {
  status: "redirect" | "tunnel";
  url: string;
  filename: string;
}

export interface PickerItem {
  type: "photo" | "video" | "gif";
  url: string;
  thumb?: string;
}

export interface PickerResult {
  status: "picker";
  picker: PickerItem[];
  audio?: string;
  audioFilename?: string;
}

export interface LocalProcessingOutput {
  type: string;
  filename: string;
  metadata?: Record<string, unknown>;
  subtitles: boolean;
}

export interface LocalProcessingAudio {
  copy: boolean;
  format: string;
  bitrate: string;
  cover?: boolean;
  cropCover?: boolean;
}

export interface LocalProcessingResult {
  status: "local-processing";
  type: "merge" | "mute" | "audio" | "gif" | "remux";
  service: string;
  tunnel: string[];
  output: LocalProcessingOutput;
  audio?: LocalProcessingAudio;
  isHLS?: boolean;
}

export interface CobaltErrorContext {
  service?: string;
  limit?: number;
}

export interface CobaltError {
  code: string;
  context?: CobaltErrorContext;
}

export interface CobaltErrorResult {
  status: "error";
  error: CobaltError;
}

export type CobaltResponse =
  | RedirectResult
  | PickerResult
  | LocalProcessingResult
  | CobaltErrorResult;

export interface CobaltInstanceInfo {
  cobalt: {
    version?: string;
    url?: string;
    startTime?: string;
    turnstileSitekey?: string;
    services?: string[];
  };
  git?: {
    commit?: string;
    branch?: string;
    remote?: string;
  };
}

/**
 * Normalized shape returned by our /api/media route to the client.
 * The client never sees the raw cobalt payload or any internal details.
 */
export type MediaApiResult =
  | {
      kind: "redirect" | "tunnel";
      kindLabel: string;
      filename: string;
      /**
       * Same-origin download URL. For "tunnel" results this points at our
       * `/api/media/download` proxy (which streams from the Cobalt host);
       * for "redirect" results it is the direct file URL. The client never
       * needs to reach the Cobalt host directly.
       */
      downloadUrl: string;
      selectedQuality?: string;
      selectedFormat?: string;
      service?: string;
    }
  | {
      kind: "picker";
      picker: PickerItem[];
      audio?: string;
      audioFilename?: string;
      service?: string;
    }
  | {
      kind: "local-processing";
      type: string;
      service: string;
      outputFilename: string;
    };

export interface MediaApiError {
  status: "error";
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

export type MediaApiResponse =
  | { status: "ok"; result: MediaApiResult }
  | MediaApiError;

export interface InstanceInfo {
  platforms: { id: string; name: string; url: string; note?: string }[];
  source: "cobalt";
  configured: boolean;
}