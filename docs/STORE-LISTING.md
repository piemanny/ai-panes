# Microsoft Edge Add-ons / Chrome Web Store listing copy

## Name
AI Panes

## Short description (132 chars)
Four AI chat sites side by side in one clean tab. Settings live behind a floating gear.

## Detailed description
Four AI chat sites side by side in one clean tab — no toolbars, no prompt bar, no menus.

Pick which site sits in each pane (19 built-in sites or any custom URL), resize with the
dividers, switch between 1x4 columns and 2x2 grid, and set a zoom level per pane (50–200%).
Everything lives behind a floating gear in the corner.

An optional prompt-broadcast bar (off by default) types once and sends to every pane.

Everything runs locally in the browser — no account, no server, no analytics, no data leaves
your machine except the sites you open yourself.

## Permissions justification
- `declarativeNetRequest`: strips `X-Frame-Options` / `Content-Security-Policy` response headers
  on sub-frame (iframe) requests only, so the user's chosen AI sites can render inside the
  extension's own tab. Used on the 4 asynchronous panes the user configures.
- `storage`: saves the pane choices, layout, sizes and zoom locally in the browser.
- `host_permissions: <all_urls>`: the pane sites are user-configurable (19 built-in + any custom
  URL), so the DNR header rules and the prompt-broadcast content script must be able to match
  any site the user chooses. No data is collected or transmitted.
- Scripting / content script on all frames: only used to type the broadcast prompt into the
  chat input of the pane the user chose. Runs only when the user turns on the prompt bar.

## Privacy policy
Short version: no data collected. Full text below (host at any public URL, e.g. GitHub):

AI Panes does not collect, store, transmit or sell any user data. Pane selection, layout,
sizes and zoom are stored locally via chrome.storage.local. The extension contacts
api.github.com only to read the latest release version number for its "Check for updates"
feature; that request contains no user data. Chat content typed in a pane goes directly to the
site the user opened, exactly as if the user had opened that site in a tab.
