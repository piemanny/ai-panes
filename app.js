// AI Panes — app logic
// 4 clean iframes side by side. Everything else lives behind the floating gear.

const SERVICES = {
  claude:     { name: 'Claude',    url: 'https://claude.ai/new' },
  copilot:    { name: 'Copilot',   url: 'https://copilot.microsoft.com/' },
  gemini:     { name: 'Gemini',    url: 'https://gemini.google.com/app' },
  meta:       { name: 'Meta AI',   url: 'https://www.meta.ai/' },
  chatgpt:    { name: 'ChatGPT',   url: 'https://chatgpt.com/' },
  grok:       { name: 'Grok',      url: 'https://grok.com/' },
  perplexity: { name: 'Perplexity',url: 'https://www.perplexity.ai/' },
  deepseek:   { name: 'DeepSeek',  url: 'https://chat.deepseek.com/' },
  qwen:       { name: 'Qwen',      url: 'https://chat.qwen.ai/' },
  mistral:    { name: 'Mistral',   url: 'https://chat.mistral.ai/chat' },
  kimi:       { name: 'Kimi',      url: 'https://www.kimi.com/' },
  lmarena:    { name: 'LMArena',   url: 'https://lmarena.ai/?mode=direct' },
  aistudio:   { name: 'AI Studio', url: 'https://aistudio.google.com/app/prompts/new_chat' },
  manus:      { name: 'Manus',     url: 'https://manus.im/app' },
  minimax:    { name: 'MiniMax',   url: 'https://agent.minimax.io/' },
  yupp:       { name: 'Yupp',      url: 'https://yupp.ai/' },
  zai:        { name: 'Z.AI',      url: 'https://chat.z.ai/' },
  chatsutra:  { name: 'ChatSutra', url: 'https://chat.two.ai/' },
  google:     { name: 'Google',    url: 'https://www.google.com/webhp' },
};

const DEFAULT_PANE_IDS = ['claude', 'chatgpt', 'gemini', 'meta'];

const STATE_VERSION = 2;

function defaultState() {
  return {
    version: STATE_VERSION,
    panes: DEFAULT_PANE_IDS.map((id) => ({ id })),
    layout: 'columns',
    promptBar: false,
    sizes: [1, 1, 1, 1],
    zoom: [1, 1, 1, 1],
  };
}

/* ---------- dom refs ---------- */

const panesEl = document.getElementById('panes');
const gearBtn = document.getElementById('gearBtn');
const panel = document.getElementById('panel');
const panelClose = document.getElementById('panelClose');
const slotSelectsEl = document.getElementById('slotSelects');
const layoutBtns = Array.from(document.querySelectorAll('.seg-btn[data-layout]'));
const promptBarToggle = document.getElementById('promptBarToggle');
const reloadAllBtn = document.getElementById('reloadAll');
const resetBtn = document.getElementById('resetDefaults');
const promptBar = document.getElementById('promptBar');
const promptInput = document.getElementById('promptInput');
const attachBtn = document.getElementById('attachBtn');
const fileInput = document.getElementById('fileInput');
const sendBtn = document.getElementById('sendBtn');
const versionLabel = document.getElementById('versionLabel');
const checkUpdateBtn = document.getElementById('checkUpdateBtn');

const paneEls = [];
const dividerEls = [];

/* ---------- state ---------- */

let state = defaultState();

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const panes = Array.isArray(raw.panes) ? raw.panes.slice(0, 4) : [];
  while (panes.length < 4) panes.push(base.panes[panes.length]);
  const sizes = Array.isArray(raw.sizes) && raw.sizes.length === 4 && raw.sizes.every((n) => typeof n === 'number' && n > 0)
    ? raw.sizes : [1, 1, 1, 1];
  const zoom = Array.isArray(raw.zoom) && raw.zoom.length === 4
    ? raw.zoom.map((n) => (typeof n === 'number' && n >= 0.5 && n <= 2 ? n : 1))
    : [1, 1, 1, 1];
  const outPanes = panes.map((p) => (p && p.id === 'custom' ? { id: 'custom', url: String(p.url || '') } : { id: p && SERVICES[p.id] ? p.id : 'claude' }));

  // v1 -> v2: the default pane set changed (copilot -> chatgpt in pane 2).
  // Migrate only if the saved panes are still exactly the old untouched defaults.
  if ((raw.version || 1) < STATE_VERSION && outPanes.map((p) => p.id).join(',') === 'claude,copilot,gemini,meta') {
    outPanes[1] = { id: 'chatgpt' };
  }

  return {
    version: STATE_VERSION,
    panes: outPanes,
    layout: raw.layout === 'grid' ? 'grid' : 'columns',
    promptBar: !!raw.promptBar,
    sizes,
    zoom,
  };
}

function loadState() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['state'], (res) => resolve(normalizeState(res && res.state)));
    } else {
      try { resolve(normalizeState(JSON.parse(localStorage.getItem('ai-panes-state') || 'null'))); }
      catch { resolve(defaultState()); }
    }
  });
}

function saveState() {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({ state });
  } else {
    try { localStorage.setItem('ai-panes-state', JSON.stringify(state)); } catch { /* ignore */ }
  }
}

/* ---------- helpers ---------- */

function paneUrl(slot) {
  const p = state.panes[slot];
  if (!p) return '';
  if (p.id === 'custom') return (p.url || '').trim();
  return SERVICES[p.id] ? SERVICES[p.id].url : '';
}

function paneName(slot) {
  const p = state.panes[slot];
  if (!p) return '';
  if (p.id === 'custom') {
    try { return new URL(p.url).hostname.replace(/^www\./, ''); } catch { return 'Custom'; }
  }
  return (SERVICES[p.id] || {}).name || p.id;
}

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html) n.innerHTML = html;
  return n;
}

/* ---------- pane construction ---------- */

function buildPane(slot) {
  const pane = el('section', 'pane');
  pane.dataset.slot = String(slot);

  const wrap = el('div', 'frame-wrap');

  const iframe = document.createElement('iframe');
  // `allow` already includes fullscreen; setting the legacy allowfullscreen
  // attribute as well makes Chrome warn that `allow` takes precedence.
  iframe.setAttribute('allow', 'clipboard-read; clipboard-write; microphone; camera; autoplay; fullscreen');
  iframe.title = '';

  wrap.appendChild(iframe);
  pane.appendChild(wrap);

  return pane;
}

function buildDivider(index) {
  const d = el('div', 'divider');
  d.title = 'Drag to resize';

  d.addEventListener('pointerdown', (e) => {
    if (state.layout !== 'columns') return;
    e.preventDefault();
    const startX = e.clientX;
    const start = state.sizes.slice();
    const total = start.reduce((a, b) => a + b, 0);
    const width = panesEl.getBoundingClientRect().width || 1;

    try { d.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    d.classList.add('dragging');

    const onMove = (ev) => {
      const delta = ((ev.clientX - startX) * total) / width;
      let a = start[index] + delta;
      let b = start[index + 1] - delta;
      const min = 0.16;
      if (a < min) { b += a - min; a = min; }
      if (b < min) { a += b - min; b = min; }
      state.sizes = start.slice();
      state.sizes[index] = a;
      state.sizes[index + 1] = b;
      applySizes();
    };
    const onUp = () => {
      d.classList.remove('dragging');
      d.removeEventListener('pointermove', onMove);
      d.removeEventListener('pointerup', onUp);
      d.removeEventListener('pointercancel', onUp);
      saveState();
    };
    d.addEventListener('pointermove', onMove);
    d.addEventListener('pointerup', onUp);
    d.addEventListener('pointercancel', onUp);
  });

  return d;
}

function ensurePanes() {
  if (paneEls.length) return;

  for (let i = 0; i < 4; i++) {
    const pane = buildPane(i);
    paneEls.push(pane);
    panesEl.appendChild(pane);
    if (i < 3) {
      const d = buildDivider(i);
      dividerEls.push(d);
      panesEl.appendChild(d);
    }
  }
}

function applyPanes() {
  for (let i = 0; i < 4; i++) {
    const pane = paneEls[i];
    const url = paneUrl(i);
    const key = url || `empty:${state.panes[i].id}`;
    const iframe = pane.querySelector('iframe');

    iframe.title = paneName(i) || 'AI pane';

    if (pane.dataset.key !== key) {
      pane.dataset.key = key;
      if (url) iframe.src = url;
      else iframe.src = 'about:blank';
    }
    applyZoom(i);
  }
  applySizes();
  applyLayout();
}

function applyZoom(i) {
  const pane = paneEls[i];
  if (!pane) return;
  const iframe = pane.querySelector('iframe');
  const z = state.zoom[i] || 1;
  // Scale the embedded page from the top-left corner (behaves like browser zoom:
  // text reflows and grows). The layout box is divided by z first so that the
  // scaled iframe still fills exactly 100% of its pane.
  iframe.style.transform = z === 1 ? '' : `scale(${z})`;
  iframe.style.width = `${100 / z}%`;
  iframe.style.height = `${100 / z}%`;
}

function applySizes() {
  for (let i = 0; i < 4; i++) {
    if (paneEls[i]) paneEls[i].style.flexGrow = String(state.sizes[i] || 1);
  }
}

function applyLayout() {
  panesEl.classList.toggle('columns', state.layout !== 'grid');
  panesEl.classList.toggle('grid', state.layout === 'grid');
  layoutBtns.forEach((b) => b.classList.toggle('active', b.dataset.layout === state.layout));
}

/* ---------- settings drawer ---------- */

function buildSlotSelects() {
  slotSelectsEl.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const block = el('div', 'slot-block');
    block.dataset.slot = String(i);

    const row = el('div', 'slot-row');
    const label = el('span', 'slot-label');
    label.textContent = `Pane ${i + 1}`;

    const select = document.createElement('select');
    for (const [id, svc] of Object.entries(SERVICES)) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = svc.name;
      select.appendChild(opt);
    }
    const customOpt = document.createElement('option');
    customOpt.value = 'custom';
    customOpt.textContent = 'Custom URL…';
    select.appendChild(customOpt);

    const urlInput = document.createElement('input');
    urlInput.type = 'url';
    urlInput.placeholder = 'https://example.com/chat';

    row.append(label, select, urlInput);

    // zoom row: slider 50%..200%, value shown as %, double-click the % to reset to 100%
    const zoomRow = el('div', 'zoom-row');
    const zoomLabel = el('span', 'zoom-tag');
    zoomLabel.textContent = 'Zoom';
    const zoomRange = document.createElement('input');
    zoomRange.type = 'range';
    zoomRange.className = 'zoom-range';
    zoomRange.min = '50';
    zoomRange.max = '200';
    zoomRange.step = '5';
    zoomRange.title = 'Zoom for this pane';
    const zoomVal = el('span', 'zoom-val');
    zoomVal.title = 'Double-click to reset to 100%';
    zoomRow.append(zoomLabel, zoomRange, zoomVal);

    block.append(row, zoomRow);
    slotSelectsEl.appendChild(block);

    syncSlotRow(i);

    const setZoom = (percent, persist) => {
      const z = Math.min(2, Math.max(0.5, percent / 100));
      state.zoom[i] = z;
      zoomRange.value = String(Math.round(z * 100));
      zoomVal.textContent = `${Math.round(z * 100)}%`;
      applyZoom(i);
      if (persist) saveState();
    };

    zoomRange.addEventListener('input', () => setZoom(Number(zoomRange.value), false));
    zoomRange.addEventListener('change', () => saveState());
    zoomVal.addEventListener('dblclick', () => setZoom(100, true));

    select.addEventListener('change', () => {
      const v = select.value;
      if (v === 'custom') {
        state.panes[i] = { id: 'custom', url: urlInput.value.trim() || 'https://' };
      } else {
        state.panes[i] = { id: v };
      }
      syncSlotRow(i);
      saveState();
      applyPanes();
    });

    urlInput.addEventListener('change', () => {
      if (state.panes[i].id !== 'custom') return;
      const url = urlInput.value.trim();
      state.panes[i] = { id: 'custom', url };
      saveState();
      applyPanes();
    });
  }
}

function syncSlotRow(i) {
  const block = slotSelectsEl.querySelector(`.slot-block[data-slot="${i}"]`);
  if (!block) return;
  const row = block.querySelector('.slot-row');
  const select = row.querySelector('select');
  const urlInput = row.querySelector('input[type="url"]');
  const p = state.panes[i];
  if (p.id === 'custom') {
    select.value = 'custom';
    row.classList.add('custom');
    if (urlInput.value !== (p.url || '')) urlInput.value = p.url || '';
  } else {
    select.value = p.id;
    row.classList.remove('custom');
    urlInput.value = '';
  }

  const zoomRange = block.querySelector('.zoom-range');
  const zoomVal = block.querySelector('.zoom-val');
  const pct = Math.round((state.zoom[i] || 1) * 100);
  if (zoomRange) zoomRange.value = String(pct);
  if (zoomVal) zoomVal.textContent = `${pct}%`;
}

function syncPanel() {
  for (let i = 0; i < 4; i++) syncSlotRow(i);
  promptBarToggle.checked = !!state.promptBar;
  layoutBtns.forEach((b) => b.classList.toggle('active', b.dataset.layout === state.layout));
  applyPromptBar();
}

function togglePanel(force) {
  const show = typeof force === 'boolean' ? force : panel.hidden;
  panel.hidden = !show;
  gearBtn.classList.toggle('open', show);
}

/* ---------- prompt broadcast ---------- */

function applyPromptBar() {
  promptBar.hidden = !state.promptBar;
}

function broadcast(message) {
  for (const pane of paneEls) {
    const iframe = pane.querySelector('iframe');
    if (!iframe || !iframe.contentWindow) continue;
    if (!iframe.getAttribute('src') || iframe.getAttribute('src') === 'about:blank') continue;
    try { iframe.contentWindow.postMessage(message, '*'); } catch { /* ignore */ }
  }
}

function autoGrow() {
  promptInput.style.height = 'auto';
  promptInput.style.height = Math.min(promptInput.scrollHeight, 140) + 'px';
}

function sendPrompt() {
  const prompt = promptInput.value.trim();
  if (!prompt) return;
  broadcast({ source: 'ai-panes', type: 'broadcastPrompt', prompt });
  promptInput.value = '';
  autoGrow();
}

function attachFiles(fileList) {
  for (const file of Array.from(fileList || [])) {
    const reader = new FileReader();
    reader.onload = () => {
      broadcast({
        source: 'ai-panes',
        type: 'broadcastFile',
        fileData: reader.result,
        fileType: file.type || 'application/octet-stream',
        fileName: file.name || 'file',
      });
    };
    reader.readAsDataURL(file);
  }
}

/* ---------- events ---------- */

function wireEvents() {
  gearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePanel();
  });
  panelClose.addEventListener('click', () => togglePanel(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) togglePanel(false);
  });

  document.addEventListener('click', (e) => {
    if (panel.hidden) return;
    if (panel.contains(e.target) || gearBtn.contains(e.target)) return;
    togglePanel(false);
  });

  layoutBtns.forEach((b) => {
    b.addEventListener('click', () => {
      state.layout = b.dataset.layout === 'grid' ? 'grid' : 'columns';
      saveState();
      applyLayout();
    });
  });

  promptBarToggle.addEventListener('change', () => {
    state.promptBar = promptBarToggle.checked;
    saveState();
    applyPromptBar();
  });

  reloadAllBtn.addEventListener('click', () => {
    for (const pane of paneEls) {
      const iframe = pane.querySelector('iframe');
      if (!iframe) continue;
      const src = iframe.getAttribute('src');
      if (src && src !== 'about:blank') iframe.src = src;
    }
  });

  checkUpdateBtn.addEventListener('click', () => checkForUpdates(true));

  resetBtn.addEventListener('click', () => {
    state = defaultState();
    saveState();
    syncPanel();
    applyPanes();
  });

  promptInput.addEventListener('input', autoGrow);
  promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt();
    }
  });
  sendBtn.addEventListener('click', sendPrompt);
  attachBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    attachFiles(fileInput.files);
    fileInput.value = '';
  });
}

/* ---------- update check (GitHub releases) ---------- */

const REPO = 'piemanny/ai-panes';
const UPDATE_CACHE_KEY = 'updateCheck';
const UPDATE_INTERVAL_MS = 6 * 60 * 60 * 1000; // check GitHub at most every 6 h

function cmpVersion(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

function currentVersion() {
  try { return chrome.runtime.getManifest().version; } catch { return '0.0.0'; }
}

async function fetchLatestRelease() {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
  const rel = await res.json();
  const zip = (rel.assets || []).find((a) => /\.zip$/i.test(a.name));
  return {
    version: String(rel.tag_name || '').replace(/^v/i, ''),
    page: rel.html_url,
    zip: zip ? zip.browser_download_url : null,
  };
}

function renderUpdateStatus(latest, { manual } = {}) {
  const elStatus = document.getElementById('updateStatus');
  if (!elStatus) return;
  const cur = currentVersion();

  if (latest && cmpVersion(latest.version, cur) > 0) {
    elStatus.hidden = false;
    elStatus.textContent = '';
    elStatus.append(`Update available: v${latest.version} (you have v${cur}) — `);
    const dl = document.createElement('a');
    dl.href = latest.zip || latest.page;
    dl.target = '_blank';
    dl.rel = 'noopener';
    dl.textContent = 'Download zip';
    const notes = document.createElement('a');
    notes.href = latest.page;
    notes.target = '_blank';
    notes.rel = 'noopener';
    notes.textContent = 'release notes';
    elStatus.append(dl, ' · ', notes);
    gearBtn.classList.add('has-update');
    return;
  }

  gearBtn.classList.remove('has-update');
  if (manual) {
    elStatus.hidden = false;
    elStatus.textContent = latest
      ? `You're on the latest version (v${cur}).`
      : 'Could not check GitHub for updates (offline?).';
  } else {
    elStatus.hidden = true;
  }
}

async function checkForUpdates(force = false) {
  let cache = null;
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      cache = await new Promise((resolve) => chrome.storage.local.get([UPDATE_CACHE_KEY], (r) => resolve(r && r[UPDATE_CACHE_KEY])));
    }
  } catch { /* ignore */ }

  if (!force && cache && cache.checkedAt && Date.now() - cache.checkedAt < UPDATE_INTERVAL_MS) {
    renderUpdateStatus(cache.latest, { manual: false });
    return;
  }

  try {
    const latest = await fetchLatestRelease();
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [UPDATE_CACHE_KEY]: { checkedAt: Date.now(), latest } });
    }
    renderUpdateStatus(latest, { manual: force });
  } catch {
    renderUpdateStatus(cache ? cache.latest : null, { manual: force });
  }
}

/* ---------- boot ---------- */

async function boot() {
  state = await loadState();

  ensurePanes();
  applyPanes();
  buildSlotSelects();
  syncPanel();
  wireEvents();

  try {
    if (versionLabel && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
      versionLabel.textContent = 'v' + chrome.runtime.getManifest().version;
    }
  } catch { /* ignore */ }

  checkForUpdates(false);
}

boot();
