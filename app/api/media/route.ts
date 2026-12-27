import { NextResponse } from "next/server";
import { getCobaltInstanceInfo, requestCobalt } from "@/lib/cobalt";
import { toFriendlyError } from "@/lib/errors";
import { normalizeCobaltResponse } from "@/lib/normalize";
import { clientIpFromRequest, getRateLimiter } from "@/lib/rate-limit";
import { assertSafePublicUrl } from "@/lib/ssrf";
import type { CobaltRequestBody } from "@/types/cobalt";
import { mediaRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";

function errorResponse(error: ReturnType<typeof toFriendlyError>) {
  return NextResponse.json(
    {
      status: "error",
      code: error.code,
      message: error.message,
      ...(error.retryAfterSeconds
        ? { retryAfterSeconds: error.retryAfterSeconds }
        : {}),
    },
    {
      status: error.httpStatus,
      headers: error.retryAfterSeconds
        ? { "Retry-After": String(error.retryAfterSeconds) }
        : undefined,
    },
  );
}

export async function GET() {
  try {
    const info = await getCobaltInstanceInfo();
    return NextResponse.json({ status: "ok", info });
  } catch (raw) {
    return errorResponse(toFriendlyError(raw));
  }
}

export async function POST(request: Request) {
  try {
    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return errorResponse({
        httpStatus: 400,
        code: "invalid_json",
        message: "Invalid request body.",
      });
    }

    const parsed = mediaRequestSchema.safeParse(json);
    if (!parsed.success) {
      return errorResponse({
        httpStatus: 400,
        code: "invalid_request",
        message: parsed.error.issues[0]?.message ?? "Invalid request.",
      });
    }

    const safety = await assertSafePublicUrl(parsed.data.url);
    if (!safety.safe) {
      return errorResponse({
        httpStatus: 400,
        code: "unsafe_url",
        message: safety.reason ?? "This URL cannot be processed.",
      });
    }

    const limiter = await getRateLimiter();
    const limit = await limiter.check(clientIpFromRequest(request));
    if (!limit.allowed) {
      return errorResponse({
        httpStatus: 429,
        code: "rate_limit",
        message: "Too many requests. Please wait a moment and try again.",
        retryAfterSeconds: limit.retryAfterSeconds,
      });
    }

    const settings = parsed.data.settings;
    const body: CobaltRequestBody = {
      url: parsed.data.url,
      ...(settings ?? {}),
    } as CobaltRequestBody;

    const cobaltResponse = await requestCobalt(body);
    const result = normalizeCobaltResponse(
      cobaltResponse,
      parsed.data.url,
      settings ?? {},
    );
    return NextResponse.json({ status: "ok", result });
  } catch (raw) {
    return errorResponse(toFriendlyError(raw));
  }
}
