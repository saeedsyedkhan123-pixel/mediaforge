"""Minimal local Cobalt-compatible media processing backend.

Uses yt-dlp (+ FFmpeg, + bgutil PoToken provider when available) to resolve and
prepare public media links, serving the resulting file through a same-machine
redirect URL. Implements the subset of the Cobalt 11 API contract used by
MediaForge's lib/cobalt.ts and lib/normalize.ts.
"""

from __future__ import annotations

import argparse
import glob
import json
import mimetypes
import os
import re
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

import yt_dlp

CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cobalt-cache")
os.makedirs(CACHE_DIR, exist_ok=True)

SERVICES = [
    "youtube", "instagram", "tiktok", "facebook", "twitter", "oldtwitter",
    "reddit", "vimeo", "soundcloud", "pinterest", "vk", "tumblr", "rutube",
    "bilibili", "streamable", "twitch", "dailymotion", "kick", "9gag",
    "mastodon", "loom", "ok", "vine",
]

QUALITY_MAP = {
    "max": 0, "4320": 4320, "2160": 2160, "1440": 1440, "1080": 1080,
    "720": 720, "480": 480, "360": 360, "240": 240, "144": 144,
}

JOBS: dict[str, dict] = {}
LOCK = threading.Lock()


def sanitize_filename(name: str, ext: str) -> str:
    clean = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", name).strip().strip(".")
    clean = re.sub(r"\s+", " ", clean)
    if not clean:
        clean = "media"
    return f"{clean[:140]}.{ext.lstrip('.')}"


def error_json(handler: BaseHTTPRequestHandler, status: int, code: str) -> None:
    # Cobalt returns structured error payloads with HTTP 200 for known error
    # codes; lib/cobalt.ts only parses structured errors on 200 responses and
    # maps 4xx without JSON to a generic rejection.
    if code.startswith("error.api."):
        status = 200
        code = code.removeprefix("error.api.")
    payload = json.dumps({"status": "error", "error": {"code": code}}).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(payload)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.end_headers()
    handler.wfile.write(payload)


def ok_json(handler: BaseHTTPRequestHandler, payload: dict) -> None:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(200)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.end_headers()
    handler.wfile.write(body)


def cobalt_error_code(exc: Exception) -> tuple[int, str]:
    text = str(exc).lower()
    if "private" in text or "sign in" in text or "login" in text:
        return 422, "error.api.video.private"
    if "not found" in text or "unavailable" in text or "removed" in text or "404" in text:
        return 404, "error.api.not.found"
    if (
        "unsupported url" in text
        or "no video formats found" in text
        or "requested format is not available" in text
    ):
        return 422, "error.api.unsupported.url"
    if "timed out" in text or "timeout" in text:
        return 504, "error.api.network.error"
    return 422, "error.api.network.error"


# YouTube rotates client-specific stream restrictions (SABR / PO tokens).
# Try multiple player clients in order so a single blocked client never fails
# the whole request.
PLAYER_CLIENTS = [
    ["tv_embedded"],
    ["android_vr"],
    ["android", "web"],
    ["web_safari"],
    ["web"],
]

CODEC_FILTERS = {
    "h264": "[vcodec^=avc1]",
    "vp9": "[vcodec^=vp9]",
    "av1": "[vcodec^=av01]",
}


def base_opts(client: list[str]) -> dict:
    return {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 20,
        "retries": 1,
        "extractor_args": {"youtube": {"player_client": client}},
    }


def try_clients(action: str, url: str, make_opts, *, fatal_first: bool = False):
    """Run `action` (extract_info or download) across player client candidates."""
    last_exc: Exception | None = None
    for index, client in enumerate(PLAYER_CLIENTS):
        opts = {**base_opts(client), **make_opts(client)}
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                if action == "extract":
                    return ydl.extract_info(url, download=False)
                ydl.download([url])
                return None
        except Exception as exc:
            last_exc = exc
            if fatal_first and index == 0:
                raise
            # If the video itself does not exist, no client will help.
            text = str(exc).lower()
            if "video is unavailable" in text or "not found" in text and "format" not in text:
                raise
    if last_exc:
        raise last_exc
    raise RuntimeError("No usable streaming client")


def extract_info(url: str) -> dict:
    return try_clients("extract", url, lambda client: {"skip_download": True}, fatal_first=True)


def download_media(url: str, settings: dict, job_id: str) -> str:
    mode = settings.get("downloadMode", "auto")
    height = QUALITY_MAP.get(str(settings.get("videoQuality", "1080")), 1080)
    container = settings.get("youtubeVideoContainer", "mp4")
    if container not in ("mp4", "webm", "mkv"):
        container = "mp4"
    audio_format = settings.get("audioFormat", "mp3")
    audio_bitrate = str(settings.get("audioBitrate", "128"))
    codec = CODEC_FILTERS.get(str(settings.get("youtubeVideoCodec", "")), "")

    height_filter = f"[height<={height}]" if height else ""
    if mode == "audio":
        fmt = "bestaudio/best"
    elif mode == "mute":
        fmt = f"bestvideo{codec}{height_filter}/bestvideo{height_filter}/bestvideo/best"
    else:
        fmt = (
            f"bestvideo{codec}{height_filter}+bestaudio/"
            f"bestvideo{height_filter}+bestaudio/"
            f"best{codec}{height_filter}/best[height<={height}]/"
            f"bestvideo+bestaudio/best"
        )

    def make_opts(client: list[str]) -> dict:
        opts = {
            "format": fmt,
            "outtmpl": os.path.join(CACHE_DIR, f"{job_id}.%(ext)s"),
            "paths": {"home": CACHE_DIR, "temp": CACHE_DIR},
            "overwrites": True,
            "nocheckcertificate": False,
        }
        if mode == "audio":
            if audio_format in ("mp3", "ogg", "wav", "opus"):
                opts["postprocessors"] = [{
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": audio_format,
                    "preferredquality": audio_bitrate,
                }]
        else:
            opts["merge_output_format"] = container
        return opts

    try_clients("download", url, make_opts)

    candidates = [
        p for p in glob.glob(os.path.join(CACHE_DIR, f"{job_id}.*"))
        if not p.endswith((".part", ".ytdl", ".temp", ".name"))
    ]
    if not candidates:
        raise RuntimeError("No output file produced")
    return max(candidates, key=os.path.getmtime)


def serve_file(handler: BaseHTTPRequestHandler, job_id: str) -> None:
    if not re.fullmatch(r"[a-f0-9]{16,64}", job_id):
        error_json(handler, 400, "error.api.invalid.id")
        return
    with LOCK:
        job = JOBS.get(job_id)
    if not job:
        error_json(handler, 404, "error.api.not.found")
        return
    path = job["path"]
    if not os.path.isfile(path):
        error_json(handler, 404, "error.api.not.found")
        return

    size = os.path.getsize(path)
    ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
    filename = job["filename"].replace('"', "")
    start, end = 0, size - 1
    range_header = handler.headers.get("Range")
    if range_header:
        match = re.match(r"bytes=(\d*)-(\d*)", range_header)
        if match:
            start = int(match.group(1)) if match.group(1) else 0
            end = int(match.group(2)) if match.group(2) else size - 1
            end = min(end, size - 1)
            if start > end or start >= size:
                handler.send_response(416)
                handler.send_header("Content-Range", f"bytes */{size}")
                handler.end_headers()
                return

    handler.send_response(206 if range_header else 200)
    handler.send_header("Content-Type", ctype)
    handler.send_header("Accept-Ranges", "bytes")
    handler.send_header("Content-Length", str(end - start + 1))
    if range_header:
        handler.send_header("Content-Range", f"bytes {start}-{end}/{size}")
    handler.send_header("Content-Disposition", f'attachment; filename="{filename}"')
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Cache-Control", "private, max-age=3600")
    handler.end_headers()

    if not handler.command == "HEAD":
        with open(path, "rb") as fh:
            fh.seek(start)
            remaining = end - start + 1
            while remaining > 0:
                chunk = fh.read(min(64 * 1024, remaining))
                if not chunk:
                    break
                handler.wfile.write(chunk)
                remaining -= len(chunk)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "MediaForgeLocalCobalt/1.0"

    def log_message(self, format: str, *args) -> None:
        if args and len(args) > 1:
            sys.stderr.write("[cobalt-local] %s %s\n" % (args[0], args[1]))

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization")
        self.end_headers()

    def handle_get_or_head(self) -> None:
        path = urlparse(self.path).path
        if path in ("/", ""):
            ok_json(self, {
                "cobalt": {
                    "version": "11.0.0-local",
                    "url": "local",
                    "startTime": str(int(time.time() * 1000)),
                    "services": SERVICES,
                }
            })
            return
        if path.startswith("/file/"):
            serve_file(self, unquote(path[len("/file/"):]))
            return
        error_json(self, 404, "error.api.not.found")

    def do_GET(self) -> None:
        self.handle_get_or_head()

    def do_HEAD(self) -> None:
        self.handle_get_or_head()

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path not in ("/", ""):
            error_json(self, 404, "error.api.not.found")
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(length) or b"{}")
            url = str(body.get("url", "")).strip()
            parsed = urlparse(url)
            if parsed.scheme not in ("http", "https") or not parsed.netloc:
                error_json(self, 400, "error.api.validation.url")
                return
            if parsed.hostname in ("localhost", "127.0.0.1", "::1"):
                error_json(self, 400, "error.api.validation.url")
                return

            job_id = secrets.token_hex(12)
            try:
                info = extract_info(url)
            except Exception as exc:
                status, code = cobalt_error_code(exc)
                error_json(self, status, code)
                return

            if info.get("_type") == "playlist" and info.get("entries"):
                entries = [e for e in info["entries"] if e]
                picker = [{
                    "type": "video",
                    "url": e.get("webpage_url") or e.get("url"),
                    "thumb": e.get("thumbnail"),
                } for e in entries[:30] if e.get("webpage_url") or e.get("url")]
                if picker:
                    ok_json(self, {"status": "picker", "picker": picker})
                    return

            try:
                out_path = download_media(url, body, job_id)
            except Exception as exc:
                status, code = cobalt_error_code(exc)
                error_json(self, status, code)
                return

            title = info.get("title") or "media"
            ext = os.path.splitext(out_path)[1].lstrip(".") or "mp4"
            filename = sanitize_filename(title, ext)
            with LOCK:
                JOBS[job_id] = {"path": out_path, "filename": filename, "created_at": time.time()}

            public_base = os.environ.get("PUBLIC_BASE_URL", "").strip().rstrip("/")
            if public_base:
                # On a VPS/domain, expose files through the Next.js /cobalt
                # rewrite so the browser never needs to reach port 9000 directly.
                download_url = f"{public_base}/cobalt/file/{job_id}"
            else:
                host = self.headers.get("Host") or f"127.0.0.1:{self.server.server_port}"
                download_url = f"http://{host}/file/{job_id}"
            ok_json(self, {
                "status": "redirect",
                "url": download_url,
                "filename": filename,
            })
        except Exception:
            error_json(self, 500, "error.api.network.error")


def cleanup_cache(max_age_seconds: int = 7200) -> None:
    """Remove cached downloads and stale job entries older than 2 hours."""
    now = time.time()
    with LOCK:
        expired = [j for j, meta in JOBS.items() if now - meta.get("created_at", now) > max_age_seconds]
        for job_id in expired:
            path = JOBS.pop(job_id)["path"]
            try:
                if os.path.isfile(path):
                    os.remove(path)
            except OSError:
                pass
    for path in glob.glob(os.path.join(CACHE_DIR, "*")):
        try:
            if os.path.isfile(path) and now - os.path.getmtime(path) > max_age_seconds:
                os.remove(path)
        except OSError:
            pass


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=9000)
    args = parser.parse_args()
    cleanup_cache()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    server.daemon_threads = True
    print(f"local cobalt backend ready on http://{args.host}:{args.port}", flush=True)
    def cleanup_loop() -> None:
        while True:
            time.sleep(600)
            cleanup_cache()

    threading.Thread(target=cleanup_loop, daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == "__main__":
    main()
