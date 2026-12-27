import { describe, it, expect } from "vitest";
import { mediaRequestSchema } from "@/lib/validation";

function baseBody() {
  return {
    url: "https://www.youtube.com/watch?v=x",
  };
}

describe("mediaRequestSchema", () => {
  it("accepts a valid request with default settings", () => {
    const parsed = mediaRequestSchema.safeParse(baseBody());
    expect(parsed.success).toBe(true);
  });

  it("rejects unknown top-level fields such as a permission marker", () => {
    const parsed = mediaRequestSchema.safeParse({
      ...baseBody(),
      confirmedPermission: true,
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts a valid request with settings", () => {
    const parsed = mediaRequestSchema.safeParse({
      ...baseBody(),
      settings: {
        downloadMode: "audio",
        videoQuality: "max",
        audioFormat: "opus",
        audioBitrate: "320",
        filenameStyle: "nerdy",
        youtubeVideoCodec: "av1",
        youtubeVideoContainer: "webm",
        localProcessing: "preferred",
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects an invalid protocol", () => {
    const parsed = mediaRequestSchema.safeParse({
      url: "ftp://example.com/file",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.message.toLowerCase().includes("invalid url"))).toBe(true);
    }
  });

  it("rejects an empty URL", () => {
    const parsed = mediaRequestSchema.safeParse({
      url: "",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects embedded credentials", () => {
    const parsed = mediaRequestSchema.safeParse({
      url: "https://user:pass@youtube.com/watch",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects unknown top-level fields", () => {
    const parsed = mediaRequestSchema.safeParse({
      ...baseBody(),
      arbitraryProxyTarget: "http://evil.example/",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects unknown settings fields", () => {
    const parsed = mediaRequestSchema.safeParse({
      ...baseBody(),
      settings: { somethingElse: true },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects an out-of-range quality value", () => {
    const parsed = mediaRequestSchema.safeParse({
      ...baseBody(),
      settings: { videoQuality: "9999" },
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects an overlong URL", () => {
    const parsed = mediaRequestSchema.safeParse({
      url: `https://example.com/${"a".repeat(2200)}`,
    });
    expect(parsed.success).toBe(false);
  });

  it("coerces an empty subtitle language to undefined", () => {
    const parsed = mediaRequestSchema.safeParse({
      ...baseBody(),
      settings: { subtitleLang: "" },
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects an invalid subtitle language", () => {
    const parsed = mediaRequestSchema.safeParse({
      ...baseBody(),
      settings: { subtitleLang: "not-a-valid-code" },
    });
    expect(parsed.success).toBe(false);
  });
});