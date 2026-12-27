#!/usr/bin/env bash
# One-command VPS start for MediaForge + local Cobalt-compatible backend.
# Requirements: Node >= 22, Python >= 3.10.
set -euo pipefail
cd "$(dirname "$0")"

PORT=${PORT:-3100}
export COBALT_API_URL=${COBALT_API_URL:-http://127.0.0.1:9000}
export COBALT_INTERNAL_URL=${COBALT_INTERNAL_URL:-http://127.0.0.1:9000}
export PUBLIC_BASE_URL=${PUBLIC_BASE_URL:-http://localhost:$PORT}
export NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL:-$PUBLIC_BASE_URL}

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

echo "[1/5] Installing Node dependencies..."
if [ ! -d node_modules/next ]; then npm ci; fi

echo "[2/5] Installing Python dependencies (yt-dlp + PoToken plugin)..."
python3 -m pip install --quiet --upgrade yt-dlp bgutil-ytdlp-pot-provider

echo "[3/5] Starting PoToken provider for YouTube..."
if [ -f pot-provider/server/build/main.js ]; then
  if [ ! -d pot-provider/server/node_modules ]; then
    (cd pot-provider/server && npm ci)
  fi
  nohup node pot-provider/server/build/main.js --host 127.0.0.1 --port 4416 > pot-provider.log 2>&1 &
fi

echo "[4/5] Starting Cobalt-compatible backend on 127.0.0.1:9000..."
nohup python3 cobalt_local_server.py --host 127.0.0.1 --port 9000 > cobalt.log 2>&1 &

echo "[5/5] Building and starting MediaForge on port $PORT..."
npm run build
exec npx next start -p "$PORT" -H 0.0.0.0
