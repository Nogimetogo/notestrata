# Notestrata (PWA)

Turns pages you read into a chronological 3D map: years and keywords are extracted in the browser, each added page becomes a layer.

## Use on Android (Chrome)
1. Open the site and choose "ホーム画面に追加" (or Chrome menu > Add to Home screen / Install app).
2. In Chrome, on any page: menu > Share > **Notestrata**.
3. To add only part of a page: long-press to select text > Share > Notestrata.
4. Screenshots or photos of book pages: share the image to Notestrata (or + > 画像から読む). Text is read on the device with Tesseract.js (bundled in `vendor/`).

## Modes
- **歴史（時系列）**: keywords on a time axis, one layer per page.
- **キーワード**: keywords clustered by how often they appear together.
- **文脈**: sentences placed by their position in the text, raised by role (claim CL above evidence DA / warrant WA / qualifier QU / exception RE). Arrows show explicit links (for example "したがって", "なぜなら", "ただし … 場合"), dashed rings are claims with no supporting link, and yellow dots are points to check (rule IDs LOG-, SRC-, NUM-). Rule-based, no AI; links are shown only when an explicit cue is found, so gaps are left for a person to notice. Based on Togo's argument map prototype.
- **AI分析**: the same map as 文脈, but the roles, links and points to check come from GPT (OpenAI) or Claude (Anthropic). It uses your own API key and runs only when you press 「送信して分析する」, after showing the destination, the amount of text and a rough cost. The page title and text go straight from the browser to the chosen company's API. Sentences are sent with numbers and the answer refers to those numbers, so every sentence on the map is quoted from the original. Links the model is unsure about are not drawn; they are listed in the sentence's details. An interrupted run continues from where it stopped. The key is kept until the tab closes, or in localStorage if you tick the box (localStorage is shared by every site on the same origin, such as other GitHub Pages of the same account).
  - **Without an API key (ChatGPT plan)**: choose 「ChatGPT Codex」, save the job file, and run `node notestrata-codex.mjs` (in `codex/`) on a PC where the [Codex CLI](https://learn.chatgpt.com/docs/non-interactive-mode) is signed in with ChatGPT. The script refuses to run if Codex is signed in with an API key, continues where it stopped, records the tokens used by every call, and writes a result file to load back into the app.

PDFs (+ > ファイル) are read on the device with pdf.js; pages without a text layer are read with OCR. In 文脈 mode the axis shows PDF page numbers.

Wikipedia links are read in full through the public Wikipedia API (only the article title is sent).
Other sites usually block direct reading; the app then asks its own page reader (`proxy/worker.js`, served at `/read`), which gets only the page URL. If that fails too, share selected text instead.
Everything else runs on the device, except AI分析 as described above. Data stays in this browser: maps in localStorage, original texts and AI results in IndexedDB.

## Files
- `index.html` app (single file, no build)
- `manifest.webmanifest` install info + `share_target`
- `sw.js` offline cache, receives shared text/images
- `vendor/` Tesseract.js (Apache-2.0) + jpn/eng language data, kuromoji.js 0.1.2 with its IPA dictionary (Apache-2.0), pdf.js (Apache-2.0) with CMaps, standard fonts and image decoders
- `proxy/` page reader, deployed with the app
- `icons/`

Must be served over HTTPS. The live app is https://notestrata.nogimetogo.com/ (Cloudflare Workers static assets, deployed from `main`):
build command `sh build.sh`, deploy command `npx wrangler deploy` (settings in `wrangler.jsonc`). `build.sh` copies only the files the app needs.

Maps can be moved to another address or device with ☰ > マップの保存と読み込み (one JSON file with maps, original texts and AI results; API keys are left out).

## License
MIT (bundled Tesseract.js, language data and pdf.js: Apache-2.0)
