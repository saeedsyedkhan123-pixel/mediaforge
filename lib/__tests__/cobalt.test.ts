import { afterEach, describe, expect, it, vi } from "vitest";
import { requestCobalt, getCobaltInstanceInfo, getCobaltUrl } from "@/lib/cobalt";
import {
  CobaltConfigError,
  CobaltRequestRejectedError,
  RequestTimeoutError,
} from "@/lib/errors";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

function jsonResponse(body: unknown, opts: { status?: number; headers?: Record<string, string> } = {}): Response {
  return new Response(JSON.stringify(body), {
    status: opts.status ?? 200,
    headers: { "Content-Type": "application/json", ...(opts.headers ?? {}) },
  });
}

describe("getCobaltUrl", () => {
  it("throws when COBALT_API_URL is missing", () => {
    delete process.env.COBALT_API_URL;
    expect(() => getCobaltUrl()).toThrow(CobaltConfigError);
  });

  it("throws when COBALT_API_URL is not http(s)", () => {
    process.env.COBALT_API_URL = "ftp://localhost:9000";
    expect(() => getCobaltUrl()).toThrow(CobaltConfigError);
  });

  it("returns the trimmed base URL", () => {
    process.env.COBALT_API_URL = "http://localhost:9000/";
    expect(getCobaltUrl()).toBe("http://localhost:9000");
  });
});

describe("requestCobalt", () => {
  it("throws CobaltConfigError when the URL is missing", async () => {
    delete process.env.COBALT_API_URL;
    await expect(
      requestCobalt({ url: "https://youtube.com/watch?v=x" }),
    ).rejects.toThrow(CobaltConfigError);
  });

  it("sends Api-Key Authorization when the key is configured", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    process.env.COBALT_API_KEY = "test-key-123";
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
      return jsonResponse({ status: "redirect", url: "https://cdn.example/v.mp4", filename: "video.mp4" });
    });
    const res = await requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch });
    expect(res.status).toBe("redirect");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe("Api-Key test-key-123");
  });

  it("omits Authorization when no key is configured", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    delete process.env.COBALT_API_KEY;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
      return jsonResponse({ status: "tunnel", url: "http://localhost:9000/tunnel/abc", filename: "a.mp4" });
    });
    await requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it("normalizes a redirect response", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse({ status: "redirect", url: "https://cdn.example/v.mp4?token=x", filename: "my-video.mp4" });
    });
    const res = await requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch });
    expect(res.status).toBe("redirect");
    if (res.status === "redirect") {
      expect(res.filename).toBe("my-video.mp4");
      expect(res.url).toBe("https://cdn.example/v.mp4?token=x");
    }
  });

  it("normalizes a tunnel response", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse({ status: "tunnel", url: "http://localhost:9000/tunnel/xyz", filename: "stream.mkv" });
    });
    const res = await requestCobalt({ url: "https://x.com/x" }, { fetchImpl: fetchMock as typeof fetch });
    expect(res.status).toBe("tunnel");
  });

  it("normalizes a picker response", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse({
        status: "picker",
        audio: "http://localhost:9000/tunnel/audio",
        audioFilename: "sound.mp3",
        picker: [
          { type: "photo", url: "u1", thumb: "t1" },
          { type: "video", url: "u2" },
        ],
      });
    });
    const res = await requestCobalt({ url: "https://instagram.com/p/x" }, { fetchImpl: fetchMock as typeof fetch });
    expect(res.status).toBe("picker");
    if (res.status === "picker") {
      expect(res.picker).toHaveLength(2);
      expect(res.audioFilename).toBe("sound.mp3");
    }
  });

  it("normalizes an error response", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse({ status: "error", error: { code: "video.private" } });
    });
    const res = await requestCobalt({ url: "https://vimeo.com/x" }, { fetchImpl: fetchMock as typeof fetch });
    expect(res.status).toBe("error");
    if (res.status === "error") {
      expect(res.error.code).toBe("video.private");
    }
  });

  it("throws RequestTimeoutError on timeout", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("The user aborted a request.");
          error.name = "AbortError";
          reject(error);
        });
      });
    });
    await expect(
      requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch, timeoutMs: 20 }),
    ).rejects.toThrow(RequestTimeoutError);
  });

  it("throws on HTTP 401", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse({ status: "error", error: { code: "api.auth.key.missing" } }, { status: 401 });
    });
    await expect(
      requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch }),
    ).rejects.toThrow(/auth/i);
  });

  it("throws a rate-limit error with retry-after on 429", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse(
        { status: "error", error: { code: "rate.limit", context: { limit: 20 } } },
        { status: 429, headers: { "retry-after": "42" } },
      );
    });
    await expect(
      requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch }),
    ).rejects.toMatchObject({ name: "CobaltRateLimitedError", retryAfterSeconds: 42 });
  });

  it("rejects unsupported links on bare 4xx with a clear error", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    for (const status of [400, 404, 408, 422]) {
      const fetchMock = vi.fn(async (): Promise<Response> => {
        return new Response("", { status });
      });
      await expect(
        requestCobalt({ url: "https://vimeo.com/148751763" }, { fetchImpl: fetchMock as typeof fetch }),
      ).rejects.toThrow(CobaltRequestRejectedError);
    }
  });

  it("throws on malformed JSON bodies", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return new Response("this is not json", { status: 200 });
    });
    await expect(
      requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch }),
    ).rejects.toThrow(/malformed/i);
  });

  it("throws on missing body", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return new Response("", { status: 200 });
    });
    await expect(
      requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch }),
    ).rejects.toThrow(/malformed/i);
  });

  it("throws on a structurally invalid JSON body", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse({ status: "bogus" });
    });
    await expect(
      requestCobalt({ url: "https://youtube.com/x" }, { fetchImpl: fetchMock as typeof fetch }),
    ).rejects.toThrow(/malformed/i);
  });
});

describe("getCobaltInstanceInfo", () => {
  it("returns supported services from the instance info endpoint", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      return jsonResponse({
        cobalt: {
          version: "11.x",
          url: "http://localhost:9000/",
          startTime: "0",
          services: ["youtube", "instagram", "tiktok"],
        },
        git: {},
      });
    });
    const info = await getCobaltInstanceInfo({ fetchImpl: fetchMock as typeof fetch });
    expect(info.cobalt?.services).toContain("youtube");
    expect(info.cobalt?.version).toBe("11.x");
  });

  it("returns empty info when the fetch fails", async () => {
    process.env.COBALT_API_URL = "http://localhost:9000";
    const fetchMock = vi.fn(async (): Promise<Response> => {
      throw new Error("down");
    });
    const info = await getCobaltInstanceInfo({ fetchImpl: fetchMock as typeof fetch });
    expect(info.cobalt).toEqual({});
  });
});