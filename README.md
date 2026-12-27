# MediaForge

Private, free, open-source media downloader built with Next.js, backed by a
self-hosted Cobalt-compatible processing backend.

## Features

- Paste a public media link and choose Video / Audio / Muted mode
- Advanced settings: quality, audio format & bitrate, codec, container, filename style, subtitles
- Browser-local download history with clear/disable toggle
- Pages: How It Works, Supported Sites, FAQ, Terms, Privacy, Copyright
- Language switcher in header, dark lime theme, mobile menu

## Project layout

| Path | Purpose |
| --- | --- |
| `app/`, `components/`, `lib/`, `types/`, `public/` | Next.js frontend + API routes |
| `cobalt_local_server.py` | Lightweight Cobalt-compatible backend (yt-dlp + FFmpeg) |
| `pot-provider/server/` | bgutil Proof-of-Origin Token provider for YouTube |
| `start.sh` | One-command Linux VPS start |
| `start-local.bat` | One-command Windows local start |

## Local run (Windows)

```bat
start-local.bat
```

Then open **http://localhost:3100**.

Requires Python 3.10+ with `yt-dlp` + `bgutil-ytdlp-pot-provider`, FFmpeg on
`PATH`, and Node 22+.

## VPS deployment + your own domain

1. Rent a small VPS (1 vCPU / 1 GB RAM is enough) with Ubuntu, Node 22+, Python 3, FFmpeg.
2. Point your domain's **A record** to the VPS IP.
3. Clone this repo on the VPS and copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

4. Edit `.env` and set your real domain:

   ```env
   NEXT_PUBLIC_SITE_URL=https://your-domain.com
   PUBLIC_BASE_URL=https://your-domain.com
   COBALT_API_URL=http://127.0.0.1:9000
   COBALT_INTERNAL_URL=http://127.0.0.1:9000
   ```

5. Start everything:

   ```bash
   chmod +x start.sh
   ./start.sh
   ```

6. Put a free Caddy or Nginx reverse proxy in front on port 80/443 forwarding
   to `127.0.0.1:3100` (Caddy handles HTTPS automatically):

   ```caddyfile
   your-domain.com {
       reverse_proxy 127.0.0.1:3100
   }
   ```

The backend binds only to `127.0.0.1:9000`; all browser downloads go through
the Next.js `/cobalt/*` rewrite on your domain, so no port 9000 needs to be open.

## Using an external Cobalt instance instead

Set `COBALT_API_URL` (and `COBALT_API_KEY` if required) to your hosted Cobalt
API and skip the Python backend / POT server. You can also use the official
[imputnet/cobalt](https://github.com/imputnet/cobalt) Deno/Docker server.

## Maintenance

Platforms change their streaming formats regularly. If downloads start failing:

```bash
python3 -m pip install --upgrade yt-dlp bgutil-ytdlp-pot-provider
```

Cached downloads in `.cobalt-cache/` are automatically removed after 2 hours.

## Legal

Only download media you own, created, or have explicit permission to save.
Respect copyright law and each platform's terms of service.
