import { describe, it, expect } from "vitest";
import {
  ApiError,
  CobaltConfigError,
  CobaltRequestRejectedError,
  MalformedResponseError,
  RequestTimeoutError,
  friendlyCobaltError,
  toFriendlyError,
} from "@/lib/errors";

describe("friendlyCobaltError", () => {
  it("maps unknown codes to a friendly generic message", () => {
    const friendly = friendlyCobaltError("some.unknown.code");
    expect(friendly.httpStatus).toBe(422);
    expect(friendly.message.length).toBeGreaterThan(0);
  });

  it("maps unsupported.url with a service context", () => {
    const friendly = friendlyCobaltError("unsupported.url", { service: "youtube" });
    expect(friendly.message.toLowerCase()).toContain("youtube");
  });

  it("maps private content codes", () => {
    const friendly = friendlyCobaltError("video.private");
    expect(friendly.message.toLowerCase()).toContain("private");
  });

  it("maps rate limit codes to 429 with retry", () => {
    const friendly = friendlyCobaltError("rate.limit", { limit: 20 });
    expect(friendly.httpStatus).toBe(429);
    expect(friendly.retryAfterSeconds).toBeDefined();
  });

  it("maps duration limit codes", () => {
    const friendly = friendlyCobaltError("duration.limit", { limit: 10800 });
    expect(friendly.message.toLowerCase()).toContain("duration");
  });

  it("maps auth errors", () => {
    const friendly = friendlyCobaltError("api.auth.key.missing");
    expect(friendly.httpStatus).toBe(401);
  });

  it("maps not-found to 404", () => {
    const friendly = friendlyCobaltError("not.found");
    expect(friendly.httpStatus).toBe(404);
  });
});

describe("toFriendlyError", () => {
  it("never leaks timeout internals", () => {
    const friendly = toFriendlyError(new RequestTimeoutError());
    expect(friendly.httpStatus).toBe(504);
    expect(friendly.message).not.toContain("AbortController");
  });

  it("never leaks malformed internals", () => {
    const friendly = toFriendlyError(new MalformedResponseError());
    expect(friendly.httpStatus).toBe(502);
    expect(friendly.message).not.toContain("JSON");
  });

  it("handles the missing-configuration case", () => {
    const friendly = toFriendlyError(new CobaltConfigError());
    expect(friendly.httpStatus).toBe(503);
    expect(friendly.message).not.toContain("COBALT_API_URL");
  });

  it("maps rejected cobalt requests to a clear unsupported-link error", () => {
    const friendly = toFriendlyError(new CobaltRequestRejectedError());
    expect(friendly.httpStatus).toBe(422);
    expect(friendly.code).toBe("unsupported.link");
  });

  it("handles arbitrary exceptions safely", () => {
    const friendly = toFriendlyError(new Error("super secret stack trace"));
    expect(friendly.httpStatus).toBe(500);
    expect(friendly.message).not.toContain("secret");
  });

  it("passes through ApiError details", () => {
    const friendly = toFriendlyError(new ApiError(429, "rate.limit", "Too many requests.", 15));
    expect(friendly.httpStatus).toBe(429);
    expect(friendly.retryAfterSeconds).toBe(15);
  });
});