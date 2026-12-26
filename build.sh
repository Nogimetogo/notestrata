#!/bin/sh
# Copies the files the live app needs into dist/ (Cloudflare: build command "sh build.sh"; wrangler.jsonc points there).
set -e
rm -rf dist
mkdir -p dist/codex
cp -R index.html manifest.webmanifest sw.js LICENSE icons vendor dist/
cp codex/notestrata-codex.mjs dist/codex/
# Without a 404 page, Cloudflare could answer every missing file with the app itself.
printf '<!DOCTYPE html><meta charset="utf-8"><title>Notestrata</title><p>ページが見つかりません。<a href="/">Notestrataを開く</a></p>\n' > dist/404.html
# The old address reads this file to see whether the new one is live.
printf '/manifest.webmanifest\n  Access-Control-Allow-Origin: *\n' > dist/_headers
