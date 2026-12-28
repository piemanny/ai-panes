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

const DEFAULT_PANE_IDS = ['claude', 'copilot', 'gemini', 'meta'];

function defaultState() {
  return {
    panes: DEFAULT_PANE_IDS.map((id) => ({ id })),
    layout: 'columns',
    promptBar: false,
    sizes: [1, 1, 1, 1],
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
  return {
    panes: panes.map((p) => (p && p.id === 'custom' ? { id: 'custom', url: String(p.url || '') } : { id: p && SERVICES[p.id] ? p.id : 'claude' })),
    layout: raw.layout === 'grid' ? 'grid' : 'columns',
    promptBar: !!raw.promptBar,
    sizes,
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

const ICON_RELOAD = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
const ICON_POPOUT = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14 21 3"/></svg>';

/* ---------- pane construction ---------- */

function buildPane(slot) {
  const pane = el('section', 'pane');
  pane.dataset.slot = String(slot);

  const head = el('div', 'pane-head');
  const name = el('span', 'pane-name');
  head.appendChild(name);

  const actions = el('span', 'pane-actions');
  const reloadBtn = el('button', 'chip-btn', ICON_RELOAD);
  reloadBtn.type = 'button';
  reloadBtn.dataset.act = 'reload';
  reloadBtn.title = 'Reload pane';
  const popoutBtn = el('button', 'chip-btn', ICON_POPOUT);
  popoutBtn.type = 'button';
  popoutBtn.dataset.act = 'popout';
  popoutBtn.title = 'Open in new tab';
  actions.append(reloadBtn, popoutBtn);
  head.appendChild(actions);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('allow', 'clipboard-read; clipboard-write; microphone; camera; autoplay; fullscreen');
  iframe.setAttribute('allowfullscreen', '');
  iframe.title = '';

  pane.append(head, iframe);

  pane.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.chip-btn');
    if (!btn) return;
    if (btn.dataset.act === 'reload') {
      iframe.src = iframe.getAttribute('src') || iframe.src;
    } else if (btn.dataset.act === 'popout') {
      const url = iframe.getAttribute('src') || paneUrl(slot);
      if (url) window.open(url, '_blank', 'noopener');
    }
  });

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
    const nameEl = pane.querySelector('.pane-name');
    const iframe = pane.querySelector('iframe');

    nameEl.textContent = paneName(i) || 'Choose a site';
    iframe.title = paneName(i) || 'AI pane';

    if (pane.dataset.key !== key) {
      pane.dataset.key = key;
      if (url) iframe.src = url;
      else iframe.src = 'about:blank';
    }
  }
  applySizes();
  applyLayout();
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
    const row = el('div', 'slot-row');
    row.dataset.slot = String(i);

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
    slotSelectsEl.appendChild(row);

    syncSlotRow(i);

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
  const row = slotSelectsEl.querySelector(`.slot-row[data-slot="${i}"]`);
  if (!row) return;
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
}

boot();
