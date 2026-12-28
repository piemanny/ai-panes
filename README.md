# AI Panes

Four AI chat sites side by side in **one clean tab** — no toolbars, no prompt bars, no menus.

The only chrome in the main view is a floating gear in the corner. Click it to choose which
site sits in each pane, switch layout, or turn on an optional prompt-broadcast bar.

![screenshot](docs/screenshot.png)

## What you get

- **4 panes, defaults:** Claude · ChatGPT · Gemini · Meta AI
- **Zero chrome per pane:** pure edge-to-edge iframes, no headers or bars
- **Drag the dividers** between columns to resize them (sizes are remembered)
- **Floating gear (bottom-right)** opens the settings drawer:
  - per-pane site picker — 19 built-in sites or any **custom URL**
  - **per-pane zoom** — 50 %–200 % slider (double-click the % to reset to 100 %)
  - layout: **1 × 4** columns or **2 × 2** grid
  - **Prompt broadcast bar** (off by default) — type once, send to every pane; attach files too
  - *Reload all panes* / *Reset to defaults*
- **Update check** — asks GitHub Releases once every 6 h (and on demand via *Check for updates*);
  if a newer version exists the gear gets a dot and the panel shows a download link
- **No account, no server, no analytics** — everything runs locally in the extension.

## Install (unpacked, Chrome 137+)

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and choose this folder (the one containing `manifest.json`)
4. Click the **AI Panes** toolbar icon → `main.html` opens in a new tab

> Note: in Chrome stable 137+ the `--load-extension` command-line flag is ignored in branded
> Chrome builds. Use **Load unpacked** above, or use Chrome for Testing / Chromium if you want
> to load from the command line:
> `chrome --load-extension=/path/to/ai-panes`

## Updating without losing your extension

Unpacked extensions normally get an ID derived from their folder path, so extracting a new
version into a *new* folder makes Chrome treat it as a **different extension** (new item, empty
settings, old copy still listed).

This extension pins its ID with a `key` in `manifest.json`, so its ID is always
`mbajlplhbaphbemhhlimeledmklgcboo` no matter which folder you load it from. To update:

1. Download the new release zip and unzip it.
2. Either **replace the files inside your existing `ai-panes` folder** with the new ones,
   or replace the folder itself with the new one.
3. In `chrome://extensions`, click the ↻ **reload** icon on the AI Panes card.
4. Open the AI Panes tab again.

Your panes, layout, zoom and sizes are kept (settings live in Chrome's per-extension storage,
keyed by that pinned ID). The gear-panel **Check for updates** link tells you when there is a
new release.

> One-time note: builds before 0.4.0 had no pinned key, so upgrading from them will show
> AI Panes as a new extension once. Remove the old entry after loading 0.4.0; from then on
> the ID is stable forever.

## Prebuilt CRX package

Every release also ships a signed `.crx` (same pinned key → same ID). On **Linux / ChromeOS**
you can drag the `.crx` onto `chrome://extensions` (Developer mode on) and Chrome installs a
copy into its own profile — no folder to keep. On **Windows / macOS** Chrome only installs CRX
files from the Chrome Web Store (or via enterprise policy); there, use **Load unpacked** and
keep the extracted folder somewhere permanent (e.g. `~/ai-panes`).

On **Microsoft Edge (Windows/macOS)** CRX works, but with two gotchas:

- Edge / Chrome **delete a .crx download** and show `CRX_REQUIRED_PROOF_MISSING` when the
  browser itself downloaded the file (browsers only keep Web-Store-signed packages). Download
  `ai-panes-crx-<version>.zip` from the release instead, extract `ai-panes.crx`, then drag it
  onto `edge://extensions` with **Developer mode ON**.
- With Developer mode ON, Edge shows a "not from Edge Add-ons" warning — accept it. If Edge
  still refuses, add the extension ID to `ExtensionInstallAllowlist` under
  `HKLM\SOFTWARE\Policies\Microsoft\Edge` (or `HKCU`), restart Edge, then drag it in.

The CRX does not carry an `update_url`, so Chrome won't silently auto-upgrade it — use
*Check for updates* in the gear panel and re-install the new `.crx` (drag it in).

## How it works

Most AI sites send `X-Frame-Options` / `Content-Security-Policy` headers that forbid being
embedded in an iframe. This extension uses Manifest V3's `declarativeNetRequest` to strip
those headers on sub-frame responses (`rules.json`), so the official sites render normally
inside four iframes of a single extension page — signed in with your normal browser session.

Because the page is the extension's own origin, your existing cookies for those sites are
used. Nothing is proxied and no passwords are ever touched.

The optional prompt bar posts a `window.postMessage` to each iframe; a small content script
(`content/bridge.js`) finds the chat input, types the text, and submits it.

## Files

```
manifest.json          MV3 manifest
rules.json             declarativeNetRequest header rules (the iframe-embedding trick)
background.js          opens the panes tab on icon click
main.html / styles.css / app.js   the 4-pane UI + settings drawer
content/bridge.js      types/sends broadcast prompts into chat sites
icons/                 extension icons
```

## License

MIT
