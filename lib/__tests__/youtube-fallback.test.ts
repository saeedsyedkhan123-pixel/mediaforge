import { describe, it, expect } from "vitest";
import {
  pickStreamFormat,
  sanitizeTitle,
  buildYoutubeFilename,
  type YtEntry,
} from "@/lib/youtube-fallback";
import { settingsSchema, type SettingsInput } from "@/lib/validation";

const DEFAULT_SETTINGS: SettingsInput = settingsSchema.parse({});

function entry(formats: YtEntry["formats"]): YtEntry {
  return { id: "abc", title: "Test Song", formats };
}

describe("pickStreamFormat", () => {
  it("picks the highest-audio direct track in audio mode", () => {
    const result = pickStreamFormat(
      entry([
        {
          ext: "webm",
          acodec: "opus",
          vcodec: "none",
          abr: 96,
          url: "https://a.example/v.webm",
        },
        {
          ext: "m4a",
          acodec: "mp4a.40.2",
          vcodec: "none",
          abr: 129,
          url: "https://a.example/v.m4a",
        },
      ]),
      { ...DEFAULT_SETTINGS, downloadMode: "audio" },
    );
    expect(result?.url).toContain("v.m4a");
    expect(result?.ext).toBe("m4a");
  });

  it("prefers combined streams within the quality cap", () => {
    const result = pickStreamFormat(
      entry([
        {
          ext: "webm",
          acodec: "opus",
          vcodec: "vp9",
          height: 1080,
          url: "https://a.example/1080.webm",
        },
        {
          ext: "mp4",
          acodec: "mp4a.40.2",
          vcodec: "avc1.640028",
          height: 720,
          url: "https://a.example/720.mp4",
        },
      ]),
      DEFAULT_SETTINGS,
    );
    expect(result?.url).toContain("720.mp4");
    expect(result?.height).toBe(720);
  });

  it("falls back to video-only when no combined stream is in range", () => {
const result = pickStreamFormat(
      entry([
        {
          ext: "webm",
          acodec: "none",
          vcodec: "vp9",
          height: 360,
          url: "https://a.example/360.webm",
        },
        {
          ext: "webm",
          acodec: "none",
          vcodec: "vp9",
          height: 1080,
          url: "https://a.example/1080.webm",
        },
      ]),
      { ...DEFAULT_SETTINGS, videoQuality: "720" },
    );
    expect(result?.url).toContain("360.webm");
    expect(result?.height).toBe(360);
  });

  it("ignores manifest-only formats (no direct URL)", () => {
    const entryData: YtEntry = {
      id: "abc",
      title: "T",
      formats: [
        { ext: "m4a", acodec: "mp4a.40.2", vcodec: "none", manifest_url: "https://a.example/master.m3u8" },
      ],
    };
    expect(pickStreamFormat(entryData, { ...DEFAULT_SETTINGS, downloadMode: "audio" })).toBeNull();
  });
});

describe("sanitizeTitle / buildYoutubeFilename", () => {
  it("strips invalid filename characters", () => {
    expect(sanitizeTitle('a/b\\c:d*e?f"g<h>i|j')).toBe("abcdefghij");
  });

  it("caps very long titles and appends the youtube marker", () => {
    const filename = buildYoutubeFilename("x".repeat(300), "m4a");
    expect(filename.endsWith(" (youtube).m4a")).toBe(true);
    expect(filename.length).toBeLessThan(160);
  });
});
