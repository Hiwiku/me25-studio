/* ME-25 Studio — frontend application (vanilla JS, no build step). */
(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // Icons
  // -------------------------------------------------------------------------
  const ICON_PATHS = {
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.4L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.4L20 16"/><path d="M20 20v-4h-4"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v6h7V4"/><rect x="8" y="13" width="8" height="5" rx="1"/>',
    undo: '<path d="M9 7L5 11l4 4"/><path d="M5 11h9a5 5 0 0 1 0 10h-2"/>',
    upload: '<path d="M12 16V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 16v4h16v-4"/>',
    download: '<path d="M12 4v12"/><path d="M7.5 11.5L12 16l4.5-4.5"/><path d="M4 18v2h16v-2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    star: '<path d="M12 3.6l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/>',
    edit: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M14.5 7.5l3 3"/>',
    shield: '<path d="M12 3.5l8 3.2v5.4c0 4.4-3.2 7.7-8 8.9-4.8-1.2-8-4.5-8-8.9V6.7z"/><path d="M9 12.2l2.1 2.1L15.2 10"/>',
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
    read: '<path d="M4 12a8 8 0 0 1 16 0"/><path d="M4 12a8 8 0 0 0 16 0" opacity=".35"/><path d="M12 12l4-4"/><circle cx="12" cy="12" r="1.2"/>',
    arrow: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H9v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M9 4h5.5A1.5 1.5 0 0 1 16 5.5V20l-3.5-2.2L9 20z"/><path d="M18.5 6.5l1.8 12.2a1.5 1.5 0 0 1-1.2 1.7l-1.6.2"/>',
    box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
    import: '<path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M4 19h16"/>',
    export: '<path d="M12 15V4"/><path d="M8 8l4-4 4 4"/><path d="M4 19h16"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r="1" fill="currentColor" stroke="none"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1" fill="currentColor" stroke="none"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/><path d="M4 12h5M13 12h7"/><circle cx="11" cy="12" r="2"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
    terminal: '<path d="M5 4.5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z"/><path d="M8 9l2.6 2.5L8 14M12.5 14h4"/>',
    lightning: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.5"/><rect x="17" y="13" width="4" height="7" rx="1.5"/>',
  };

  function ic(name, cls = '') {
    return `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
  }

  // -------------------------------------------------------------------------
  // Tiny helpers
  // -------------------------------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function fmtTime(ts, withDate = true) {
    if (!ts) return '—';
    const d = new Date(ts * 1000);
    const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (!withDate) return time;
    return `${d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}, ${time.slice(0, 5)}`;
  }

  function fmtRelative(ts) {
    if (!ts) return '—';
    const diff = Math.max(0, Date.now() / 1000 - ts);
    if (diff < 60) return 'только что';
    if (diff < 3600) return `${Math.floor(diff / 60)} мин назад`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} ч назад`;
    return new Date(ts * 1000).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
  }

  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  function bytesToHex(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
    return s;
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function debounce(fn, ms) {
    let t = null;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------
  const state = {
    schema: null,
    status: null,
    statusBusy: false,
    working: null,
    workingLoaded: false,
    raw: null,
    view: 'editor',
    slots: [],
    library: [],
    snapshots: [],
    backups: [],
    logs: [],
    logAuto: true,
    logAfter: 0,
    logTimer: null,
    logBusy: false,
    live: false,
    patchTab: 'b1',
    patchSearch: '',
    libTab: 'all',
    libSearch: '',
    scanning: false,
    scan: { active: false, bank: 0, done: 0, total: 12 },
    scanCancel: false,
    pending: { changes: {}, name: null },
    pendingTimer: null,
    flushing: false,
    editGen: 0,
    lastLiveErrorAt: 0,
    lastLiveError: '',
    booted: false,
    editorRendered: false,
  };

  // -------------------------------------------------------------------------
  // API
  // -------------------------------------------------------------------------
  async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', headers: {} };
    if (opts.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    let res;
    try {
      res = await fetch(path, init);
    } catch (err) {
      throw new Error('Сервер ME-25 Studio недоступен. Проверь, что запущен run.sh.');
    }
    let data = null;
    const text = await res.text();
    if (text) { try { data = JSON.parse(text); } catch (_) { data = null; } }
    if (!res.ok) {
      let msg = `Ошибка ${res.status}`;
      if (data && data.detail) {
        if (typeof data.detail === 'string') msg = data.detail;
        else if (Array.isArray(data.detail)) msg = data.detail.map(d => d.msg || JSON.stringify(d)).join('; ');
        else msg = JSON.stringify(data.detail);
      }
      const e = new Error(msg);
      e.status = res.status;
      throw e;
    }
    return data;
  }

  // -------------------------------------------------------------------------
  // Toasts & modals
  // -------------------------------------------------------------------------
  function toast(message, kind = 'info', ms = 4200) {
    const root = $('#toasts');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<span class="toast-dot"></span><div class="toast-text">${esc(message)}</div>`;
    root.appendChild(el);
    while (root.children.length > 5) root.firstElementChild.remove();
    const remove = () => {
      if (!el.isConnected) return;
      el.classList.add('out');
      setTimeout(() => el.remove(), 220);
    };
    const timer = setTimeout(remove, ms);
    el.addEventListener('click', () => { clearTimeout(timer); remove(); });
  }

  let modalKeyHandler = null;
  let modalOnClose = null;

  function showModal(inner, opts = {}) {
    const root = $('#modalRoot');
    const size = opts.wide ? 'lg' : '';
    modalOnClose = typeof opts.onClose === 'function' ? opts.onClose : null;
    root.innerHTML = `<div class="modal-overlay" data-modal-overlay><div class="modal ${size}" role="dialog" aria-modal="true">${inner}</div></div>`;
    const overlay = root.firstElementChild;
    overlay.addEventListener('mousedown', (e) => {
      if (e.target === overlay && !opts.persistent) closeModal();
    });
    $$('[data-close]', root).forEach(b => b.addEventListener('click', closeModal));
    if (modalKeyHandler) document.removeEventListener('keydown', modalKeyHandler);
    modalKeyHandler = (e) => { if (e.key === 'Escape' && !opts.persistent) closeModal(); };
    document.addEventListener('keydown', modalKeyHandler);
    setTimeout(() => {
      const target = root.querySelector('[autofocus], input:not([type=hidden]), select, textarea') || root.querySelector('.modal-foot .btn');
      if (target) target.focus();
    }, 30);
    return overlay;
  }

  function closeModal() {
    const cb = modalOnClose;
    modalOnClose = null;
    $('#modalRoot').innerHTML = '';
    if (modalKeyHandler) {
      document.removeEventListener('keydown', modalKeyHandler);
      modalKeyHandler = null;
    }
    if (cb) cb();
  }

  function confirmDirty() {
    if (!state.working || !state.working.dirty) return Promise.resolve(true);
    return new Promise(resolve => {
      let ok = false;
      const overlay = showModal(modalShell({
        title: 'Несохранённые правки',
        sub: `Черновик «${esc(state.working.name || 'Untitled')}» изменён`,
        body: `<p>В черновике есть изменения, которые ещё не записаны в слот педали или в библиотеку. Если загрузить другой патч сейчас, они будут потеряны.</p>
               <p style="color:var(--muted);font-size:12.5px">Можно остаться и сохранить черновик в слот (с бэкапом) или в библиотеку.</p>`,
        foot: `<button class="btn ghost" type="button" data-close>Остаться</button>
               <button class="btn danger" type="button" id="dirtyGoBtn">Загрузить без сохранения</button>`,
      }), { onClose: () => resolve(ok) });
      $('#dirtyGoBtn', overlay).addEventListener('click', () => { ok = true; closeModal(); });
    });
  }

  function modalShell({ title, sub = '', body = '', foot = '' }) {
    return `
      <div class="modal-head">
        <div>
          <h2 class="modal-title">${title}</h2>
          ${sub ? `<div class="modal-sub">${sub}</div>` : ''}
        </div>
        <button class="modal-close" type="button" data-close aria-label="Закрыть">${ic('close')}</button>
      </div>
      <div class="modal-body">${body}</div>
      ${foot ? `<div class="modal-foot">${foot}</div>` : ''}`;
  }

  function askConfirm({ title, sub = '', body = '', confirmLabel = 'Подтвердить', danger = false, onConfirm }) {
    const overlay = showModal(modalShell({
      title, sub, body,
      foot: `<button class="btn ghost" type="button" data-close>Отмена</button>
             <button class="btn ${danger ? 'danger' : 'primary'}" type="button" id="confirmBtn">${confirmLabel}</button>`,
    }));
    const btn = $('#confirmBtn', overlay);
    const orig = btn.innerHTML;
    btn.addEventListener('click', async () => {
      if (btn.classList.contains('busy')) return;
      btn.classList.add('busy'); btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span>${orig}`;
      try {
        await onConfirm(btn);
      } catch (err) {
        toast(err.message || String(err), 'error');
        btn.disabled = false; btn.classList.remove('busy'); btn.innerHTML = orig;
      }
    });
  }

  async function withBusy(btn, fn, busyHtml) {
    if (!btn || btn.classList.contains('busy')) return undefined;
    const orig = btn.innerHTML;
    btn.classList.add('busy');
    btn.disabled = true;
    if (busyHtml) btn.innerHTML = busyHtml;
    try {
      return await fn();
    } finally {
      if (btn.isConnected) {
        btn.classList.remove('busy');
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Sidebar / status
  // -------------------------------------------------------------------------
  function updateNavCounts() {
    const c = state.status && state.status.counts;
    const slotN = c ? c.slots_cached : state.slots.length;
    const libN = state.library.length || (c ? c.library : 0);
    const snapN = state.snapshots.length || (c ? c.snapshots : 0);
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('#navCountSlots', slotN ? `${slotN}/120` : '0');
    set('#navCountLibrary', String(libN));
    set('#navCountSnaps', String(snapN));
  }

  function renderStatus() {
    const st = state.status;
    const dot = $('#deviceDot'), name = $('#deviceName'), meta = $('#deviceMeta'), counts = $('#deviceCounts');
    if (!dot) return;
    if (!st) {
      dot.className = 'dot';
      name.textContent = 'Проверка педали…';
      meta.textContent = '—';
      return;
    }
    dot.className = `dot ${st.connected ? 'on' : 'off'}`;
    name.textContent = st.connected ? 'ME-25 подключён' : (st.port ? 'ME-25 не отвечает' : 'ME-25 не найден');
    if (st.connected) {
      meta.textContent = `${st.port || 'MIDI'}${st.card != null ? ` · card ${st.card}` : ''}`;
      meta.title = st.identity || '';
    } else {
      meta.textContent = st.last_error || st.detail || 'Подключи USB-кабель и включи педаль';
    }
    const c = st.counts || {};
    counts.innerHTML = `
      <span>Слоты <b>${c.slots_cached != null ? c.slots_cached : state.slots.length}</b></span>
      <span>Библиотека <b>${c.library != null ? c.library : state.library.length}</b></span>
      <span>Снимки <b>${c.snapshots != null ? c.snapshots : state.snapshots.length}</b></span>`;
    updateNavCounts();
  }

  async function refreshStatus(force = false) {
    if (state.statusBusy) return state.status;
    state.statusBusy = true;
    const prevConnected = state.status ? state.status.connected : null;
    try {
      const st = await api(`/api/status${force ? '?force=true' : ''}`);
      state.status = st;
      renderStatus();
      if (prevConnected === false && st.connected) {
        toast('ME-25 снова на связи', 'success');
        if (state.slots.length < 120 && !state.scanning) startSync(false, true);
      }
      return st;
    } catch (err) {
      state.status = {
        connected: false, port: '', detail: '', last_error: err.message, identity: '',
        counts: { slots_cached: state.slots.length, library: state.library.length, snapshots: state.snapshots.length, backups: 0 },
      };
      renderStatus();
      return state.status;
    } finally {
      state.statusBusy = false;
    }
  }

  async function reconnectDevice(btn) {
    await withBusy(btn, async () => {
      try {
        const st = await api('/api/device/reconnect', { method: 'POST' });
        state.status = st;
        renderStatus();
        if (st.connected) {
          toast('ME-25 подключён', 'success');
          if (state.slots.length < 120 && !state.scanning) startSync(false, true);
        } else {
          toast(st.last_error || 'Педаль не найдена. Проверь USB-кабель и питание.', 'error', 5500);
        }
      } catch (err) {
        toast(err.message, 'error', 5500);
      }
    }, `<span class="spinner"></span>Поиск…`);
  }

  // -------------------------------------------------------------------------
  // Data refresh
  // -------------------------------------------------------------------------
  async function refreshSlots() {
    try {
      const data = await api('/api/slots');
      state.slots = data.slots || [];
      updateNavCounts();
      return state.slots;
    } catch (err) {
      toast(`Не удалось загрузить кэш слотов: ${err.message}`, 'error');
      return state.slots;
    }
  }

  async function refreshLibrary() {
    try {
      const data = await api('/api/library');
      state.library = data.items || [];
      updateNavCounts();
      return state.library;
    } catch (err) {
      toast(`Не удалось загрузить библиотеку: ${err.message}`, 'error');
      return state.library;
    }
  }

  async function refreshSnapshots() {
    try {
      const data = await api('/api/snapshots?limit=60');
      state.snapshots = data.snapshots || [];
      updateNavCounts();
      return state.snapshots;
    } catch (err) {
      toast(`Не удалось загрузить снимки: ${err.message}`, 'error');
      return state.snapshots;
    }
  }

  async function refreshBackups() {
    try {
      const data = await api('/api/backups?limit=100');
      state.backups = data.backups || [];
      return state.backups;
    } catch (err) {
      toast(`Не удалось загрузить бэкапы: ${err.message}`, 'error');
      return state.backups;
    }
  }

  async function refreshWorking() {
    try {
      const data = await api('/api/working');
      setWorking(data.working);
      return data.working;
    } catch (err) {
      toast(`Не удалось загрузить черновик: ${err.message}`, 'error');
      state.workingLoaded = true;
      return null;
    }
  }

  function setWorking(w) {
    state.working = w || null;
    state.workingLoaded = true;
    state.raw = w ? hexToBytes(w.raw) : null;
    state.editGen++;
    state.pending = { changes: {}, name: null };
    clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
  }

  // -------------------------------------------------------------------------
  // Working-draft persistence queue
  // -------------------------------------------------------------------------
  function workingDirtyMark() {
    updateEditorChrome();
  }

  function queueWorkingPatch(patch) {
    if (!state.working) return;
    state.editGen++;
    if (patch.changes) {
      for (const [addr, value] of Object.entries(patch.changes)) state.pending.changes[addr] = value;
    }
    if (patch.name !== undefined) state.pending.name = patch.name;
    if (!state.working.dirty) {
      state.working.dirty = true;
      workingDirtyMark();
    } else {
      updateEditorChrome();
    }
    clearTimeout(state.pendingTimer);
    state.pendingTimer = setTimeout(() => flushWorkingPatch(), 85);
  }

  function hasPending() {
    return Object.keys(state.pending.changes).length > 0 || state.pending.name !== null;
  }

  function flushWorkingPatch() {
    if (state.flushing) return state.flushPromise || Promise.resolve(true);
    if (!hasPending() || !state.working) return Promise.resolve(true);
    const gen = state.editGen;
    const body = { changes: state.pending.changes, live: state.live };
    if (state.pending.name !== null) body.name = state.pending.name;
    state.pending = { changes: {}, name: null };
    state.flushing = true;
    state.flushPromise = (async () => {
      let ok = false;
      try {
        const res = await api('/api/working', { method: 'PATCH', body });
        ok = true;
        if (res.live_error) {
          const now = Date.now();
          if (res.live_error !== state.lastLiveError || now - state.lastLiveErrorAt > 4000) {
            state.lastLiveError = res.live_error;
            state.lastLiveErrorAt = now;
            toast(`Live-запись в педаль не удалась: ${res.live_error}`, 'warn', 5000);
          }
        }
        if (state.editGen === gen && !hasPending()) {
          state.working = res.working;
          state.raw = hexToBytes(res.working.raw);
          updateEditorChrome();
        } else if (state.working) {
          state.working.updated_at = res.working.updated_at;
          state.working.dirty = res.working.dirty;
        }
      } catch (err) {
        // Put unsent values back so a later edit or explicit action retries them.
        if (body.changes) {
          for (const [addr, value] of Object.entries(body.changes)) {
            if (!(addr in state.pending.changes)) state.pending.changes[addr] = value;
          }
        }
        if (body.name !== undefined && state.pending.name === null) state.pending.name = body.name;
        toast(`Черновик не сохранён на сервере: ${err.message}`, 'error', 5000);
      } finally {
        state.flushing = false;
        state.flushPromise = null;
      }
      if (ok && hasPending()) {
        clearTimeout(state.pendingTimer);
        state.pendingTimer = setTimeout(() => { flushWorkingPatch(); }, 40);
      }
      return ok;
    })();
    return state.flushPromise;
  }

  async function flushNow() {
    clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
    for (let i = 0; i < 12; i++) {
      if (state.flushing && state.flushPromise) {
        let prevOk = true;
        try { prevOk = await state.flushPromise; } catch (_) { prevOk = false; }
        if (prevOk === false) return false;
      }
      if (!hasPending()) return true;
      clearTimeout(state.pendingTimer);
      state.pendingTimer = null;
      const ok = await flushWorkingPatch();
      if (ok === false) return false;
    }
    return !hasPending();
  }

  async function settleBeforeLoad() {
    clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
    state.pending = { changes: {}, name: null };
    if (state.flushPromise) {
      try { await state.flushPromise; } catch (_) { /* handled inside */ }
    }
  }

  // -------------------------------------------------------------------------
  // High-level working operations
  // -------------------------------------------------------------------------
  async function startWorkingLoad(body, opts = {}) {
    if (opts.checkDirty && !(await confirmDirty())) return null;
    await settleBeforeLoad();
    try {
      const res = await api('/api/working/load', { method: 'POST', body });
      setWorking(res.working);
      if (res.warning) toast(res.warning, 'warn', 5000);
      if (opts.goEditor !== false) go('editor');
      else if (state.view === 'editor') renderEditor();
      return res.working;
    } catch (err) {
      toast(err.message, 'error', 5000);
      throw err;
    }
  }

  async function pushTemp(btn) {
    if (!(await flushNow())) { toast('Сначала устрани ошибку сохранения черновика — в педаль ушла бы устаревшая версия', 'error', 5000); return; }
    await withBusy(btn, async () => {
      try {
        const res = await api('/api/working/push-temp', { method: 'POST' });
        state.working = res.working;
        state.raw = hexToBytes(res.working.raw);
        updateEditorChrome();
        toast('Черновик отправлен в педаль (TEMP-буфер) — играй и слушай', 'success');
      } catch (err) {
        toast(err.message, 'error', 5000);
      }
    }, `<span class="spinner"></span>Отправка…`);
  }

  async function revertWorking(btn) {
    if (!state.working) return;
    await flushNow();
    await withBusy(btn, async () => {
      try {
        const res = await api('/api/working/revert', { method: 'POST' });
        setWorking(res.working);
        if (res.warning) toast(res.warning, 'warn', 5000);
        else toast('Изменения отменены — загружен исходный патч', 'success');
        renderEditor();
      } catch (err) {
        toast(err.message, 'error', 5000);
      }
    }, `<span class="spinner"></span>…`);
  }

  async function toggleLive(btn) {
    state.live = !state.live;
    if (btn) {
      btn.classList.toggle('on', state.live);
      btn.setAttribute('aria-checked', String(state.live));
    }
    if (state.live) {
      if (!(await flushNow())) toast('Правки черновика не сохранились на сервере — Live отправит последнюю сохранённую версию', 'warn', 5000);
      try {
        await api('/api/working/push-temp', { method: 'POST' });
        toast('Live включён: текущий черновик уже в педали, дальше изменения уходят сразу', 'success');
      } catch (err) {
        toast(`Live включён, но отправить черновик не удалось: ${err.message}`, 'warn', 5000);
      }
    } else {
      toast('Live выключен: правки остаются в черновике', 'info', 2400);
    }
    updateEditorChrome();
  }

  // -------------------------------------------------------------------------
  // View switching
  // -------------------------------------------------------------------------
  const VIEW_RENDERERS = {};

  const VIEWS = ['editor', 'patches', 'library', 'backups', 'log'];

  function go(view) {
    if (!VIEWS.includes(view)) view = 'editor';
    state.view = view;
    if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
    $$('.nav-item').forEach(b => {
      const active = b.dataset.view === view;
      b.classList.toggle('active', active);
      if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('.view').forEach(v => { v.hidden = v.dataset.view !== view; });
    stopLogPolling();
    renderView(view);
    if (view === 'log') startLogView();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function renderView(view) {
    const fn = VIEW_RENDERERS[view];
    if (fn) fn();
  }

  function refreshCurrentView() {
    renderView(state.view);
  }

  // -------------------------------------------------------------------------
  // Editor: labels & formatting
  // -------------------------------------------------------------------------
  const FX_SUBTITLE_RU = {
    pedal: 'Эффект экспрессии',
    comp: 'Динамика и тембр',
    od: 'Овердрайв и дисторшн',
    preamp: 'Моделирование усилителей COSM',
    mod: 'Хорус, фейзер, питч и не только',
    delay: 'Генератор эха',
    reverb: 'Реверберация и атмосфера',
  };

  const TYPE_LABEL_RU = {
    Mode: 'Режим',
    Effect: 'Эффект',
    Model: 'Модель',
    Amp: 'Усилитель',
    Range: 'Диапазон',
    Space: 'Пространство',
  };

  const FIELD_RU = {
    'Pedal Min': 'Педаль · мин',
    'Pedal Max': 'Педаль · макс',
    'Level': 'Уровень',
    'Sustain': 'Сустейн',
    'Attack': 'Атака',
    'Sens': 'Чувствительность',
    'Tone': 'Тон',
    'Peak': 'Пик',
    'Low': 'Низ',
    'High': 'Верх',
    'Drive': 'Драйв',
    'Mid': 'Середина',
    'Volume': 'Громкость',
    'Rate': 'Скорость',
    'Depth': 'Глубина',
    'Effect Level': 'Уровень эффекта',
    'Resonance': 'Резонанс',
    'Key': 'Тональность',
    'Harmony': 'Гармония',
    'Direct Level': 'Прямой уровень',
    'Time': 'Время',
    'Feedback': 'Фидбэк',
    'Tempo (Tap Delay)': 'Темп (Tap Delay)',
    'Noise Suppressor': 'Шумодав',
    'Solo Level': 'Уровень SOLO',
    'Super Stack': 'Super Stack',
    'Solo': 'Solo',
  };

  const SOURCE_LABEL = {
    slot: 'Слот педали',
    library: 'Библиотека',
    backup: 'Бэкап слота',
    snapshot: 'Снимок памяти',
    raw: 'Импорт',
    temp: 'TEMP-буфер педали',
  };

  function fieldLabel(label) { return FIELD_RU[label] || label; }

  function formatFieldValue(field, value) {
    if (field.labels) {
      const lab = field.labels[value];
      return { text: lab !== undefined ? lab : String(value), unit: '' };
    }
    if (field.zero_label && value === 0) return { text: field.zero_label, unit: '' };
    if (field.scale === 'ms') return { text: String(value), unit: 'мс' };
    if (field.scale === 'x10ms') return { text: String(value * 10), unit: 'мс' };
    if (field.scale === 'x100ms') return { text: (value / 10).toFixed(1).replace('.', ','), unit: 'с' };
    if (field.scale === 'beat') return { text: String(value), unit: 'тик' };
    return { text: String(value), unit: field.unit || '' };
  }

  function formatKnobValue(addr, value) {
    const field = state.knobFields[addr];
    if (!field) return { text: String(value), unit: '' };
    return formatFieldValue(field, value);
  }

  const KNOB_R = 27;
  const KNOB_C = 2 * Math.PI * KNOB_R;
  const KNOB_ARC = KNOB_C * 0.75;

  function knobHtml(addr, field, raw) {
    const meta = Object.assign({}, field, {
      label: fieldLabel(field.label),
      unit: field.unit || '',
    });
    state.knobFields[addr] = meta;
    const value = raw[addr];
    const min = field.min, max = field.max;
    const frac = max === min ? 0 : clamp((value - min) / (max - min), 0, 1);
    const fmt = formatFieldValue(meta, value);
    return `
      <div class="field">
        <div class="knob" data-addr="${addr}" data-min="${min}" data-max="${max}" data-value="${value}"
             role="slider" tabindex="0" aria-label="${esc(meta.label)}"
             aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${value}" aria-valuetext="${esc(`${fmt.text} ${fmt.unit}`.trim())}"
             title="${esc(meta.label)} — тяни вверх/вниз, колесо мыши или стрелки; Shift — точнее">
          <svg viewBox="0 0 68 68" aria-hidden="true">
            <circle class="knob-track" cx="34" cy="34" r="${KNOB_R}" transform="rotate(135 34 34)" stroke-dasharray="${KNOB_ARC.toFixed(2)} ${KNOB_C.toFixed(2)}"/>
            <circle class="knob-fill" cx="34" cy="34" r="${KNOB_R}" transform="rotate(135 34 34)" stroke-dasharray="${KNOB_ARC.toFixed(2)} ${KNOB_C.toFixed(2)}" stroke-dashoffset="${(KNOB_ARC * (1 - frac)).toFixed(2)}"/>
            <circle class="knob-body" cx="34" cy="34" r="19"/>
            <g class="knob-pointer" style="transform:rotate(${(-135 + 270 * frac).toFixed(2)}deg)"><line x1="34" y1="18" x2="34" y2="25"/><circle cx="34" cy="28" r="1.6"/></g>
          </svg>
        </div>
        <div class="knob-readout"><span class="knob-readout-value">${esc(fmt.text)}</span><span class="knob-unit">${esc(fmt.unit)}</span></div>
        <div class="field-label">${esc(meta.label)}</div>
      </div>`;
  }

  // -------------------------------------------------------------------------
  // Editor: rendering
  // -------------------------------------------------------------------------
  function sourceDescription(w) {
    switch (w.source) {
      case 'slot': return `Слот USER ${pad2(w.source_bank || 1)} · ${pad2(w.source_patch || 1)}`;
      case 'library': return `Библиотека · «${w.source_name || w.name}»`;
      case 'backup': return w.source_name || 'Бэкап слота';
      case 'snapshot': return w.source_name || 'Снимок памяти';
      case 'raw': return 'Импортированный патч';
      case 'temp': return 'TEMP-буфер педали';
      default: return SOURCE_LABEL[w.source] || w.source || 'Черновик';
    }
  }

  function sourceChipHtml() {
    const w = state.working;
    if (!w) return '';
    const icons = { slot: 'grid', library: 'book', backup: 'shield', snapshot: 'camera', raw: 'import', temp: 'headphones' };
    return `<span class="chip" title="${esc(sourceDescription(w))}">${ic(icons[w.source] || 'box')} ${esc(SOURCE_LABEL[w.source] || w.source)}</span>`;
  }

  function heroChipsHtml() {
    const w = state.working;
    if (!w) return '';
    let active = 0;
    for (const fx of state.schema.effects) if (state.raw[fx.on_addr]) active++;
    return `${sourceChipHtml()}
      <span class="chip ${w.dirty ? 'warn' : 'ok'}" id="dirtyChip"><span class="dot"></span>${w.dirty ? 'Есть правки' : 'Изменений нет'}</span>
      <span class="chip" id="fxCountChip">${ic('sliders')} Активно <b>${active}</b> из ${state.schema.effects.length}</span>`;
  }

  function chainHtml() {
    const raw = state.raw;
    const tiles = state.schema.effects.map(fx => {
      const on = !!raw[fx.on_addr];
      const tIdx = raw[fx.type_addr];
      const type = fx.types[tIdx];
      return `<button class="chain-tile ${on ? 'on' : ''}" type="button" style="--accent:${fx.accent}" data-chain="${fx.id}" title="${esc(fx.title)} — перейти к блоку">
        <span class="chain-num">${esc(fx.num)}</span>
        <span class="chain-info"><span class="chain-title">${esc(fx.title)}</span><span class="chain-sub">${esc(on && type ? type.name : 'bypass')}</span></span>
      </button>`;
    });
    return tiles.join(`<span class="chain-arrow">${ic('chevron')}</span>`);
  }

  function fxCardHtml(fx, raw) {
    const on = !!raw[fx.on_addr];
    const tIdx = raw[fx.type_addr];
    const type = fx.types[tIdx];
    const options = fx.types.map((t, i) => `<option value="${i}" ${i === tIdx ? 'selected' : ''}>${i + 1}. ${esc(t.name)}</option>`).join('');
    const invalid = !type ? `<option value="" selected disabled>Тип не распознан (${tIdx})</option>` : '';
    let fieldsHtml;
    if (type) {
      fieldsHtml = type.fields.map(f => knobHtml(f.addr, f, raw)).join('');
    } else {
      fieldsHtml = `<div class="fx-note" style="grid-column:1/-1">Тип эффекта в патче не распознан (код ${tIdx}). Выбери тип из списка заново — поля появятся.</div>`;
    }
    return `<article class="fx-card ${on ? 'is-on' : 'is-off'}" id="fx-${fx.id}" style="--accent:${fx.accent}">
      <div class="fx-head">
        <div class="fx-badge">${esc(fx.num)}</div>
        <div class="fx-titles">
          <div class="fx-title">${esc(fx.title)}</div>
          <div class="fx-sub" hidden>${esc(FX_SUBTITLE_RU[fx.id] || fx.subtitle)}</div>
        </div>
        <button class="switch" type="button" role="switch" aria-checked="${on}" data-action="toggle-fx" data-fx="${fx.id}" aria-label="${esc(fx.title)}: включить или выключить">
          <span class="sw-track"><span class="sw-thumb"></span></span><span>${on ? 'ON' : 'OFF'}</span>
        </button>
      </div>
      <div class="fx-type-row">
        <div class="select-wrap">
          <select class="select" data-action="fx-type" data-fx="${fx.id}" aria-label="${esc(fx.title)} — ${esc(TYPE_LABEL_RU[fx.type_label] || fx.type_label)}">
            ${invalid}${options}
          </select>
        </div>
      </div>
      <div class="fx-fields">${fieldsHtml}</div>
    </article>`;
  }

  function perfCardHtml(raw) {
    const perf = state.schema.performance;
    const fields = perf.fields.map(f => knobHtml(f.addr, Object.assign({}, f, { label: fieldLabel(f.label) }), raw)).join('');
    const toggles = perf.toggles.map(t => {
      const on = !!raw[t.addr];
      const hint = t.addr === 0x3D ? 'Эмуляция большого стека кабинетов' : 'Буст и уровень для соло-партий';
      return `<div class="toggle-box">
        <button class="switch" type="button" role="switch" aria-checked="${on}" data-action="toggle-param" data-addr="${t.addr}" aria-label="${esc(t.label)}: включить или выключить">
          <span class="sw-track"><span class="sw-thumb"></span></span><span>${on ? 'ON' : 'OFF'}</span>
        </button>
        <span class="tb-label">${esc(t.label)}</span>
        <span class="tb-hint">${hint}</span>
      </div>`;
    }).join('');
    return `<section class="perf-card">
      <div class="perf-head">
        <span class="perf-title">Настройки патча</span>
      </div>
      <div class="perf-grid">
        <div class="perf-fields">${fields}</div>
        <div class="perf-toggles">${toggles}</div>
      </div>
    </section>`;
  }

  function renderEditor() {
    const root = $('#view-editor');
    if (!state.schema) {
      root.innerHTML = `<div class="empty editor-empty">${ic('info')}<h3>Схема не загружена</h3><p>Не удалось получить описание параметров с сервера. Перезапусти ME-25 Studio через run.sh.</p></div>`;
      return;
    }
    const w = state.working;
    if (!w) {
      root.innerHTML = `
        <div class="view-head">
          <div><h1 class="view-title">Редактор <em>патча</em></h1>
          <p class="view-sub">BOSS ME-25</p></div>
        </div>
        <div class="empty editor-empty">
          ${ic('sliders')}
          <h3>Открой патч для настройки</h3>
          <p>${state.status && !state.status.connected
            ? 'Подключи ME-25 по USB или импортируй патч в библиотеку. Сохранённые патчи доступны и без педали.'
            : 'Выбери патч в разделе «Патчи» или возьми текущий звук из TEMP-буфера педали.'}</p>
          <div class="view-actions">
            <button class="btn primary" type="button" data-action="go-patches">${ic('grid')} Открыть патчи</button>
            <button class="btn" type="button" data-action="pull">${ic('headphones')} Прочитать TEMP</button>
            <button class="btn" type="button" data-action="import">${ic('import')} Импортировать</button>
          </div>
        </div>`;
      return;
    }
    state.raw = hexToBytes(w.raw);
    state.knobFields = {};
    const raw = state.raw;
    const effects = state.schema.effects;
    const cards = effects.map(fx => fxCardHtml(fx, raw)).join('');
    root.innerHTML = `
      <section class="hero">
        <div class="hero-top">
          <div class="hero-chips" id="heroChips">${heroChipsHtml()}</div>
          <div class="hero-actions">
            <button class="live-toggle ${state.live ? 'on' : ''}" id="liveToggle" type="button" role="switch" aria-checked="${state.live}" data-action="toggle-live" title="Live: каждое изменение сразу отправляется в TEMP-буфер педали">
              <span class="live-led"></span>LIVE
            </button>
            <button class="btn sm" type="button" data-action="push-temp" title="Отправить черновик в TEMP-буфер педали (кнопка SOLO/переключатель на педали не меняются)">${ic('headphones')} В педаль</button>
            <button class="btn sm" type="button" data-action="revert" title="Вернуть исходный патч из источника">${ic('undo')} Отменить правки</button>
            <button class="btn sm" type="button" data-action="add-library" title="Сохранить черновик в библиотеку ME-25 Studio">${ic('plus')} В библиотеку</button>
            <button class="btn primary" type="button" data-action="save-slot" title="Записать черновик в пользовательский слот педали (с бэкапом и проверкой)">${ic('save')} Сохранить в слот</button>
          </div>
        </div>
        <div class="hero-name-row">
          <input class="name-input" id="workName" maxlength="16" spellcheck="false" autocomplete="off" value="${esc(w.name || 'Untitled')}" placeholder="PATCH NAME" aria-label="Название патча (латиница, до 16 символов)">
          <span class="name-len" id="nameLen">${(w.name || '').length}/16</span>
        </div>
        <div class="hero-meta" id="heroMeta">${heroMetaHtml()}</div>
        <div class="chain" id="chain" aria-label="Цепочка эффектов">${chainHtml()}</div>
      </section>
      <div class="fx-grid">${cards}${perfCardHtml(raw)}</div>
      <div class="view-actions" style="margin-top:16px;justify-content:flex-end">
        <span class="chip mono" title="128 байт патча, hex">RAW ${esc(raw.length)} B · ${esc(w.raw.slice(0, 22).toUpperCase())}…</span>
      </div>`;
    bindKnobs(root);
  }

  function heroMetaHtml() {
    const w = state.working;
    if (!w) return '';
    const parts = [
      `<span>Источник: <b>${esc(sourceDescription(w))}</b></span>`,
      `<span class="sep"></span>`,
      `<span>Обновлён: <b>${fmtTime(w.updated_at)}</b></span>`,
    ];
    if (w.dirty) parts.push(`<span class="sep"></span><span style="color:#ffc78a">Черновик отличается от источника</span>`);
    return parts.join('');
  }

  function updateEditorChrome() {
    const w = state.working;
    if (!w || state.view !== 'editor') return;
    const chips = $('#heroChips');
    if (chips) chips.innerHTML = heroChipsHtml();
    const meta = $('#heroMeta');
    if (meta) meta.innerHTML = heroMetaHtml();
    const live = $('#liveToggle');
    if (live) {
      live.classList.toggle('on', state.live);
      live.setAttribute('aria-checked', String(state.live));
    }
    const nameLen = $('#nameLen');
    const nameInput = $('#workName');
    if (nameLen && nameInput) nameLen.textContent = `${nameInput.value.length}/16`;
  }

  // -------------------------------------------------------------------------
  // Editor: knob interaction
  // -------------------------------------------------------------------------
  function setKnobFromValue(el, value) {
    const addr = +el.dataset.addr;
    const min = +el.dataset.min, max = +el.dataset.max;
    const v = clamp(Math.round(value), min, max);
    el.dataset.value = String(v);
    const frac = max === min ? 0 : clamp((v - min) / (max - min), 0, 1);
    const fill = el.querySelector('.knob-fill');
    if (fill) fill.style.strokeDashoffset = String(KNOB_ARC * (1 - frac));
    const ptr = el.querySelector('.knob-pointer');
    if (ptr) ptr.style.transform = `rotate(${(-135 + 270 * frac).toFixed(2)}deg)`;
    const fmt = formatKnobValue(addr, v);
    const valEl = el.parentElement.querySelector('.knob-readout-value');
    const unitEl = el.parentElement.querySelector('.knob-unit');
    if (valEl) valEl.textContent = fmt.text;
    if (unitEl) unitEl.textContent = fmt.unit;
    el.setAttribute('aria-valuenow', String(v));
    el.setAttribute('aria-valuetext', `${fmt.text} ${fmt.unit}`.trim());
  }

  function commitKnobValue(el, value) {
    const addr = +el.dataset.addr;
    const min = +el.dataset.min, max = +el.dataset.max;
    const v = clamp(Math.round(value), min, max);
    const prev = state.raw[addr];
    if (prev === v) return false;
    state.raw[addr] = v;
    state.working.raw = bytesToHex(state.raw);
    setKnobFromValue(el, v);
    queueWorkingPatch({ changes: { [addr]: v } });
    return true;
  }

  function bindKnobs(root) {
    $$('.knob', root).forEach(el => {
      let drag = null;
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        el.focus({ preventScroll: true });
        drag = { id: e.pointerId, startY: e.clientY, startVal: +el.dataset.value, lastVal: +el.dataset.value };
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
        el.classList.add('dragging');
        document.body.style.cursor = 'ns-resize';
      });
      el.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const min = +el.dataset.min, max = +el.dataset.max;
        const range = max - min;
        const pxRange = e.shiftKey ? Math.max(360, range * 7) : Math.max(130, range * 1.45);
        const next = drag.startVal + ((drag.startY - e.clientY) / pxRange) * range;
        const v = clamp(Math.round(next), min, max);
        if (v !== drag.lastVal) {
          drag.lastVal = v;
          commitKnobValue(el, v);
        }
      });
      const endDrag = (e) => {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        drag = null;
        el.classList.remove('dragging');
        document.body.style.cursor = '';
      };
      el.addEventListener('pointerup', endDrag);
      el.addEventListener('pointercancel', endDrag);
      el.addEventListener('lostpointercapture', endDrag);
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        const min = +el.dataset.min, max = +el.dataset.max;
        const range = max - min;
        const step = e.shiftKey ? 1 : Math.max(1, Math.round(range / 60));
        const dir = e.deltaY < 0 ? 1 : -1;
        commitKnobValue(el, +el.dataset.value + dir * step);
      }, { passive: false });
      el.addEventListener('keydown', (e) => {
        const min = +el.dataset.min, max = +el.dataset.max;
        const range = max - min;
        const big = e.shiftKey ? Math.max(1, Math.round(range / 10)) : 1;
        let delta = 0;
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') delta = big;
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') delta = -big;
        else if (e.key === 'PageUp') delta = Math.max(1, Math.round(range / 5));
        else if (e.key === 'PageDown') delta = -Math.max(1, Math.round(range / 5));
        else if (e.key === 'Home') { e.preventDefault(); commitKnobValue(el, min); return; }
        else if (e.key === 'End') { e.preventDefault(); commitKnobValue(el, max); return; }
        else return;
        e.preventDefault();
        commitKnobValue(el, +el.dataset.value + delta);
      });
      el.addEventListener('dblclick', () => {
        const min = +el.dataset.min, max = +el.dataset.max;
        const mid = Math.round(min + (max - min) * 0.5);
        commitKnobValue(el, mid);
      });
    });
  }

  function fxById(id) { return state.schema.effects.find(fx => fx.id === id); }

  function applyLocalByte(addr, value) {
    state.raw[addr] = value;
    state.working.raw = bytesToHex(state.raw);
    state.working.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Editor: delegated events
  // -------------------------------------------------------------------------
  function bindEditorEvents() {
    const root = $('#view-editor');

    root.addEventListener('click', async (e) => {
      const chain = e.target.closest('[data-chain]');
      if (chain) {
        const card = $(`#fx-${chain.dataset.chain}`, root);
        if (card) {
          card.querySelector('button').focus({preventScroll:true});
          card.scrollIntoView({block:'nearest'});
        }
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (!btn || !root.contains(btn)) return;
      const action = btn.dataset.action;
      if (action === 'pull') { $('#pullTemp').click(); return; }
      if (action === 'import') { go('library'); $('#fileImport').click(); return; }
      if (action === 'toggle-live') { await toggleLive(btn); return; }
      if (action === 'push-temp') { await pushTemp(btn); return; }
      if (action === 'revert') { await revertWorking(btn); return; }
      if (action === 'reconnect') { await reconnectDevice($('#btnReconnect')); return; }
      if (action === 'go-patches') { go('patches'); return; }
      if (action === 'add-library') { openAddLibraryModal(); return; }
      if (action === 'save-slot') { openSaveSlotModal(); return; }
      if (!state.working) return;
      if (action === 'toggle-fx') {
        const fx = fxById(btn.dataset.fx);
        if (!fx) return;
        const next = state.raw[fx.on_addr] ? 0 : 1;
        applyLocalByte(fx.on_addr, next);
        renderEditor();
        updateEditorChrome();
        queueWorkingPatch({ changes: { [fx.on_addr]: next } });
        return;
      }
      if (action === 'toggle-param') {
        const addr = +btn.dataset.addr;
        const next = state.raw[addr] ? 0 : 1;
        applyLocalByte(addr, next);
        renderEditor();
        updateEditorChrome();
        queueWorkingPatch({ changes: { [addr]: next } });
      }
    });

    root.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-action="fx-type"]');
      if (!sel || !state.working) return;
      const fx = fxById(sel.dataset.fx);
      if (!fx) return;
      const idx = parseInt(sel.value, 10);
      if (Number.isNaN(idx) || idx < 0 || idx >= fx.types.length) return;
      applyLocalByte(fx.type_addr, idx);
      renderEditor();
      updateEditorChrome();
      queueWorkingPatch({ changes: { [fx.type_addr]: idx } });
    });

    root.addEventListener('input', (e) => {
      if (e.target.id !== 'workName' || !state.working) return;
      const input = e.target;
      let clean = '';
      for (const ch of input.value) {
        const code = ch.charCodeAt(0);
        if (code >= 32 && code <= 126) clean += ch;
      }
      clean = clean.slice(0, 16);
      if (clean !== input.value) input.value = clean;
      state.working.name = clean;
      state.working.decoded.name = clean;
      const len = $('#nameLen');
      if (len) len.textContent = `${clean.length}/16`;
      if (!state.working.dirty) {
        state.working.dirty = true;
        updateEditorChrome();
      }
      queueWorkingPatch({ name: clean });
    });
  }

  VIEW_RENDERERS.editor = renderEditor;

  // -------------------------------------------------------------------------
  // Shared slot helpers
  // -------------------------------------------------------------------------
  function fxChipsHtml(decoded) {
    if (!decoded || !decoded.enabled || !decoded.enabled.length) return '<span class="fx-chip bypass">Dry bypass</span>';
    return decoded.enabled.map(fx =>
      `<span class="fx-chip" style="--c:${fx.accent}" title="${esc(fx.title)} · ${esc(fx.type)}"><i></i>${esc(fx.title)} · ${esc(fx.type)}</span>`
    ).join('');
  }

  function bankMeta(id) {
    return state.schema.banks.find(b => b.id === id) || { id, name: `BANK ${id}`, short: String(id), kind: id <= 6 ? 'user' : 'library' };
  }

  function mergeSlots(list) {
    const map = new Map(state.slots.map(s => [`${s.bank}:${s.patch}`, s]));
    for (const s of list) map.set(`${s.bank}:${s.patch}`, s);
    state.slots = Array.from(map.values()).sort((a, b) => a.bank - b.bank || a.patch - b.patch);
    updateNavCounts();
  }

  function replaceSlotLocal(slot) {
    const idx = state.slots.findIndex(s => s.bank === slot.bank && s.patch === slot.patch);
    if (idx >= 0) state.slots[idx] = slot; else state.slots.push(slot);
    state.slots.sort((a, b) => a.bank - b.bank || a.patch - b.patch);
    updateNavCounts();
  }

  function getCachedSlot(bank, patch) {
    return state.slots.find(s => s.bank === bank && s.patch === patch) || null;
  }

  // -------------------------------------------------------------------------
  // Patches view
  // -------------------------------------------------------------------------
  function slotMatches(decoded, q) {
    if (!q) return true;
    const hay = [decoded.name, decoded.summary, decoded.category, ...(decoded.enabled || []).map(e => `${e.title} ${e.type}`)].join(' ').toLowerCase();
    return q.split(/\s+/).filter(Boolean).every(part => hay.includes(part));
  }

  function slotCardHtml(s) {
    const bm = bankMeta(s.bank);
    const d = s.decoded;
    const name = d.name && d.name.trim() ? d.name : 'Untitled';
    return `<article class="slot-card ${s.favorite ? 'fav' : ''}" data-action="open-slot" data-bank="${s.bank}" data-patch="${s.patch}" tabindex="0" role="button" aria-label="Открыть в редакторе: ${esc(name)}, ${esc(bm.name)} ${pad2(s.patch)}">
      <div class="slot-top">
        <div class="slot-num">${pad2(s.bank)}·${pad2(s.patch)}</div>
        <div class="slot-name" title="${esc(name)}">${esc(name)}</div>
        <button class="star-btn ${s.favorite ? 'on' : ''}" type="button" data-action="star-slot" data-bank="${s.bank}" data-patch="${s.patch}" title="${s.favorite ? 'Убрать из избранного' : 'В избранное'}" aria-label="${s.favorite ? 'Убрать из избранного' : 'В избранное'}" aria-pressed="${s.favorite}">${ic('star')}</button>
      </div>
      <div class="slot-meta">
        <span class="slot-bank-tag">${esc(bm.name)}${bm.kind === 'library' ? ' · LIBRARY' : ''}</span>
        <span class="chip mono" title="Категория патча в памяти педали">${esc(d.category || '—')}</span>
      </div>
      <div class="fx-chips">${fxChipsHtml(d)}</div>
      <div class="slot-foot">
        <span class="when" title="Кэш обновлён: ${fmtTime(s.cached_at)}">${s.cached_at ? fmtRelative(s.cached_at) : '—'}</span>
        <div class="slot-actions">
          <a class="btn sm icon ghost" href="/api/slots/${s.bank}/${s.patch}/syx" download title="Скачать .syx" aria-label="Скачать .syx">${ic('download')}</a>
          <button class="btn sm icon ghost" type="button" data-action="read-slot" data-bank="${s.bank}" data-patch="${s.patch}" title="Перечитать с педали" aria-label="Перечитать с педали">${ic('refresh')}</button>
          <button class="btn sm icon ghost" type="button" data-action="backup-slot" data-bank="${s.bank}" data-patch="${s.patch}" title="Сделать бэкап слота" aria-label="Сделать бэкап слота">${ic('shield')}</button>
        </div>
      </div>
    </article>`;
  }

  function emptySlotCardHtml(bank, patch) {
    const scanning = state.scanning;
    const text = scanning ? (state.scan.bank === bank ? 'Читается с педали…' : 'Ожидает чтения…') : 'Слот ещё не прочитан';
    return `<article class="slot-card slot-empty">
      <div class="slot-top" style="width:100%">
        <div class="slot-num">${pad2(bank)}·${pad2(patch)}</div>
        <div class="slot-name" style="color:var(--dim);font-size:17px">${text}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 0 6px">
        ${scanning ? `<span class="spinner"></span>` : `<button class="btn sm" type="button" data-action="read-slot" data-bank="${bank}" data-patch="${patch}">${ic('refresh')} Прочитать с педали</button>`}
      </div>
    </article>`;
  }

  function compactEmptyHtml(icon, title, text) {
    return `<div class="empty compact" style="grid-column:1/-1">${ic(icon)}<h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
  }

  function filteredFavoriteSlots() {
    const q = state.patchSearch.trim().toLowerCase();
    return state.slots.filter(s => s.favorite && slotMatches(s.decoded, q));
  }

  function patchCountText() {
    const tab = state.patchTab;
    if (tab === 'fav') {
      const list = filteredFavoriteSlots();
      return `Избранных: ${list.length}${state.patchSearch.trim() ? ' найдено' : ''}`;
    }
    const bank = +tab.slice(1);
    const cached = state.slots.filter(s => s.bank === bank);
    const q = state.patchSearch.trim().toLowerCase();
    if (q) {
      const found = cached.filter(s => slotMatches(s.decoded, q)).length;
      return `Найдено: ${found} из ${cached.length} в кэше`;
    }
    return `В кэше: ${cached.length} из 10`;
  }

  function slotAreaHtml() {
    const tab = state.patchTab;
    const q = state.patchSearch.trim().toLowerCase();
    if (tab === 'fav') {
      if (!q && !state.slots.some(s => s.favorite)) {
        return compactEmptyHtml('star', 'В избранном пока пусто', 'Отмечай любимые патчи звёздочкой на карточке — они всегда будут под рукой в этом разделе.');
      }
      const list = filteredFavoriteSlots();
      if (!list.length) return compactEmptyHtml('search', 'Ничего не найдено', 'В избранном нет патчей, подходящих под запрос. Очисти поиск или добавь патч в избранное.');
      return `<div class="slot-grid">${list.map(slotCardHtml).join('')}</div>`;
    }
    const bank = +tab.slice(1);
    const cached = state.slots.filter(s => s.bank === bank);
    if (q) {
      const found = cached.filter(s => slotMatches(s.decoded, q));
      if (!found.length) return compactEmptyHtml('search', 'Ничего не найдено', 'В этом банке нет патчей, подходящих под запрос. Попробуй другой запрос или переключи банк.');
      return `<div class="slot-grid">${found.map(slotCardHtml).join('')}</div>`;
    }
    const cards = [];
    for (let p = 1; p <= 10; p++) {
      const s = getCachedSlot(bank, p);
      cards.push(s ? slotCardHtml(s) : emptySlotCardHtml(bank, p));
    }
    return `<div class="slot-grid">${cards.join('')}</div>`;
  }

  function renderScanBar() {
    if (!state.scanning) return '';
    const total = state.scan.total || 12;
    const done = state.scan.done || 0;
    const cur = state.scan.bank || Math.min(done + 1, total);
    const bm = bankMeta(cur);
    const frac = Math.min(1, (done + (cur > done ? 0.45 : 0)) / total);
    const pct = Math.round(frac * 100);
    return `<div class="banner scan-banner" id="scanBanner">
      <div class="scan-bar"><span class="spinner"></span>
        <span><b>Синхронизация с педалью:</b> банк ${cur} из ${total} · ${esc(bm.name)} <span style="color:var(--muted)">(прочитано банков: ${done}/${total})</span></span>
      </div>
      <div class="scan-bar">
        <div class="progress"><i style="transform:scaleX(${pct / 100})"></i></div>
        <span class="progress-text">${pct}%</span>
        <button class="btn sm ghost" type="button" data-action="cancel-sync">Остановить</button>
      </div>
    </div>`;
  }

  function scanButtonHtml() {
    if (state.scanning) {
      return `<button class="btn" id="btnScan" type="button" data-action="cancel-sync"><span class="spinner"></span> Остановить синхронизацию</button>`;
    }
    return `<button class="btn primary" id="btnScan" type="button" data-action="scan">${ic('refresh')} Синхронизировать</button>`;
  }

  function renderPatches() {
    const root = $('#view-patches');
    if (!state.schema) return;
    const banks = state.schema.banks;
    if (state.patchTab !== 'fav' && !banks.some(b => `b${b.id}` === state.patchTab)) state.patchTab = 'fav';
    const tab = state.patchTab;
    const favCount = state.slots.filter(s => s.favorite).length;
    const hasSlots = state.slots.length > 0;
    const tabs = `<button class="tab tab-fav ${tab === 'fav' ? 'active' : ''}" type="button" data-action="patch-tab" data-tab="fav">${ic('star')} Избранное <span class="tab-count">${favCount}</span></button>` +
      banks.map(b => {
        const n = state.slots.filter(s => s.bank === b.id).length;
        return `<button class="tab ${tab === `b${b.id}` ? 'active' : ''}" type="button" data-action="patch-tab" data-tab="b${b.id}">${esc(b.name)} <span class="tab-kind">${b.kind === 'user' ? 'USER' : 'LIB'}</span><span class="tab-count">${n}/10</span></button>`;
      }).join('');
    const offline = state.status && !state.status.connected;
    root.innerHTML = `
      <div class="view-head">
        <div>
          <h1 class="view-title">Патчи <em>педали</em></h1>
          <p class="view-sub">Запись доступна в USER 01–06. Банки Sound Library можно только читать.</p>
        </div>
        <div class="view-actions">
          ${scanButtonHtml()}
          <a class="btn ${hasSlots ? '' : 'disabled'}" href="/api/slots/export?scope=user&format=syx" download title="Скачать все USER-слоты одним .syx">${ic('download')} USER .syx</a>
          <a class="btn ${hasSlots ? '' : 'disabled'}" href="/api/slots/export?scope=all&format=json" download title="Скачать все слоты в JSON">${ic('download')} JSON</a>
        </div>
      </div>
      ${offline ? `<div class="banner">${ic('info')}<span style="flex:1"><b>ME-25 не отвечает.</b> Показаны слоты из локального кэша. Включи педаль, нажми «Переподключить» в левом меню, затем «Синхронизировать».</span></div>` : ''}
      <div id="scanWrap">${renderScanBar()}</div>
      <div class="tabs">${tabs}</div>
      <div class="toolbar">
        <div class="input-icon">${ic('search')}<input class="input" id="patchSearch" type="search" placeholder="Поиск: имя, эффект, тип…" value="${esc(state.patchSearch)}" autocomplete="off" spellcheck="false" aria-label="Поиск по патчам"></div>
        <span class="grow"></span>
        <span class="section-sub" id="patchCount">${esc(patchCountText())}</span>
      </div>
      <div id="slotArea">${slotAreaHtml()}</div>`;
  }

  function updateScanUI() {
    if (state.view === 'patches') {
      const search = $('#patchSearch');
      const searching = search && document.activeElement === search;
      if (searching) {
        const wrap = $('#scanWrap');
        if (wrap) wrap.innerHTML = renderScanBar();
        const btn = $('#btnScan');
        if (btn) btn.outerHTML = scanButtonHtml();
      } else {
        renderPatches();
      }
    }
  }

  async function loadSlotFromUi(bank, patch) {
    if (state.slotLoading) return;
    if (!(await confirmDirty())) return;
    state.slotLoading = true;
    try {
      await settleBeforeLoad();
      const res = await api('/api/working/load', { method: 'POST', body: { source: 'slot', bank, patch, audition: true } });
      setWorking(res.working);
      if (res.warning) toast(res.warning, 'warn', 5000);
      go('editor');
      refreshSlots();
    } catch (err) {
      toast(err.message, 'error', 5000);
    } finally {
      state.slotLoading = false;
    }
  }

  async function toggleSlotFavorite(bank, patch) {
    const s = getCachedSlot(bank, patch);
    if (!s) return;
    try {
      const res = await api(`/api/slots/${bank}/${patch}/favorite`, { method: 'POST', body: { favorite: !s.favorite } });
      s.favorite = !!res.favorite;
      renderPatches();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function readSlotFromDevice(bank, patch, btn) {
    await withBusy(btn, async () => {
      try {
        const res = await api(`/api/slots/${bank}/${patch}/read`, { method: 'POST' });
        replaceSlotLocal(res.slot);
        const bm = bankMeta(bank);
        toast(`Слот ${bm.name} · ${pad2(patch)} прочитан: «${res.slot.decoded.name || 'Untitled'}»`, 'success', 3200);
        refreshStatus();
        if (state.view === 'patches') renderPatches();
      } catch (err) {
        toast(err.message, 'error', 5000);
      }
    }, `<span class="spinner"></span>`);
  }

  async function backupSlotFromDevice(bank, patch, btn) {
    await withBusy(btn, async () => {
      try {
        const res = await api(`/api/slots/${bank}/${patch}/backup`, { method: 'POST' });
        await Promise.all([refreshBackups(), refreshStatus()]);
        const bm = bankMeta(bank);
        toast(`Бэкап #${res.backup.id} создан: ${bm.name} · ${pad2(patch)} «${res.backup.name || 'Untitled'}»`, 'success', 4200);
      } catch (err) {
        toast(err.message, 'error', 5000);
      }
    }, `<span class="spinner"></span>`);
  }

  function bindPatchesEvents(root) {
    root.addEventListener('click', async (e) => {
      if (e.target.closest('a[href]')) return; // let downloads through
      const el = e.target.closest('[data-action]');
      if (!el || !root.contains(el)) return;
      const action = el.dataset.action;
      if (action === 'patch-tab') { state.patchTab = el.dataset.tab; renderPatches(); return; }
      if (action === 'scan') { startSync(false, false); return; }
      if (action === 'cancel-sync') { requestCancelSync(); return; }
      const bank = +el.dataset.bank, patch = +el.dataset.patch;
      if (action === 'open-slot') { loadSlotFromUi(bank, patch); return; }
      if (action === 'star-slot') { toggleSlotFavorite(bank, patch); return; }
      if (action === 'read-slot') { readSlotFromDevice(bank, patch, el); return; }
      if (action === 'backup-slot') { backupSlotFromDevice(bank, patch, el); return; }
    });
    root.addEventListener('input', (e) => {
      if (e.target.id !== 'patchSearch') return;
      state.patchSearch = e.target.value;
      const area = $('#slotArea');
      if (area) area.innerHTML = slotAreaHtml();
      const cnt = $('#patchCount');
      if (cnt) cnt.textContent = patchCountText();
    });
    root.addEventListener('keydown', (e) => {
      const card = e.target.closest('.slot-card[data-action="open-slot"]');
      if (card && (e.key === 'Enter' || e.key === ' ') && e.target === card) {
        e.preventDefault();
        loadSlotFromUi(+card.dataset.bank, +card.dataset.patch);
      }
    });
  }

  // -------------------------------------------------------------------------
  // Synchronization & first-run snapshot
  // -------------------------------------------------------------------------
  function requestCancelSync() {
    if (!state.scanning) return;
    state.scanCancel = true;
    toast('Синхронизация остановится после текущего банка', 'info', 2400);
    const btn = $('#btnScan');
    if (btn) btn.innerHTML = '<span class="spinner"></span> Останавливаю…';
  }

  async function startSync(force = false, auto = false) {
    if (state.scanning) return;
    if (!state.status || !state.status.connected) {
      const st = await refreshStatus(true);
      if (!st.connected) {
        if (!auto) toast(st.last_error || 'Педаль не найдена — синхронизация невозможна', 'error', 5000);
        return;
      }
    }
    state.scanning = true;
    state.scanCancel = false;
    state.scan = { active: true, bank: 0, done: 0, total: 12 };
    if (!auto) toast('Синхронизация: читаю 12 банков с педали…', 'info', 2600);
    try {
      for (let b = 1; b <= 12; b++) {
        if (state.scanCancel) break;
        state.scan.bank = b;
        updateScanUI();
        const res = await api('/api/slots/scan', { method: 'POST', body: { banks: [b] } });
        mergeSlots(res.slots || []);
        state.scan.done = b;
        updateScanUI();
      }
      const cancelled = state.scanCancel;
      state.scanning = false;
      state.scan = { active: false, bank: 0, done: 0, total: 12 };
      state.scanCancel = false;
      await Promise.all([refreshSlots(), refreshStatus()]);
      if (state.view === 'patches') renderPatches();
      toast(cancelled ? `Синхронизация остановлена: в кэше ${state.slots.length} слотов` : `Синхронизация завершена: ${state.slots.length} слотов в кэше`, cancelled ? 'info' : 'success', 4200);
      if (!cancelled) await ensureFirstSnapshot();
    } catch (err) {
      state.scanning = false;
      state.scan = { active: false, bank: 0, done: 0, total: 12 };
      state.scanCancel = false;
      await Promise.allSettled([refreshSlots(), refreshStatus()]);
      if (state.view === 'patches') renderPatches();
      toast(`Синхронизация прервана: ${err.message}`, 'error', 6000);
    }
  }

  async function ensureFirstSnapshot() {
    try {
      await refreshSnapshots();
      if (state.snapshots.length) return;
      if (!state.status || !state.status.connected) return;
      toast('Автобэкап: снимаю первый снимок памяти педали (USER 01–06)…', 'info', 3600);
      const res = await api('/api/snapshots', { method: 'POST', body: { label: 'Автобэкап · первая синхронизация', note: 'Создан автоматически после первой синхронизации слотов' } });
      await Promise.all([refreshSnapshots(), refreshStatus()]);
      toast(`Первый снимок памяти готов: ${res.snapshot.count} слотов сохранено`, 'success', 5200);
      if (state.view === 'backups') renderBackups();
    } catch (err) {
      toast(`Автобэкап не создан: ${err.message}`, 'warn', 6000);
    }
  }

  VIEW_RENDERERS.patches = renderPatches;

  // -------------------------------------------------------------------------
  // Save working draft to pedal memory (two-step confirmation modal)
  // -------------------------------------------------------------------------
  let saveModal = null;

  function openSaveSlotModal() {
    const w = state.working;
    if (!w) { toast('Сначала загрузи или создай патч', 'warn'); return; }
    let bank = 1, patch = null;
    if (w.source === 'slot' && w.source_bank) {
      bank = clamp(+w.source_bank || 1, 1, 6);
      if (w.source_patch) patch = +w.source_patch;
    }
    saveModal = { bank, patch, ack: false };
    drawSaveModal();
  }

  function drawSaveModal() {
    if (!saveModal) return;
    const w = state.working;
    const bank = saveModal.bank;
    const bm = bankMeta(bank);
    const userBanks = state.schema.banks.filter(b => b.kind === 'user');
    const tabs = userBanks.map(b => `<button class="tab ${b.id === bank ? 'active' : ''}" type="button" data-bank="${b.id}">${esc(b.name)}</button>`).join('');
    const rows = [];
    for (let p = 1; p <= 10; p++) {
      const s = getCachedSlot(bank, p);
      const d = s ? s.decoded : null;
      const shortFx = d ? (d.enabled.length ? d.enabled.slice(0, 2).map(e => e.title).join(' + ') + (d.enabled.length > 2 ? ` +${d.enabled.length - 2}` : '') : 'Dry bypass') : 'нет в кэше';
      rows.push(`<button class="pick-row ${saveModal.patch === p ? 'selected' : ''}" type="button" data-pick="${p}">
        <span class="pick-num">${pad2(p)}</span>
        <span class="pick-name">${esc(d ? (d.name || 'Untitled') : 'Слот не прочитан')}</span>
        <span class="pick-tag">${esc(shortFx)}</span>
      </button>`);
    }
    const canConfirm = !!(saveModal.patch && saveModal.ack);
    const overlay = showModal(modalShell({
      title: 'Сохранить в память педали',
      sub: `Черновик «${esc(w.name || 'Untitled')}» → пользовательский банк USER 01–06`,
      body: `<p style="margin-top:0;color:var(--muted)">Sound Library (банки 7–12) доступна только для чтения. Выбери слот для записи — старая версия сначала попадёт в бэкап.</p>
        <div class="modal-bank-tabs">${tabs}</div>
        <div class="modal-list">${rows.join('')}</div>
        <div class="modal-warn"><b>Запись в память педали.</b> Текущее содержимое слота <b>${esc(bm.name)} · ${saveModal.patch ? pad2(saveModal.patch) : '—'}</b> автоматически сохранится в «Бэкапы». После записи слот будет прочитан обратно и сверен с черновиком; TEMP-буфер обновится этим патчем.</div>
        <label class="confirm-check"><input type="checkbox" id="saveAck" ${saveModal.ack ? 'checked' : ''} ${saveModal.patch ? '' : 'disabled'}>
          <span>Подтверждаю перезапись слота <b>${esc(bm.name)} · ${saveModal.patch ? pad2(saveModal.patch) : '—'}</b>${saveModal.patch ? '' : ' (сначала выбери слот)'}.</span></label>`,
      foot: `<button class="btn ghost" type="button" data-close>Отмена</button>
             <button class="btn primary" type="button" id="saveConfirmBtn" ${canConfirm ? '' : 'disabled'}>${ic('save')} Записать в слот</button>`,
    }));
    $$('.modal-bank-tabs [data-bank]', overlay).forEach(b => b.addEventListener('click', () => {
      saveModal.bank = +b.dataset.bank; saveModal.patch = null; saveModal.ack = false; drawSaveModal();
    }));
    $$('[data-pick]', overlay).forEach(b => b.addEventListener('click', () => {
      saveModal.patch = +b.dataset.pick; saveModal.ack = false; drawSaveModal();
    }));
    const ack = $('#saveAck', overlay);
    if (ack) ack.addEventListener('change', () => {
      saveModal.ack = ack.checked;
      const btn = $('#saveConfirmBtn', overlay);
      if (btn) btn.disabled = !(saveModal.patch && saveModal.ack);
    });
    const btn = $('#saveConfirmBtn', overlay);
    if (btn) btn.addEventListener('click', async () => {
      if (!saveModal || !saveModal.patch || !saveModal.ack) return;
      await performSaveSlot(btn);
    });
  }

  async function performSaveSlot(btn) {
    const bank = saveModal.bank, patch = saveModal.patch;
    const bm = bankMeta(bank);
    clearTimeout(state.pendingTimer);
    await withBusy(btn, async () => {
      try {
        if (!(await flushNow())) throw new Error('правки черновика не сохранились на сервере — запись в слот отменена');
        const res = await api(`/api/slots/${bank}/${patch}/save`, { method: 'POST', body: { confirm: true } });
        replaceSlotLocal(res.slot);
        setWorking(res.working);
        await refreshStatus();
        closeModal();
        saveModal = null;
        if (state.view === 'editor') { renderEditor(); updateEditorChrome(); } else { renderEditor(); }
        toast(`Записано в ${bm.name} · ${pad2(patch)} («${res.slot.decoded.name || 'Untitled'}»). Бэкап #${res.backup.id} сохранён, слот сверен.`, 'success', 6500);
        refreshSlots();
      } catch (err) {
        toast(err.message, 'error', 7000);
        await Promise.allSettled([refreshSlots(), refreshStatus()]);
      }
    }, `<span class="spinner"></span> Запись и проверка…`);
  }

  // -------------------------------------------------------------------------
  // Library view
  // -------------------------------------------------------------------------
  function splitTags(value) {
    return String(value || '').split(',').map(t => t.trim()).filter(Boolean);
  }

  function filteredLibraryItems() {
    let items = state.library.slice();
    if (state.libTab === 'fav') items = items.filter(i => i.favorite);
    const q = state.libSearch.trim().toLowerCase();
    if (q) {
      items = items.filter(i => {
        const hay = [i.name, i.author, i.notes, (i.tags || []).join(' '), i.decoded.summary, ...(i.decoded.enabled || []).map(e => `${e.title} ${e.type}`)].join(' ').toLowerCase();
        return q.split(/\s+/).filter(Boolean).every(part => hay.includes(part));
      });
    }
    return items;
  }

  function libraryCardHtml(i) {
    const d = i.decoded;
    const name = i.name || d.name || 'Untitled';
    const tags = (i.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('');
    const author = i.author ? esc(i.author) : 'автор не указан';
    return `<article class="lib-card ${i.favorite ? 'fav' : ''}">
      <div class="lib-top">
        <div class="lib-titles">
          <div class="lib-name" title="${esc(name)}">${esc(name)}</div>
          <div class="lib-sub">${author} · ${fmtTime(i.updated_at || i.created_at)}</div>
        </div>
        <button class="star-btn ${i.favorite ? 'on' : ''}" type="button" data-action="lib-fav" data-id="${i.id}" title="${i.favorite ? 'Убрать из избранного' : 'В избранное'}" aria-pressed="${i.favorite}">${ic('star')}</button>
      </div>
      <div class="fx-chips">${fxChipsHtml(d)}</div>
      ${i.notes ? `<div class="lib-notes">${esc(i.notes)}</div>` : ''}
      ${tags ? `<div class="tag-list">${tags}</div>` : ''}
      <div class="lib-actions">
        <button class="btn sm primary" type="button" data-action="lib-load" data-id="${i.id}">${ic('arrow')} В редактор</button>
        <span style="flex:1"></span>
        <button class="btn sm icon ghost" type="button" data-action="lib-edit" data-id="${i.id}" title="Редактировать метаданные" aria-label="Редактировать">${ic('edit')}</button>
        <a class="btn sm icon ghost" href="/api/library/${i.id}/syx" download title="Скачать .syx" aria-label="Скачать .syx">${ic('download')}</a>
        <button class="btn sm icon ghost" type="button" data-action="lib-del" data-id="${i.id}" title="Удалить из библиотеки" aria-label="Удалить из библиотеки">${ic('trash')}</button>
      </div>
    </article>`;
  }

  function libraryAreaHtml() {
    if (!state.library.length) {
      return `<div class="empty">${ic('book')}<h3>Библиотека пока пуста</h3>
        <p>Сохраняй сюда удачные черновики из редактора или импортируй готовые патчи из ME-25-Edit (<b>.m2l</b>), SysEx (<b>.syx</b>) и JSON.</p>
        <div class="view-actions">
          <button class="btn primary" type="button" data-action="import-file">${ic('import')} Импортировать файл</button>
          <button class="btn" type="button" data-action="add-lib" ${state.working ? '' : 'disabled'}>${ic('plus')} Сохранить черновик</button>
        </div>
      </div>`;
    }
    const items = filteredLibraryItems();
    if (!items.length) {
      const text = state.libTab === 'fav' && !state.libSearch.trim()
        ? 'В избранном пока нет патчей библиотеки. Отмечай нужные звёздочкой.'
        : 'Ни один патч библиотеки не подходит под запрос. Измени поиск или переключи вкладку.';
      return compactEmptyHtml('search', 'Ничего не найдено', text);
    }
    return `<div class="lib-grid">${items.map(libraryCardHtml).join('')}</div>`;
  }

  function libraryCountText() {
    const n = filteredLibraryItems().length;
    const total = state.library.length;
    return n === total ? `Патчей: ${total}` : `Показано: ${n} из ${total}`;
  }

  function renderLibrary() {
    const root = $('#view-library');
    if (!state.schema) return;
    const items = state.library;
    const has = items.length > 0;
    const favCount = items.filter(i => i.favorite).length;
    root.innerHTML = `
      <div class="view-head">
        <div>
          <h1 class="view-title">Библиотека <em>патчей</em></h1>
          <p class="view-sub">Импорт из ME-25-Edit (.m2l), SysEx (.syx) и JSON</p>
        </div>
        <div class="view-actions">
          <button class="btn primary" type="button" data-action="import-file">${ic('import')} Импортировать</button>
          <button class="btn" type="button" data-action="add-lib" ${state.working ? '' : 'disabled'} title="${state.working ? 'Сохранить текущий черновик' : 'Сначала загрузи патч в редактор'}">${ic('plus')} Из редактора</button>
          <a class="btn ${has ? '' : 'disabled'}" href="/api/library/export?format=json" download>${ic('download')} JSON</a>
          <a class="btn ${has ? '' : 'disabled'}" href="/api/library/export?format=syx" download>${ic('download')} .syx</a>
        </div>
      </div>
      <div class="tabs">
        <button class="tab ${state.libTab === 'all' ? 'active' : ''}" type="button" data-action="lib-tab" data-tab="all">Все <span class="tab-count">${items.length}</span></button>
        <button class="tab tab-fav ${state.libTab === 'fav' ? 'active' : ''}" type="button" data-action="lib-tab" data-tab="fav">${ic('star')} Избранное <span class="tab-count">${favCount}</span></button>
      </div>
      <div class="toolbar">
        <div class="input-icon">${ic('search')}<input class="input" id="libSearch" type="search" placeholder="Поиск: имя, автор, тег, эффект…" value="${esc(state.libSearch)}" autocomplete="off" spellcheck="false" aria-label="Поиск по библиотеке"></div>
        <span class="grow"></span>
        <span class="section-sub" id="libCount">${esc(libraryCountText())}</span>
      </div>
      <div id="libArea">${libraryAreaHtml()}</div>`;
  }

  function openAddLibraryModal() {
    if (!state.working) { toast('Сначала загрузи патч в редактор', 'warn'); return; }
    const defName = (state.working.name || '').trim() || 'Untitled';
    const overlay = showModal(modalShell({
      title: 'В библиотеку',
      sub: `Черновик «${esc(defName)}» сохранится в личную библиотеку ME-25 Studio`,
      body: `<div class="form-grid">
        <div class="form-field"><label for="libName">Название в библиотеке</label><input class="input" id="libName" maxlength="60" value="${esc(defName)}" autocomplete="off"></div>
        <div class="form-row">
          <div class="form-field"><label for="libAuthor">Автор</label><input class="input" id="libAuthor" maxlength="60" placeholder="например, свой ник" autocomplete="off"></div>
          <div class="form-field"><label for="libTags">Теги (через запятую)</label><input class="input" id="libTags" maxlength="160" placeholder="rock, lead, live" autocomplete="off"></div>
        </div>
        <div class="form-field"><label for="libNotes">Заметки</label><textarea class="input" id="libNotes" rows="3" maxlength="1000" placeholder="Строй, датчики, на какой гитаре звучит…"></textarea></div>
        <label class="confirm-check"><input type="checkbox" id="libFav"><span>Добавить в избранное</span></label>
      </div>`,
      foot: `<button class="btn ghost" type="button" data-close>Отмена</button>
             <button class="btn primary" type="button" id="libAddSubmit">${ic('plus')} Сохранить в библиотеку</button>`,
    }));
    const btn = $('#libAddSubmit', overlay);
    btn.addEventListener('click', async () => {
      await withBusy(btn, async () => {
        if (!(await flushNow())) { toast('Правки черновика не сохранились на сервере — патч в библиотеку не добавлен', 'error', 5000); return; }
        const body = {
          use_working: true,
          name: $('#libName', overlay).value.trim() || defName,
          author: $('#libAuthor', overlay).value.trim(),
          tags: splitTags($('#libTags', overlay).value),
          notes: $('#libNotes', overlay).value.trim(),
          favorite: $('#libFav', overlay).checked,
        };
        try {
          const res = await api('/api/library', { method: 'POST', body });
          await Promise.all([refreshLibrary(), refreshStatus()]);
          closeModal();
          toast(`Патч «${res.item.name}» добавлен в библиотеку (#${res.item.id})`, 'success', 4500);
          if (state.view === 'library') renderLibrary();
        } catch (err) {
          toast(err.message, 'error', 5000);
        }
      }, `<span class="spinner"></span> Сохранение…`);
    });
  }

  function openEditLibraryModal(id) {
    const item = state.library.find(i => i.id === id);
    if (!item) { toast('Патч библиотеки не найден', 'error'); return; }
    const overlay = showModal(modalShell({
      title: 'Редактировать патч',
      sub: `Библиотека #${item.id} · изменения метаданных и названия внутри патча`,
      body: `<div class="form-grid">
        <div class="form-field"><label for="libEditName">Название</label><input class="input" id="libEditName" maxlength="60" value="${esc(item.name)}" autocomplete="off">
          <span style="font-size:11.5px;color:var(--dim)">В патч педали попадёт название из первых 16 латинских символов.</span></div>
        <div class="form-row">
          <div class="form-field"><label for="libEditAuthor">Автор</label><input class="input" id="libEditAuthor" maxlength="60" value="${esc(item.author || '')}" autocomplete="off"></div>
          <div class="form-field"><label for="libEditTags">Теги (через запятую)</label><input class="input" id="libEditTags" maxlength="160" value="${esc((item.tags || []).join(', '))}" autocomplete="off"></div>
        </div>
        <div class="form-field"><label for="libEditNotes">Заметки</label><textarea class="input" id="libEditNotes" rows="4" maxlength="1000">${esc(item.notes || '')}</textarea></div>
        <label class="confirm-check"><input type="checkbox" id="libEditFav" ${item.favorite ? 'checked' : ''}><span>В избранном</span></label>
      </div>`,
      foot: `<button class="btn ghost" type="button" data-close>Отмена</button>
             <button class="btn primary" type="button" id="libEditSubmit">${ic('save')} Сохранить изменения</button>`,
    }));
    const btn = $('#libEditSubmit', overlay);
    btn.addEventListener('click', async () => {
      await withBusy(btn, async () => {
        const body = {
          name: $('#libEditName', overlay).value.trim() || item.name,
          author: $('#libEditAuthor', overlay).value.trim(),
          tags: splitTags($('#libEditTags', overlay).value),
          notes: $('#libEditNotes', overlay).value.trim(),
          favorite: $('#libEditFav', overlay).checked,
        };
        try {
          const res = await api(`/api/library/${id}`, { method: 'PATCH', body });
          await refreshLibrary();
          closeModal();
          toast(`Патч «${res.item.name}» обновлён`, 'success', 3200);
          if (state.view === 'library') renderLibrary();
        } catch (err) {
          toast(err.message, 'error', 5000);
        }
      }, `<span class="spinner"></span> Сохранение…`);
    });
  }

  async function loadLibraryToEditor(id, btn) {
    await withBusy(btn, async () => {
      try {
        await startWorkingLoad({ source: 'library', id, audition: true }, { checkDirty: true });
      } catch (_) { /* toast shown in startWorkingLoad */ }
    }, `<span class="spinner"></span>`);
  }

  async function toggleLibraryFavorite(id) {
    const item = state.library.find(i => i.id === id);
    if (!item) return;
    try {
      await api(`/api/library/${id}`, { method: 'PATCH', body: { favorite: !item.favorite } });
      await refreshLibrary();
      if (state.view === 'library') renderLibrary();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function deleteLibraryItem(id) {
    const item = state.library.find(i => i.id === id);
    if (!item) return;
    askConfirm({
      title: 'Удалить патч из библиотеки?',
      sub: `«${esc(item.name)}» · библиотека #${item.id}`,
      body: `<p>Патч будет удалён из личной библиотеки ME-25 Studio. Это не затрагивает слоты и снимки памяти педали.</p>`,
      confirmLabel: 'Удалить из библиотеки',
      danger: true,
      onConfirm: async () => {
        await api(`/api/library/${id}`, { method: 'DELETE' });
        await Promise.all([refreshLibrary(), refreshStatus()]);
        closeModal();
        toast(`Патч «${item.name}» удалён из библиотеки`, 'info', 3200);
        if (state.view === 'library') renderLibrary();
      },
    });
  }

  function readFileBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const s = String(reader.result || '');
        const idx = s.indexOf(',');
        resolve(idx >= 0 ? s.slice(idx + 1) : '');
      };
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.readAsDataURL(file);
    });
  }

  async function handleImportFile(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('Файл слишком большой (максимум 8 МБ)', 'error'); return; }
    try {
      toast(`Импорт «${file.name}»…`, 'info', 2200);
      const b64 = await readFileBase64(file);
      const res = await api('/api/library/import', { method: 'POST', body: { filename: file.name, content_base64: b64 } });
      await Promise.all([refreshLibrary(), refreshStatus()]);
      const preview = res.added.slice(0, 3).map(x => `«${x.name}»`).join(', ');
      toast(`Импорт «${file.name}»: добавлено ${res.count} (${preview}${res.count > 3 ? '…' : ''})`, 'success', 6000);
      if (state.view === 'library') { state.libTab = 'all'; state.libSearch = ''; renderLibrary(); }
    } catch (err) {
      toast(`Импорт не удался: ${err.message}`, 'error', 6500);
    }
  }

  function bindLibraryEvents(root) {
    root.addEventListener('click', async (e) => {
      if (e.target.closest('a[href]')) return;
      const el = e.target.closest('[data-action]');
      if (!el || !root.contains(el)) return;
      const action = el.dataset.action;
      if (action === 'import-file') { $('#fileImport').click(); return; }
      if (action === 'add-lib') { openAddLibraryModal(); return; }
      if (action === 'lib-tab') { state.libTab = el.dataset.tab; renderLibrary(); return; }
      const id = +el.dataset.id;
      if (action === 'lib-load') { loadLibraryToEditor(id, el); return; }
      if (action === 'lib-fav') { toggleLibraryFavorite(id); return; }
      if (action === 'lib-edit') { openEditLibraryModal(id); return; }
      if (action === 'lib-del') { deleteLibraryItem(id); return; }
    });
    root.addEventListener('input', (e) => {
      if (e.target.id !== 'libSearch') return;
      state.libSearch = e.target.value;
      const area = $('#libArea');
      if (area) area.innerHTML = libraryAreaHtml();
      const cnt = $('#libCount');
      if (cnt) cnt.textContent = libraryCountText();
    });
  }

  function bindFileImport() {
    $('#fileImport').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) handleImportFile(file);
    });
  }

  VIEW_RENDERERS.library = renderLibrary;

  // -------------------------------------------------------------------------
  // Backups & snapshots view
  // -------------------------------------------------------------------------
  function renderBackups() {
    const root = $('#view-backups');
    if (!state.schema) return;
    const snaps = state.snapshots;
    const backups = state.backups;
    const canSnapshot = !state.scanning;
    const snapRows = snaps.length ? snaps.map(s => `
      <div class="snap-row">
        <div class="snap-icon">${ic('camera')}</div>
        <div class="snap-main">
          <div class="snap-label">${esc(s.label)}</div>
          ${s.note ? `<div class="snap-note">${esc(s.note)}</div>` : ''}
          <div class="snap-meta">#${s.id} · <b>${s.count} слотов</b> · ${fmtTime(s.created_at)}${s.path ? ' · .syx на диске' : ''}</div>
        </div>
        <div class="snap-actions">
          <button class="btn sm" type="button" data-action="snap-view" data-id="${s.id}">${ic('list')} Состав</button>
          <button class="btn sm" type="button" data-action="snap-restore" data-id="${s.id}">${ic('undo')} Восстановить</button>
          <a class="btn sm icon ghost" href="/api/snapshots/${s.id}/export?format=syx" download title="Скачать снимок .syx" aria-label="Скачать .syx">${ic('download')}</a>
          <a class="btn sm icon ghost" href="/api/snapshots/${s.id}/export?format=json" download title="Скачать снимок JSON" aria-label="Скачать JSON">${ic('export')}</a>
          <button class="btn sm icon ghost" type="button" data-action="snap-delete" data-id="${s.id}" title="Удалить снимок" aria-label="Удалить снимок">${ic('trash')}</button>
        </div>
      </div>`).join('') : compactEmptyHtml('camera', 'Снимков памяти пока нет', 'Сними первый снимок кнопкой выше или дождись автобэкапа после первой синхронизации.');

    const backupRows = backups.length ? backups.map(b => `
      <div class="snap-row">
        <div class="snap-icon bk">${ic('shield')}</div>
        <div class="snap-main">
          <div class="snap-label">${pad2(b.bank)} · ${pad2(b.patch)} — «${esc(b.name || 'Untitled')}»</div>
          <div class="snap-note">${esc(b.reason || 'бэкап слота')}</div>
          <div class="snap-meta">Бэкап #${b.id} · ${fmtTime(b.created_at)}</div>
        </div>
        <div class="snap-actions">
          <button class="btn sm" type="button" data-action="backup-load" data-id="${b.id}">${ic('arrow')} В редактор</button>
          <button class="btn sm" type="button" data-action="backup-restore" data-id="${b.id}">${ic('undo')} Восстановить</button>
          <a class="btn sm icon ghost" href="/api/backups/${b.id}/syx" download title="Скачать .syx" aria-label="Скачать .syx">${ic('download')}</a>
        </div>
      </div>`).join('') : compactEmptyHtml('shield', 'Точечных бэкапов пока нет', 'Они создаются автоматически перед каждой записью в слот педали, а также вручную кнопкой со щитом на карточке патча.');

    root.innerHTML = `
      <div class="view-head">
        <div>
          <h1 class="view-title">Бэкапы <em>и снимки</em></h1>
          <p class="view-sub">Снимок хранит все 60 патчей USER. Перед записью отдельного слота сохраняется его копия.</p>
        </div>
        <div class="view-actions">
          <button class="btn" type="button" data-action="refresh-backups">${ic('refresh')} Обновить список</button>
        </div>
      </div>
      <div class="panel">
        <div class="snap-create">
          <div class="form-field" style="flex:1.1;min-width:220px">
            <label for="snapLabel">Название снимка</label>
            <input class="input" id="snapLabel" maxlength="80" placeholder="Например: перед концертом" autocomplete="off" ${state.scanning ? 'disabled' : ''}>
          </div>
          <div class="form-field" style="flex:1.5;min-width:220px">
            <label for="snapNote">Заметка</label>
            <input class="input" id="snapNote" maxlength="200" placeholder="Что важно помнить об этой версии памяти" autocomplete="off" ${state.scanning ? 'disabled' : ''}>
          </div>
          <button class="btn primary" type="button" data-action="make-snapshot" ${canSnapshot ? '' : 'disabled'}>${ic('camera')} Снять снимок с педали</button>
        </div>
        <p class="section-sub" style="margin:11px 2px 0">${state.scanning
          ? 'Идёт синхронизация слотов — снимок можно будет снять сразу после неё.'
          : 'Читает 60 слотов USER 01–06 с педали (~4–5 с) и сохраняет полную копию памяти. Заливка снимка обратно всегда начинается со страховочного снимка текущего состояния.'}</p>
      </div>

      <div class="section-head">
        <h2 class="section-title">Снимки памяти</h2>
        <span class="section-sub">${snaps.length ? `${snaps.length} шт. · USER 01–06` : 'пока нет'} · при первом запуске создаётся автоматически</span>
      </div>
      <div class="snap-list">${snapRows}</div>

      <div class="section-head">
        <h2 class="section-title">Точечные бэкапы слотов</h2>
        <span class="section-sub">${backups.length ? `${backups.length} шт. · последние ${Math.min(backups.length, 100)}` : 'пока нет'}</span>
      </div>
      <div class="bk-list">${backupRows}</div>`;
  }

  async function createSnapshot(btn) {
    if (state.scanning) { toast('Идёт синхронизация — дождись её завершения', 'warn'); return; }
    const label = ($('#snapLabel') || {}).value ? $('#snapLabel').value.trim() : '';
    const note = ($('#snapNote') || {}).value ? $('#snapNote').value.trim() : '';
    await withBusy(btn, async () => {
      try {
        toast('Снимаю снимок памяти USER 01–06 с педали…', 'info', 3200);
        const res = await api('/api/snapshots', { method: 'POST', body: { label, note } });
        await Promise.all([refreshSnapshots(), refreshStatus()]);
        if (state.view === 'backups') renderBackups();
        toast(`Снимок #${res.snapshot.id} «${res.snapshot.label}» создан: ${res.snapshot.count} слотов`, 'success', 5000);
      } catch (err) {
        toast(err.message, 'error', 6000);
      }
    }, `<span class="spinner"></span> Читаю педаль… (~5 с)`);
  }

  async function viewSnapshot(id, btn) {
    await withBusy(btn, async () => {
      try {
        const data = await api(`/api/snapshots/${id}`);
        const snap = data.snapshot;
        const banks = {};
        for (const s of snap.slots) { (banks[s.bank] = banks[s.bank] || []).push(s); }
        const body = Object.keys(banks).sort((a, b) => a - b).map(bank => {
          const bm = bankMeta(+bank);
          const rows = banks[bank].sort((a, b) => a.patch - b.patch).map(s => {
            const d = s.decoded;
            const chips = d.enabled.length
              ? d.enabled.slice(0, 3).map(fx => `<span class="fx-chip" style="--c:${fx.accent}" title="${esc(fx.title)} · ${esc(fx.type)}"><i></i>${esc(fx.title)}</span>`).join('') + (d.enabled.length > 3 ? `<span class="pick-tag">+${d.enabled.length - 3}</span>` : '')
              : '<span class="fx-chip bypass">Dry bypass</span>';
            return `<div class="snap-slot-row">
              <span class="pick-num">${pad2(s.patch)}</span>
              <span class="slot-nm" title="${esc(d.name)}">${esc(d.name || 'Untitled')}</span>
              <span class="fx-chips" style="min-height:0">${chips}</span>
              <button class="btn sm" type="button" data-load-snap="${s.bank}:${s.patch}">${ic('arrow')} В редактор</button>
            </div>`;
          }).join('');
          return `<div class="snap-bank-head">${esc(bm.name)}</div>${rows}`;
        }).join('');
        const overlay = showModal(modalShell({
          title: esc(snap.label),
          sub: `Снимок #${snap.id} · ${snap.count} слотов · ${fmtTime(snap.created_at)}${snap.note ? ` · ${esc(snap.note)}` : ''}`,
          body: body || '<p>В снимке нет слотов.</p>',
          foot: `<button class="btn ghost" type="button" data-close>Закрыть</button>
                 <button class="btn" type="button" id="snapViewRestore">${ic('undo')} Восстановить снимок</button>`,
        }), { wide: true });
        $$('[data-load-snap]', overlay).forEach(b => b.addEventListener('click', () => {
          const [bank, patch] = b.dataset.loadSnap.split(':').map(Number);
          loadSnapshotSlot(snap.id, bank, patch, b);
        }));
        $('#snapViewRestore', overlay).addEventListener('click', () => {
          closeModal();
          confirmRestoreSnapshot(snap.id);
        });
      } catch (err) {
        toast(err.message, 'error', 5000);
      }
    }, `<span class="spinner"></span>`);
  }

  async function loadSnapshotSlot(snapId, bank, patch, btn) {
    await withBusy(btn, async () => {
      try {
        await startWorkingLoad({ source: 'snapshot', snapshot_id: snapId, bank, patch, audition: true }, { checkDirty: true });
        if (state.view === 'editor') closeModal();
      } catch (_) { /* toast shown in startWorkingLoad */ }
    }, `<span class="spinner"></span>`);
  }

  function confirmRestoreSnapshot(id) {
    const snap = state.snapshots.find(s => s.id === id);
    const label = snap ? snap.label : `#${id}`;
    askConfirm({
      title: 'Восстановить снимок памяти?',
      sub: `«${esc(label)}»${snap ? ` · ${snap.count} слотов` : ''}`,
      body: `<p>Все слоты <b>USER 01–06</b> будут перезаписаны содержимым снимка. Банки Sound Library (7–12) не затрагиваются.</p>
        <div class="modal-warn"><b>Перед восстановлением</b> автоматически создаётся страховочный снимок текущей памяти педали. Затем каждый слот записывается и сверяется чтением. Не выключай педаль во время процесса (~10–15 с).</div>`,
      confirmLabel: 'Восстановить USER 01–06',
      danger: true,
      onConfirm: async () => {
        const res = await api(`/api/snapshots/${id}/restore`, { method: 'POST', body: { confirm: true } });
        await Promise.allSettled([refreshSlots(), refreshSnapshots(), refreshStatus()]);
        closeModal();
        if (state.view === 'backups') renderBackups();
        if (res.errors && res.errors.length) {
          toast(`Восстановлено ${res.restored} слотов, ошибок: ${res.errors.length}. Страховочный снимок #${res.safety_snapshot.id}. Подробности — в консоли браузера.`, 'warn', 8000);
          console.warn('Snapshot restore errors:', res.errors);
        } else {
          toast(`Снимок восстановлен: ${res.restored} слотов, все сверены чтением. Страховочный снимок #${res.safety_snapshot.id}.`, 'success', 7000);
        }
      },
    });
  }

  function deleteSnapshot(id) {
    const snap = state.snapshots.find(s => s.id === id);
    askConfirm({
      title: 'Удалить снимок памяти?',
      sub: snap ? `«${esc(snap.label)}» · #${snap.id}` : `#${id}`,
      body: `<p>Снимок будет удалён из базы и вместе с .syx-файлом в <span style="font-family:var(--font-mono)">data/snapshots/</span>. Слоты педали это не затронет.</p>`,
      confirmLabel: 'Удалить снимок',
      danger: true,
      onConfirm: async () => {
        await api(`/api/snapshots/${id}`, { method: 'DELETE' });
        await Promise.all([refreshSnapshots(), refreshStatus()]);
        closeModal();
        if (state.view === 'backups') renderBackups();
        toast('Снимок удалён', 'info', 2800);
      },
    });
  }

  async function loadBackupToEditor(id, btn) {
    await withBusy(btn, async () => {
      try {
        await startWorkingLoad({ source: 'backup', id, audition: true }, { checkDirty: true });
      } catch (_) { /* toast shown in startWorkingLoad */ }
    }, `<span class="spinner"></span>`);
  }

  function confirmRestoreBackup(id) {
    const b = state.backups.find(x => x.id === id);
    if (!b) return;
    askConfirm({
      title: 'Восстановить слот из бэкапа?',
      sub: `USER ${pad2(b.bank)} · ${pad2(b.patch)} — «${esc(b.name || 'Untitled')}»`,
      body: `<p>Слот <b>USER ${pad2(b.bank)} · ${pad2(b.patch)}</b> будет перезаписан содержимым бэкапа #${b.id} от ${fmtTime(b.created_at)}.</p>
        <div class="modal-warn"><b>Сначала — страховка:</b> текущее содержимое слота автоматически сохранится в новый бэкап. После записи слот будет прочитан обратно и сверен; при несовпадении запись попадёт в журнал.</div>`,
      confirmLabel: 'Восстановить слот',
      danger: true,
      onConfirm: async () => {
        const res = await api(`/api/backups/${id}/restore`, { method: 'POST', body: { confirm: true } });
        await Promise.allSettled([refreshSlots(), refreshBackups(), refreshStatus()]);
        closeModal();
        if (state.view === 'backups') renderBackups();
        toast(`Слот USER ${pad2(b.bank)} · ${pad2(b.patch)} восстановлен из бэкапа #${b.id} и сверен. Страховочный бэкап #${res.safety_backup.id}.`, 'success', 6500);
      },
    });
  }

  function bindBackupsEvents(root) {
    root.addEventListener('click', async (e) => {
      if (e.target.closest('a[href]')) return;
      const el = e.target.closest('[data-action]');
      if (!el || !root.contains(el)) return;
      const action = el.dataset.action;
      const id = +el.dataset.id;
      if (action === 'make-snapshot') { createSnapshot(el); return; }
      if (action === 'refresh-backups') {
        await withBusy(el, async () => {
          await Promise.all([refreshSnapshots(), refreshBackups(), refreshStatus(), refreshSlots()]);
          if (state.view === 'backups') renderBackups();
          toast('Списки обновлены', 'info', 2200);
        }, `<span class="spinner"></span> Обновляю…`);
        return;
      }
      if (action === 'snap-view') { viewSnapshot(id, el); return; }
      if (action === 'snap-restore') { confirmRestoreSnapshot(id); return; }
      if (action === 'snap-delete') { deleteSnapshot(id); return; }
      if (action === 'backup-load') { loadBackupToEditor(id, el); return; }
      if (action === 'backup-restore') { confirmRestoreBackup(id); return; }
    });
  }

  VIEW_RENDERERS.backups = renderBackups;

  // -------------------------------------------------------------------------
  // Log view
  // -------------------------------------------------------------------------
  function fmtLogTime(ts) {
    const d = new Date(ts * 1000);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString('ru-RU', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return sameDay ? time : `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)} ${time.slice(0, 5)}`;
  }

  function logRowsHtml() {
    if (!state.logs.length) {
      return `<div class="empty compact" style="border:0">${ic('terminal')}<h3>Журнал пока пуст</h3><p>Здесь появятся операции чтения и записи SysEx, сохранения слотов, снимки памяти и импорт.</p></div>`;
    }
    return state.logs.map(l => {
      const dir = ['tx', 'rx', 'op'].includes(l.direction) ? l.direction : 'op';
      const label = dir === 'op' ? 'OP' : dir.toUpperCase();
      return `<div class="log-row">
        <span class="log-time">${fmtLogTime(l.ts)}</span>
        <span class="log-dir ${dir}">${label}</span>
        <div><div class="log-summary">${esc(l.summary)}</div>${l.hex ? `<span class="log-hex">${esc(l.hex)}</span>` : ''}</div>
      </div>`;
    }).join('');
  }

  function renderLogsView() {
    const root = $('#view-log');
    root.innerHTML = `
      <div class="view-head">
        <div>
          <h1 class="view-title">Журнал <em>SysEx</em></h1>
          <p class="view-sub">TX — отправлено на ME-25, RX — получено, OP — операции редактора</p>
        </div>
        <div class="view-actions">
          <button class="live-toggle ${state.logAuto ? 'on' : ''}" type="button" data-action="log-auto" role="switch" aria-checked="${state.logAuto}"><span class="live-led"></span>АВТООБНОВЛЕНИЕ</button>
          <button class="btn" type="button" data-action="log-refresh">${ic('refresh')} Обновить</button>
        </div>
      </div>
      <div class="log-scroll" id="logScroll"><div class="log-list" id="logList">${logRowsHtml()}</div></div>`;
    if (state.logAuto) scrollLogsBottom();
  }

  function scrollLogsBottom() {
    const sc = $('#logScroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }

  function stopLogPolling() {
    if (state.logTimer) { clearInterval(state.logTimer); state.logTimer = null; }
  }

  function startLogPolling() {
    stopLogPolling();
    if (state.logAuto) state.logTimer = setInterval(() => { pollLogs(); }, 2500);
  }

  async function loadLogsInitial(showToast = false) {
    try {
      const data = await api('/api/logs?after=0&limit=150');
      state.logs = data.logs || [];
      state.logAfter = data.last_id || 0;
      if (state.view === 'log') renderLogsView();
      if (showToast) toast('Журнал обновлён', 'info', 1800);
    } catch (err) {
      toast(`Не удалось загрузить журнал: ${err.message}`, 'error');
    }
  }

  async function pollLogs() {
    if (state.logBusy || !state.logAuto || state.view !== 'log') return;
    state.logBusy = true;
    try {
      const data = await api(`/api/logs?after=${state.logAfter}&limit=120`);
      const fresh = data.logs || [];
      if (fresh.length) {
        state.logs.push(...fresh);
        if (state.logs.length > 400) state.logs = state.logs.slice(-400);
        state.logAfter = data.last_id || fresh[fresh.length - 1].id;
        if (state.view === 'log') renderLogsView();
      }
    } catch (_) { /* silent: polling retries */ }
    finally { state.logBusy = false; }
  }

  async function startLogView() {
    await loadLogsInitial(false);
    if (state.view === 'log') {
      renderLogsView();
      startLogPolling();
    }
  }

  function bindLogsEvents(root) {
    root.addEventListener('click', async (e) => {
      const el = e.target.closest('[data-action]');
      if (!el || !root.contains(el)) return;
      const action = el.dataset.action;
      if (action === 'log-auto') {
        state.logAuto = !state.logAuto;
        if (state.logAuto) { startLogPolling(); pollLogs(); toast('Автообновление журнала включено', 'info', 1800); }
        else { stopLogPolling(); toast('Автообновление журнала выключено', 'info', 1800); }
        renderLogsView();
        return;
      }
      if (action === 'log-refresh') {
        await withBusy(el, async () => { await loadLogsInitial(true); }, `<span class="spinner"></span> Обновляю…`);
      }
    });
  }

  VIEW_RENDERERS.log = renderLogsView;

  // -------------------------------------------------------------------------
  // Boot & static bindings
  // -------------------------------------------------------------------------
  function bindStaticEvents() {
    const pull = document.createElement('button');
    pull.id = 'pullTemp';
    pull.className = 'btn sm';
    pull.textContent = 'Прочитать TEMP';
    pull.onclick = () => withBusy(pull, () => startWorkingLoad({source:'temp', audition:false}, {checkDirty:true})).catch(() => {});
    $('#btnReconnect').after(pull);
    $$('.nav-item').forEach(btn => btn.addEventListener('click', () => go(btn.dataset.view)));
    const rec = $('#btnReconnect');
    if (rec) rec.addEventListener('click', () => reconnectDevice(rec));
    bindEditorEvents();
    bindPatchesEvents($('#view-patches'));
    bindLibraryEvents($('#view-library'));
    bindBackupsEvents($('#view-backups'));
    bindLogsEvents($('#view-log'));
    bindFileImport();
  }

  async function afterBootSync() {
    try {
      if (!state.status || !state.status.connected) return;
      if (state.slots.length < 120) {
        toast('Первый запуск: читаю все 120 слотов с педали…', 'info', 4000);
        await startSync(false, true);
      } else {
        await ensureFirstSnapshot();
      }
    } catch (_) { /* handled with toasts inside */ }
  }

  async function boot() {
    bindStaticEvents();
    try {
      state.schema = await api('/api/schema');
    } catch (err) {
      $('#view-editor').innerHTML = `<div class="empty editor-empty">${ic('info')}<h3>Сервер не отвечает</h3><p>${esc(err.message)}</p></div>`;
      return;
    }
    await Promise.allSettled([refreshSlots(), refreshLibrary(), refreshSnapshots(), refreshBackups(), refreshWorking()]);
    await refreshStatus(true);
    state.booted = true;
    const initial = (location.hash || '').replace(/^#/, '');
    go(VIEWS.includes(initial) ? initial : 'editor');
    window.addEventListener('hashchange', () => {
      const v = (location.hash || '').replace(/^#/, '');
      if (VIEWS.includes(v) && v !== state.view) go(v);
    });
    setInterval(() => { if (!document.hidden) refreshStatus(false); }, 14000);
    afterBootSync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
