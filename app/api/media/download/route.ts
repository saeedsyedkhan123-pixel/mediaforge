import { NextResponse } from "next/server";
import { assertSafePublicUrl } from "@/lib/ssrf";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const target = searchParams.get("url");
  const filename = searchParams.get("filename") || "media";

  if (!target) {
    return NextResponse.json(
      { status: "error", code: "missing_url", message: "Missing url parameter." },
      { status: 400 },
    );
  }

  const safety = await assertSafePublicUrl(target);
  if (!safety.safe) {
    return NextResponse.json(
      { status: "error", code: "unsafe_url", message: safety.reason },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch(target, { cache: "no-store" });
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { status: "error", code: "upstream_error", message: "Download failed." },
        { status: 502 },
      );
    }

    const safeName = filename.replace(/[^\w.\- ()]/g, "_").slice(0, 160);
    const headers = new Headers();
    for (const key of ["content-type", "content-length", "content-range", "accept-ranges"]) {
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }
    headers.set(
      "content-disposition",
      `attachment; filename="${safeName.replace(/"/g, "")}"`,
    );

    return new Response(upstream.body, { status: 200, headers });
  } catch {
    return NextResponse.json(
      { status: "error", code: "upstream_error", message: "Download failed." },
      { status: 502 },
    );
  }
}
