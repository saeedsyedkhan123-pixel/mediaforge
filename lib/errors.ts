export interface FriendlyError {
  httpStatus: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

const FRIENDLY_ERRORS: Record<string, (ctx?: { service?: string; limit?: number }) => string> = {
  "unsupported.url": (ctx) =>
    ctx?.service
      ? `${capitalize(ctx.service)} links aren't supported by this processing instance.`
      : "This link isn't supported by the configured processing instance.",
  "unsupported.service": () =>
    "This link isn't supported by the configured processing instance.",
  "auth.error": () =>
    "Authentication is required by the processing service. Try again in a moment.",
  "instagram.auth.error": () =>
    "Instagram may require authentication to view this public content.",
  "rate.limit": (ctx) =>
    `Too many requests. Please wait ${ctx?.limit ? `${formatSeconds(ctx.limit)} ` : "a moment "}and try again.`,
  "rate_limit": () => "Too many requests. Please wait a moment and try again.",
  "duration.limit": (ctx) =>
    ctx?.limit
      ? `This video exceeds the permitted duration limit of ${formatDuration(ctx.limit)}.`
      : "This video exceeds the permitted duration limit.",
  "video.private": () =>
    "This media is private or unavailable, so it can't be downloaded.",
  "download.video.private": () =>
    "This media is private or unavailable, so it can't be downloaded.",
  "duplicate.content": () =>
    "This media is private, unavailable, or restricted, so it can't be downloaded.",
  "not.found": () =>
    "That media could not be found. It may have been removed by its owner.",
  "network.error": () =>
    "The platform temporarily changed its media format or stopped responding.",
  "file.too_big": () =>
    "This file is too large for the processing service to handle.",
  "empty.link": () => "This link yielded no downloadable media.",
};

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.round(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

function formatDuration(seconds: number): string {
  if (seconds >= 3600) {
    return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  }
  if (seconds >= 60) {
    return `${Math.floor(seconds / 60)} minutes`;
  }
  return `${seconds} seconds`;
}

const DEFAULT_ERROR_CODE = "processing.error";

export function friendlyCobaltError(
  code: string,
  ctx?: { service?: string; limit?: number },
): FriendlyError {
  const key = FRIENDLY_ERRORS[code] ? code : DEFAULT_ERROR_CODE;
  const message =
    key === DEFAULT_ERROR_CODE && !FRIENDLY_ERRORS[code]
      ? "The processing service couldn't complete this request. Check that the link points to permitted public media and try again."
      : FRIENDLY_ERRORS[key](ctx);

  const notFoundLike = code.startsWith("not.found");
  const retryLike =
    code.includes("rate.limit") ||
    code.includes("network") ||
    code.includes("auth") ||
    code.includes("timeout");

  return {
    httpStatus:
      code.includes("rate.limit") || code === "rate_limit"
        ? 429
        : code.includes("auth") || code === "api.auth.key.missing"
          ? 401
          : notFoundLike
            ? 404
            : 422,
    code: key,
    message,
    ...(retryLike ? { retryAfterSeconds: ctx?.limit ?? 30 } : {}),
  };
}

/**
 * Map exceptions/failed requests to a safe, user-facing message.
 * Never leaks internal details.
 */
export function toFriendlyError(
  raw: unknown,
): FriendlyError {
  if (raw instanceof ApiError) {
    return {
      httpStatus: raw.httpStatus,
      code: raw.code,
      message: raw.message,
      retryAfterSeconds: raw.retryAfterSeconds,
    };
  }
  if (raw instanceof RequestTimeoutError) {
    return {
      httpStatus: 504,
      code: "timeout",
      message: "The processing service took too long to respond. Please try again.",
      retryAfterSeconds: 30,
    };
  }
  if (raw instanceof MalformedResponseError) {
    return {
      httpStatus: 502,
      code: "malformed.response",
      message:
        "The processing service returned an unexpected response. Try the same link again, or use a different format.",
    };
  }
  if (raw instanceof CobaltRequestRejectedError) {
    return {
      httpStatus: 422,
      code: "unsupported.link",
      message:
        "That link can't be processed. It may be unavailable, region-locked, or not supported by the processing service.",
    };
  }
  if (raw instanceof CobaltConfigError) {
    return {
      httpStatus: 503,
      code: "not_configured",
      message:
        "MediaForge isn't connected to a media-processing instance yet. A site administrator needs to configure the processing backend.",
    };
  }
  return {
    httpStatus: 500,
    code: "internal",
    message:
      "Something unexpected went wrong. A site administrator has been notified. Please try again shortly.",
  };
}

export class ApiError extends Error {
  constructor(
    public httpStatus: number,
    public code: string,
    message: string,
    public retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class RequestTimeoutError extends Error {
  constructor() {
    super("The processing request timed out.");
    this.name = "RequestTimeoutError";
  }
}

export class MalformedResponseError extends Error {
  constructor() {
    super("The processing service returned a malformed response.");
    this.name = "MalformedResponseError";
  }
}

export class CobaltConfigError extends Error {
  constructor() {
    super("The Cobalt API URL is not configured.");
    this.name = "CobaltConfigError";
  }
}

export class CobaltAuthRequiredError extends Error {
  constructor() {
    super("The Cobalt instance requires authentication.");
    this.name = "CobaltAuthRequiredError";
  }
}

export class CobaltRequestRejectedError extends Error {
  constructor() {
    super("The Cobalt instance rejected the request.");
    this.name = "CobaltRequestRejectedError";
  }
}

export class CobaltRateLimitedError extends Error {
  constructor(public retryAfterSeconds?: number) {
    super("The Cobalt instance is rate limiting requests.");
    this.name = "CobaltRateLimitedError";
  }
}