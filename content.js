/* TeX Lift - content script.
 * Finds formulas rendered by KaTeX and MathJax inside the current selection,
 * restores original LaTeX where possible, and copies one formula per line.
 */
(() => {
  'use strict';

  if (window.__texliftContent) return;
  window.__texliftContent = true;

  const BASE_MATH_SELECTORS = [
    '.katex',
    'mjx-container',
    'span.MathJax[id$="-Frame"]',
    'script[type="math/tex"]',
    'script[type="math/tex; mode=display"]',
    'math',
    '[data-tex]',
    '[data-latex]',
    '[data-original-tex]',
    '[data-math]'
  ];

  const TEX_ATTR = 'data-texlift-tex';
  const DISPLAY_ATTR = 'data-texlift-display';
  const SOURCE_ATTRS = ['data-tex', 'data-latex', 'data-original-tex', 'data-math'];
  const DEFAULT_SETTINGS = {
    delimiterEnabled: false,
    delimiterStyle: 'paren'
  };
  const ADAPTERS = Array.isArray(globalThis.TeXLiftAdapters)
    ? globalThis.TeXLiftAdapters
    : [];
  const HELPERS = {
    annotationTex,
    attributeTex,
    isDisplayMath,
    normalizeTex
  };

  let settings = { ...DEFAULT_SETTINGS };
  let lastResult = null;
  let toastTimer = 0;
  let selectionTimer = 0;

  try {
    chrome.storage.local.get('texliftSettings', (res) => {
      if (res?.texliftSettings) {
        settings = normalizeSettings(res.texliftSettings);
      }
    });
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.texliftSettings?.newValue) {
        settings = normalizeSettings(changes.texliftSettings.newValue);
      }
    });
  } catch {
    // Storage is unavailable in some extension-restricted contexts.
  }

  function normalizeSettings(value = {}) {
    const next = { ...DEFAULT_SETTINGS, ...value };

    if (value.delimiter === 'none') {
      next.delimiterEnabled = false;
    } else if (value.delimiter === 'dollar' || value.delimiter === 'paren') {
      next.delimiterEnabled = value.delimiterEnabled ?? true;
      next.delimiterStyle = value.delimiter;
    }

    if (value.delimiterEnabled === false) {
      next.delimiterEnabled = false;
    }
    if (value.delimiterStyle === 'dollar' || value.delimiterStyle === 'paren') {
      next.delimiterStyle = value.delimiterStyle;
    }

    return next;
  }

  function normalizeTex(tex) {
    return tex.replace(/\s+/g, ' ').trim();
  }

  function annotationTex(root) {
    const value = root.querySelector('annotation[encoding="application/x-tex"]')?.textContent ?? null;
    return value != null && value.trim() ? value : null;
  }

  function attributeTex(el) {
    for (const attr of SOURCE_ATTRS) {
      const value = el.getAttribute(attr);
      if (value) return value;
    }
    return null;
  }

  function isDisplayMath(el) {
    return Boolean(
      el.closest('.katex-display') ||
      el.closest('.math-block, .math-display, .qwen-markdown-latex') ||
      el.closest('mjx-container[display], mjx-container[display="true"]') ||
      el.classList?.contains('math-block') ||
      el.classList?.contains('math-display') ||
      el.getAttribute(DISPLAY_ATTR) === '1' ||
      el.getAttribute('display') === 'block' ||
      el.getAttribute('data-display') === 'true' ||
      el.getAttribute('data-display') === '1'
    );
  }

  function canonicalMathElement(el) {
    for (const adapter of activeAdapters()) {
      const canonical = adapter.canonicalElement?.(el, HELPERS);
      if (canonical) return canonical;
    }

    if (el.tagName === 'SCRIPT') return el;
    if (el.id?.endsWith('-Frame')) {
      return document.getElementById(el.id.slice(0, -'-Frame'.length)) ?? el;
    }
    return el.closest('[data-tex], [data-latex], [data-original-tex], [data-math]') ??
      el.closest('.katex') ??
      el.closest('mjx-container') ??
      el;
  }

  function activeAdapters() {
    return ADAPTERS.filter((adapter) => {
      try {
        return !adapter.matches || adapter.matches(location);
      } catch {
        return false;
      }
    });
  }

  function mathSelector() {
    const selectors = [...BASE_MATH_SELECTORS];
    for (const adapter of activeAdapters()) {
      if (Array.isArray(adapter.selectors)) selectors.push(...adapter.selectors);
    }
    return selectors.join(',');
  }

  function resolveByAdapter(el) {
    for (const adapter of activeAdapters()) {
      const result = adapter.resolveFormula?.(el, HELPERS);
      if (result) return result;
    }
    return null;
  }

  function resolveFormula(el) {
    const adapterResult = resolveByAdapter(el);
    if (adapterResult) return adapterResult;

    const tag = el.tagName.toLowerCase();

    if (tag === 'script') {
      return {
        tex: el.textContent,
        display: (el.getAttribute('type') || '').includes('mode=display'),
        engine: 'mathjax2',
        provider: 'generic',
        ok: true
      };
    }

    if (el.id && el.id.endsWith('-Frame')) {
      const source = document.getElementById(el.id.slice(0, -'-Frame'.length));
      if (source) {
        return {
          tex: source.textContent,
          display: (source.getAttribute('type') || '').includes('mode=display'),
          engine: 'mathjax2',
          provider: 'generic',
          ok: true
        };
      }
    }

    if (el.classList.contains('katex')) {
      const display = isDisplayMath(el);
      const error = el.querySelector('.katex-error');
      const tex = error ? error.textContent : annotationTex(el);

      return tex != null
        ? { tex, display, engine: 'katex', provider: 'generic', ok: true }
        : {
            tex: null,
            display,
            engine: 'katex',
            provider: 'generic',
            ok: false,
            reason: 'KaTeX output:"html" など、MathML annotation がありません'
          };
    }

    if (tag === 'mjx-container') {
      const display = isDisplayMath(el);
      const tex = el.getAttribute(TEX_ATTR) ?? annotationTex(el);

      return tex != null
        ? { tex, display, engine: 'mathjax3', provider: 'generic', ok: true }
        : {
            tex: null,
            display,
            engine: 'mathjax3',
            provider: 'generic',
            ok: false,
            reason: 'MathJax の内部TeXまたは assistive MathML が見つかりません'
          };
    }

    if (tag === 'math') {
      const display = isDisplayMath(el);
      const tex = annotationTex(el);
      const engine = el.closest('.katex')
        ? 'katex'
        : el.closest('mjx-container')
          ? 'mathjax3'
          : 'mathml';

      return tex != null
        ? { tex, display, engine, provider: 'generic', ok: true }
        : {
            tex: null,
            display,
            engine,
            provider: 'generic',
            ok: false,
            reason: 'MathML annotation がありません'
          };
    }

    const texFromAttr = attributeTex(el);
    if (texFromAttr != null) {
      return {
        tex: texFromAttr,
        display: isDisplayMath(el),
        engine: 'attribute',
        provider: 'generic',
        ok: true
      };
    }

    return {
      tex: null,
      display: false,
      engine: 'unknown',
      provider: 'generic',
      ok: false,
      reason: '未対応の数式要素です'
    };
  }

  function sortByDocumentOrder(records) {
    return records.sort((a, b) => {
      if (a.anchor === b.anchor) return 0;
      return a.anchor.compareDocumentPosition(b.anchor) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1;
    });
  }

  function collectFromRange(range) {
    document.dispatchEvent(new CustomEvent('texlift:stamp'));

    const seen = new Set();
    const records = [];

    for (const el of document.querySelectorAll(mathSelector())) {
      if (el.tagName === 'SCRIPT') {
        const frame = el.id ? document.getElementById(`${el.id}-Frame`) : null;
        if (frame && range.intersectsNode(frame)) continue;
      }

      if (!range.intersectsNode(el)) continue;

      const key = canonicalMathElement(el);

      if (seen.has(key)) continue;
      seen.add(key);

      const info = resolveFormula(el);
      if (info.ignore) continue;
      if (!info.ok && !el.textContent.trim()) continue;
      records.push({
        anchor: el,
        tex: info.tex != null ? normalizeTex(info.tex) : null,
        display: info.display,
        engine: info.engine,
        provider: info.provider ?? 'generic',
        approximate: Boolean(info.approximate),
        ok: info.ok,
        reason: info.reason
      });
    }

    const sorted = sortByDocumentOrder(records);
    if (sorted.some((item) => item.ok)) return sorted;

    const textItems = collectDelimitedTexFromSelection();
    return textItems.length ? textItems : sorted;
  }

  function collectDelimitedTexFromSelection() {
    const selection = window.getSelection?.();
    const text = selection?.toString() ?? '';
    if (!text.trim()) return [];

    const records = [];
    const patterns = [
      { re: /\$\$([\s\S]+?)\$\$/g, display: true },
      { re: /\\\[([\s\S]+?)\\\]/g, display: true },
      { re: /\\\(([\s\S]+?)\\\)/g, display: false },
      { re: /(?<!\\)\$(?!\s|\$)([\s\S]+?)(?<!\\)\$/g, display: false }
    ];

    for (const { re, display } of patterns) {
      for (const match of text.matchAll(re)) {
        const tex = normalizeTex(match[1] ?? '');
        if (!tex) continue;
        records.push({
          anchor: document.body,
          index: match.index ?? Number.MAX_SAFE_INTEGER,
          tex,
          display,
          engine: 'text',
          provider: 'generic',
          ok: true
        });
      }
    }

    const unique = new Map();
    for (const record of records.sort((a, b) => a.index - b.index)) {
      const key = `${record.display ? 'd' : 'i'}:${record.tex}`;
      if (!unique.has(key)) unique.set(key, record);
    }

    return Array.from(unique.values());
  }

  function withDelimiter(item) {
    if (!settings.delimiterEnabled) return item.tex;
    if (settings.delimiterStyle === 'dollar') {
      return item.display ? `$$${item.tex}$$` : `$${item.tex}$`;
    }
    if (settings.delimiterStyle === 'paren') {
      return item.display ? `\\[${item.tex}\\]` : `\\(${item.tex}\\)`;
    }
    return item.tex;
  }

  function buildOutput(items) {
    return items.filter((item) => item.ok).map(withDelimiter).join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back for older or less secure pages.
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
      document.documentElement.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }

  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'closed' });

  shadow.innerHTML = `
    <style>
      :host{ all:initial; }
      *{ box-sizing:border-box; }
      #btn{
        position:fixed; z-index:2147483647; display:none; align-items:center; gap:8px;
        padding:8px 14px 8px 11px; border-radius:999px; cursor:pointer;
        color:#f2f6ee; background:#1f3a30;
        border:1px solid rgba(242,246,238,.75);
        box-shadow:0 8px 24px rgba(8,22,15,.38);
        font:600 12.5px/1 "Yu Gothic UI","Hiragino Kaku Gothic ProN",system-ui,sans-serif;
        letter-spacing:0; white-space:nowrap;
        transition:transform .16s ease, background .16s ease, box-shadow .16s ease;
      }
      #btn.on{ display:flex; animation:tl-pop .18s ease both; }
      #btn:hover{ transform:translateY(-2px); background:#2a5143; }
      #btn:active{ transform:translateY(0) scale(.98); }
      #btn .sig{ font-family:Georgia,"Times New Roman",serif; font-style:italic;
        font-size:16px; line-height:0; color:#ffd45e; }
      #btn .n{ color:#ffd45e; font-weight:800; }
      #toast{
        position:fixed; z-index:2147483647; left:50%; bottom:26px;
        transform:translateX(-50%); display:none;
        padding:9px 16px; border-radius:8px;
        color:#f2f6ee; background:#1f3a30;
        border:1px solid rgba(242,246,238,.55);
        box-shadow:0 8px 22px rgba(8,22,15,.4);
        font:600 12.5px/1.4 "Yu Gothic UI","Hiragino Kaku Gothic ProN",system-ui,sans-serif;
      }
      #toast.on{ display:block; animation:tl-rise .22s ease both; }
      #toast.err{ border-color:#ff9eb3; color:#ffdbe4; }
      #toast .sig{ font-family:Georgia,serif; font-style:italic; color:#ffd45e; margin-right:6px; }
      @keyframes tl-pop{ from{ opacity:0; transform:translateY(4px) scale(.94);} to{ opacity:1; transform:none;} }
      @keyframes tl-rise{ from{ opacity:0; transform:translate(-50%,8px);} to{ opacity:1; transform:translate(-50%,0);} }
      @media (prefers-reduced-motion:reduce){ *{ animation:none!important; transition:none!important; } }
    </style>
    <button id="btn" type="button"><span class="sig">Σ</span><span class="label"></span></button>
    <div id="toast" role="status"></div>`;

  (document.body ?? document.documentElement).appendChild(host);

  const btn = shadow.getElementById('btn');
  const btnLabel = shadow.querySelector('#btn .label');
  const toast = shadow.getElementById('toast');

  function showToast(message, isError = false) {
    toast.replaceChildren();

    const sig = document.createElement('span');
    sig.className = 'sig';
    sig.textContent = '∮';
    toast.append(sig, message);

    toast.classList.toggle('err', isError);
    toast.classList.remove('on');
    void toast.offsetWidth;
    toast.classList.add('on');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), 2200);
  }

  function hideBtn() {
    btn.classList.remove('on');
  }

  function currentRange() {
    const selection = window.getSelection?.();
    return selection && !selection.isCollapsed && selection.rangeCount
      ? selection.getRangeAt(0)
      : null;
  }

  function placeBtn(range, stats) {
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return hideBtn();

    btnLabel.replaceChildren();
    btnLabel.append(stats.ok ? 'LaTeXコピー · ' : '復元不可 · ');

    const n = document.createElement('span');
    n.className = 'n';
    n.textContent = stats.ok ? String(stats.ok) : String(stats.total);
    btnLabel.append(n, stats.failed && stats.ok ? ` / ${stats.total} 式` : ' 式');

    btn.classList.add('on');

    const buttonWidth = btn.offsetWidth;
    const buttonHeight = btn.offsetHeight;
    const x = Math.min(
      Math.max(8, rect.left + rect.width / 2 - buttonWidth / 2),
      innerWidth - buttonWidth - 8
    );
    let y = rect.bottom + 10;
    if (y + buttonHeight > innerHeight - 8) {
      y = Math.max(8, rect.top - buttonHeight - 10);
    }

    btn.style.left = `${x}px`;
    btn.style.top = `${y}px`;
  }

  function updateFloating() {
    const range = currentRange();
    if (!range || !document.querySelector(mathSelector())) {
      hideBtn();
      return;
    }

    const items = collectFromRange(range);
    const okCount = items.filter((item) => item.ok).length;
    if (items.length) {
      placeBtn(range, {
        ok: okCount,
        total: items.length,
        failed: items.length - okCount
      });
    } else {
      hideBtn();
    }
  }

  async function performCopy(items) {
    const copyable = items.filter((item) => item.ok);
    lastResult = { items, at: Date.now() };

    if (!copyable.length) {
      const reason = items.find((item) => item.reason)?.reason;
      showToast(reason ? `復元できません: ${reason}` : '選択範囲の数式はソースを復元できませんでした', true);
      return { count: 0, failed: items.length };
    }

    const ok = await copyText(buildOutput(copyable));
    const failed = items.length - copyable.length;

    if (ok) {
      showToast(`${copyable.length} 式をコピーしました${failed ? `（${failed} 式は復元不可）` : ''}`);
    } else {
      showToast('コピーに失敗しました。クリップボード権限を確認してください', true);
    }

    return { count: copyable.length, failed };
  }

  document.addEventListener('selectionchange', () => {
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(updateFloating, 160);
  });
  window.addEventListener('scroll', hideBtn, { passive: true, capture: true });
  window.addEventListener('resize', hideBtn);

  btn.addEventListener('pointerdown', (event) => event.preventDefault());
  btn.addEventListener('click', async () => {
    const range = currentRange();
    if (!range) return hideBtn();

    await performCopy(collectFromRange(range));
    hideBtn();
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'texlift:copy') {
      const range = currentRange();
      if (!range) return false;

      const items = collectFromRange(range);
      if (!items.length) return false;

      performCopy(items).then(sendResponse);
      return true;
    }

    if (msg?.type === 'texlift:snapshot') {
      const range = currentRange();
      let items;
      let fromCache = false;

      if (range) {
        items = collectFromRange(range);
      } else if (lastResult) {
        items = lastResult.items;
        fromCache = true;
      } else {
        items = [];
      }

      sendResponse({
        items: items.map(({ tex, display, engine, provider, approximate, ok, reason }) => ({
          tex,
          display,
          engine,
          provider,
          approximate,
          ok,
          reason
        })),
        hasSelection: Boolean(range),
        fromCache,
        delimiterEnabled: settings.delimiterEnabled,
        delimiterStyle: settings.delimiterStyle,
        delimiter: settings.delimiterEnabled ? settings.delimiterStyle : 'none'
      });
    }

    return false;
  });
})();
