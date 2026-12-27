import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/errors";
import { normalizeCobaltResponse } from "@/lib/normalize";

const SETTINGS = {
  downloadMode: "auto",
  videoQuality: "1080",
  audioFormat: "mp3",
  youtubeVideoContainer: "mp4",
};

describe("normalizeCobaltResponse", () => {
  it("normalizes a redirect result", () => {
    const result = normalizeCobaltResponse(
      { status: "redirect", url: "https://cdn.example/v.mp4?t=1", filename: "clip.mp4" },
      "https://www.youtube.com/watch?v=x",
      SETTINGS,
    );
    expect(result.kind).toBe("redirect");
    if (result.kind !== "redirect") throw new Error("expected redirect");
    expect(result.filename).toBe("clip.mp4");
    expect(result.downloadUrl).toBe("https://cdn.example/v.mp4?t=1");
    expect(result.selectedQuality).toBe("1080");
    expect(result.selectedFormat).toBe("mp4");
    expect(result.service).toBe("youtube");
  });

  it("normalizes a tunnel result", () => {
    const result = normalizeCobaltResponse(
      { status: "tunnel", url: "http://localhost:9000/tunnel/abc", filename: "song.mkv" },
      "https://vimeo.com/123",
      SETTINGS,
    );
    expect(result.kind).toBe("tunnel");
    if (result.kind !== "tunnel") throw new Error("expected tunnel");
    expect(result.kindLabel).toBe("Proxied stream");
    // Tunnel links are re-routed through the same-origin download proxy so the
    // browser never has to reach the Cobalt host directly.
    expect(result.downloadUrl).toContain("/api/media/download?");
    expect(result.downloadUrl).toContain(encodeURIComponent("http://localhost:9000/tunnel/abc"));
  });

  it("hides quality for audio-only requests", () => {
    const result = normalizeCobaltResponse(
      { status: "redirect", url: "https://cdn.example/s.mp3", filename: "song.mp3" },
      "https://soundcloud.com/u/s",
      { ...SETTINGS, downloadMode: "audio" },
    );
    expect(result.kind).toBe("redirect");
    if (result.kind !== "redirect") throw new Error("expected redirect");
    expect(result.selectedQuality).toBeUndefined();
    expect(result.selectedFormat).toBe("mp3");
  });

  it("normalizes a picker result", () => {
    const result = normalizeCobaltResponse(
      {
        status: "picker",
        picker: [{ type: "photo", url: "u", thumb: "t" }],
        audio: "audio-url",
        audioFilename: "sound.mp3",
      },
      "https://instagram.com/p/x",
      SETTINGS,
    );
    expect(result.kind).toBe("picker");
    if (result.kind !== "picker") throw new Error("expected picker");
    expect(result.picker).toHaveLength(1);
    expect(result.audioFilename).toBe("sound.mp3");
  });

  it("maps a local-processing result (merged video+audio) to a tunnel with sound", () => {
    const result = normalizeCobaltResponse(
      {
        status: "local-processing",
        type: "merge",
        service: "youtube",
        tunnel: ["t1"],
        output: { type: "video/mp4", filename: "out.mp4", subtitles: false },
        isHLS: true,
      },
      "https://youtube.com/x",
      SETTINGS,
    );
    expect(result.kind).toBe("tunnel");
    if (result.kind !== "tunnel") throw new Error("expected tunnel");
    expect(result.filename).toBe("out.mp4");
    expect(result.downloadUrl).toBe("t1");
    expect(result.service).toBe("youtube");
  });

  it("throws a friendly ApiError for cobalt error results", () => {
    expect(() =>
      normalizeCobaltResponse(
        { status: "error", error: { code: "video.private" } },
        "https://vimeo.com/x",
        SETTINGS,
      ),
    ).toThrow(ApiError);
  });

  it("throws with a 429 status for rate limits", () => {
    try {
      normalizeCobaltResponse(
        { status: "error", error: { code: "rate.limit", context: { limit: 20 } } },
        "https://vimeo.com/x",
        SETTINGS,
      );
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).httpStatus).toBe(429);
      expect((error as ApiError).message).toContain("Too many requests");
    }
  });
});