#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
log=/tmp/waw-production-smoke.log
rm -f "$log"
env PORT=3101 NODE_ENV=production node dist/index.js >"$log" 2>&1 &
server_pid=$!
cleanup() {
  kill "$server_pid" 2>/dev/null || true
  wait "$server_pid" 2>/dev/null || true
}
trap cleanup EXIT
for _ in $(seq 1 45); do
  if curl -fsS http://127.0.0.1:3101/robots.txt >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS http://127.0.0.1:3101/robots.txt >/dev/null
kill -0 "$server_pid"
for route in / /join /discover /api/health /manus-routes.json /whoarewe.png /mediarevolution /mediarevolution/signals/1 /robots.txt /sitemap.xml; do
  output="/tmp/waw-prod$(echo "$route" | tr '/' '_').html"
  status=$(curl -fsS -o "$output" -w '%{http_code}' "http://127.0.0.1:3101$route")
  printf '%s %s\n' "$status" "$route"
done
printf '%s\n' '--- rendered metadata ---'
rg -o '<title>[^<]*|<link rel="canonical" href="[^"]+' /tmp/waw-prod_mediarevolution_signals_1.html | head -2
grep -q 'SocialMediaPosting' /tmp/waw-prod_mediarevolution_signals_1.html
curl -fsS -H 'X-Original-Host: portal.example.org' http://127.0.0.1:3101/mediarevolution > /tmp/waw-rendered-host.html
grep -q 'rel="canonical" href="https://portal.example.org/mediarevolution"' /tmp/waw-rendered-host.html
