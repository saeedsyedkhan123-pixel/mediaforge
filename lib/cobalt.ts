import {
  CobaltConfigError,
  CobaltAuthRequiredError,
  CobaltRateLimitedError,
  CobaltRequestRejectedError,
  RequestTimeoutError,
  MalformedResponseError,
} from "@/lib/errors";
import type {
  CobaltInstanceInfo,
  CobaltRequestBody,
  CobaltResponse,
} from "@/types/cobalt";

export const COBALT_REQUEST_TIMEOUT_MS = 30_000;

export function getCobaltUrl(): string {
  const url = process.env.COBALT_API_URL;
  if (!url) {
    throw new CobaltConfigError();
  }
  const trimmed = url.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new CobaltConfigError();
  }
  return trimmed;
}

export function getCobaltApiKey(): string | undefined {
  return process.env.COBALT_API_KEY?.trim() || undefined;
}

/**
 * POST a validated request to the self-hosted Cobalt instance.
 * Handles auth, timeouts, and safe body sending. Never logs the media URL
 * (it may contain private query parameters).
 *
 * `overrides` is only used by tests to swap the fetch implementation and
 * shorten timeouts; the production route calls it with defaults.
 */
export async function requestCobalt(
  body: CobaltRequestBody,
  overrides?: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<CobaltResponse> {
  const baseUrl = getCobaltUrl();
  const apiKey = getCobaltApiKey();
  const fetchImpl = overrides?.fetchImpl ?? fetch;
  const timeoutMs = overrides?.timeoutMs ?? COBALT_REQUEST_TIMEOUT_MS;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}/`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Api-Key ${apiKey}` } : {}),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      });
    } catch (error) {
      // Note: we log only the *status*, never the request body/URL.
      console.error(
        `cobalt.request_failed ${error instanceof Error ? error.message : "unknown"}`,
      );
      if (controller.signal.aborted) {
        throw new RequestTimeoutError();
      }
      throw error;
    }

    const text = await response.text();

    if (response.status === 401) {
      throw new CobaltAuthRequiredError();
    }
    if (response.status === 429) {
      const retryAfter = response.headers.get("retry-after");
      console.error(`cobalt.http_429 retry_after=${retryAfter ?? "unspecified"}`);
      throw new CobaltRateLimitedError(
        retryAfter ? Number.parseInt(retryAfter, 10) : undefined,
      );
    }
    // Cobalt rejects unprocessable links (private/region-locked/unsupported,
    // services disabled on this instance...) with a bare 4xx and no JSON.
    if (
      response.status === 400 ||
      response.status === 404 ||
      response.status === 408 ||
      response.status === 422
    ) {
      let upstreamCode = "no_error_code";
      try {
        const details = JSON.parse(text);
        const code = details?.error?.code;
        if (typeof code === "string" && /^[a-zA-Z0-9_.-]{1,120}$/.test(code)) {
          upstreamCode = code;
        }
      } catch {
        upstreamCode = "non_json_response";
      }
      console.error(`cobalt.rejected status=${response.status} code=${upstreamCode}`);
      throw new CobaltRequestRejectedError();
    }
    if (!response.ok) {
      console.error(`cobalt.http_error status=${response.status}`);
      throw new MalformedResponseError();
    }

    if (!text) {
      throw new MalformedResponseError();
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new MalformedResponseError();
    }

    if (!isCobaltResponse(parsed)) {
      throw new MalformedResponseError();
    }
    return parsed;
  } finally {
    clearTimeout(timeout);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCobaltResponse(value: unknown): value is CobaltResponse {
  if (!isRecord(value)) return false;
  const status = value.status;
  if (
    status === "redirect" ||
    status === "tunnel"
  ) {
    return typeof value.url === "string" && typeof value.filename === "string";
  }
  if (status === "picker") {
    return Array.isArray(value.picker);
  }
  if (status === "local-processing") {
    return isRecord(value.output);
  }
  if (status === "error") {
    return isRecord(value.error) && typeof value.error.code === "string";
  }
  return false;
}

/**
 * Fetch basic instance info (supported services, version, ...).
 * Best-effort: returns an empty list if unavailable so the UI does not break.
 */
export async function getCobaltInstanceInfo(
  overrides?: {
    fetchImpl?: typeof fetch;
  },
): Promise<CobaltInstanceInfo> {
  const baseUrl = getCobaltUrl();
  const apiKey = getCobaltApiKey();
  const fetchImpl = overrides?.fetchImpl ?? fetch;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await fetchImpl(baseUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(apiKey ? { Authorization: `Api-Key ${apiKey}` } : {}),
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      console.error(`cobalt.info_error status=${response.status}`);
      return { cobalt: {} };
    }

    const parsed = (await response.json()) as CobaltInstanceInfo;
    if (!isRecord(parsed) || !isRecord(parsed.cobalt)) {
      return { cobalt: {} };
    }
    return parsed;
  } catch (error) {
    console.error(
      `cobalt.info_failed ${error instanceof Error ? error.message : "unknown"}`,
    );
    return { cobalt: {} };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Best-effort heuristic mapping a source URL host to a cobalt service id.
 * This only feeds the "Detected platform" label on results; it never changes
 * processing behavior.
 */
export function guessServiceFromUrl(rawUrl: string): string | undefined {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const parts = host.split(".");
    const domain = parts.slice(-2).join(".");

    const map: Record<string, string> = {
      "youtube.com": "youtube",
      "youtu.be": "youtube",
      "facebook.com": "facebook",
      "fb.watch": "facebook",
      "fb.com": "facebook",
      "instagram.com": "instagram",
      "tiktok.com": "tiktok",
      "x.com": "twitter",
      "twitter.com": "oldtwitter",
      "reddit.com": "reddit",
      "vimeo.com": "vimeo",
      "soundcloud.com": "soundcloud",
      "pinterest.com": "pinterest",
      "pinterest.de": "pinterest",
      "vk.com": "vk",
      "tumblr.com": "tumblr",
      "rutube.ru": "rutube",
      "bilibili.com": "bilibili",
      "streamable.com": "streamable",
      "ok.ru": "ok",
      "loom.com": "loom",
      "loop.com": "loop",
      "dailymotion.com": "dailymotion",
      "kick.com": "kick",
      "9gag.com": "9gag",
    };
    return map[domain];
  } catch {
    return undefined;
  }
}