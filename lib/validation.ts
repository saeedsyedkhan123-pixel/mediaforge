import { z } from "zod";

export const videoQualitySchema = z.enum([
  "max",
  "4320",
  "2160",
  "1440",
  "1080",
  "720",
  "480",
  "360",
  "240",
  "144",
]);

export const audioFormatSchema = z.enum(["best", "mp3", "ogg", "wav", "opus"]);

export const audioBitrateSchema = z.enum(["320", "256", "128", "96", "64", "8"]);

export const filenameStyleSchema = z.enum([
  "classic",
  "pretty",
  "basic",
  "nerdy",
]);

export const downloadModeSchema = z.enum(["auto", "audio", "mute"]);

export const localProcessingSchema = z.enum(["disabled", "preferred", "forced"]);

const urlSchema = z
  .string()
  .trim()
  .min(1, { message: "Please paste a link first." })
  .max(2048, { message: "That link is too long. Try a shorter URL." })
  .refine(
    (value) => {
      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    },
    {
      message:
        "Invalid URL. Use a complete link such as https://www.youtube.com/watch?v=...",
    },
  )
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.username === "" && url.password === "";
    } catch {
      return true;
    }
  }, {
    message: "URLs may not contain embedded usernames or passwords.",
  });

export const settingsSchema = z
  .object({
    downloadMode: downloadModeSchema.default("auto"),
    videoQuality: videoQualitySchema.default("1080"),
    audioFormat: audioFormatSchema.default("mp3"),
    audioBitrate: audioBitrateSchema.default("128"),
    filenameStyle: filenameStyleSchema.default("pretty"),
    youtubeVideoCodec: z.enum(["h264", "av1", "vp9"]).default("h264"),
    youtubeVideoContainer: z
      .enum(["auto", "mp4", "webm", "mkv"])
      .default("mp4"),
    disableMetadata: z.boolean().default(false),
    alwaysProxy: z.boolean().default(false),
    localProcessing: localProcessingSchema.default("disabled"),
    subtitleLang: z
      .string()
      .trim()
      .max(8, { message: "Subtitle language must be a short ISO language code." })
      .regex(/^[a-z]{2,3}$/i, {
        message: "Subtitle language must be an ISO 639-1 code such as en or fr.",
      })
      .optional()
      .or(z.literal("").transform(() => undefined)),
    convertGif: z.boolean().default(true),
    allowH265: z.boolean().default(false),
    tiktokFullAudio: z.boolean().default(false),
    youtubeBetterAudio: z.boolean().default(false),
  })
  .strict();

export const mediaRequestSchema = z
  .object({
    url: urlSchema,
    settings: settingsSchema.optional(),
  })
  .strict();

export type MediaRequestInput = z.infer<typeof mediaRequestSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;