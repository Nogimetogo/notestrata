# Notestrata (PWA)

Turns pages you read into a chronological 3D map: years and keywords are extracted in the browser, each added page becomes a layer.

## Use on Android (Chrome)
1. Open the site and choose "ホーム画面に追加" (or Chrome menu > Add to Home screen / Install app).
2. In Chrome, on any page: menu > Share > **Notestrata**.
3. To add only part of a page: long-press to select text > Share > Notestrata.
4. Screenshots or photos of book pages: share the image to Notestrata (or + > 画像から読む). Text is read on the device with Tesseract.js (bundled in `vendor/`).

Wikipedia links are read in full through the public Wikipedia API (only the article title is sent).
Other sites usually block direct reading; set up the optional page reader in `proxy/` (Cloudflare Worker), or share selected text instead.
Everything else runs on the device. Data stays in this browser's localStorage.

## Files
- `index.html` app (single file, no build)
- `manifest.webmanifest` install info + `share_target`
- `sw.js` offline cache, receives shared text/images
- `vendor/` Tesseract.js (Apache-2.0) + jpn/eng language data
- `proxy/` optional page reader (Cloudflare Worker)
- `icons/`

Must be served over HTTPS from its own folder (e.g. GitHub Pages).

## License
MIT (bundled Tesseract.js and language data: Apache-2.0)
