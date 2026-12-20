# Notestrata page reader (Cloudflare Worker)

Lets the app read pages that block direct reading. The app sends only the page URL to this worker;
the text is still extracted on the phone.

## Setup (about 5 minutes, free plan)
1. Open https://dash.cloudflare.com/ > Workers & Pages > Create > Create Worker.
2. Name it `notestrata-reader` and press Deploy.
3. Press "Edit code", replace everything with `worker.js`, press Deploy.
4. Copy the worker address (like `https://notestrata-reader.<your-name>.workers.dev`) and put it in `PROXY` in `index.html`.

Only the origins in `ALLOWED_ORIGINS` can use it.
