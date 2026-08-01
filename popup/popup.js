/* TeX Lift - popup. */
(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const list = $('#list');
  const countEl = $('#count');
  const badgeKatex = $('#badge-katex');
  const badgeMathjax = $('#badge-mathjax');
  const copyAllBtn = $('#copy-all');
  const delimiterEnabled = $('#delimiter-enabled');

  const ENGINE_LABEL = {
    'chatgpt-katex': 'ChatGPT KaTeX',
    'gemini-data-math': 'Gemini',
    'kimi-katex': 'Kimi KaTeX',
    'kimi-katex-html-guess': 'Kimi guess',
    'qwen-katex': 'Qwen KaTeX',
    katex: 'KaTeX',
    mathjax2: 'MathJax v2',
    mathjax3: 'MathJax v3+',
    mathml: 'MathML',
    attribute: 'data attr',
    text: 'text',
    unknown: '?'
  };

  let state = {
    items: [],
    delimiterEnabled: false,
    delimiterStyle: 'paren',
    fromCache: false
  };

  function normalizeSettings(value = {}) {
    const next = {
      delimiterEnabled: false,
      delimiterStyle: 'paren',
      ...value
    };

    if (value.delimiter === 'none') {
      next.delimiterEnabled = false;
    } else if (value.delimiter === 'dollar' || value.delimiter === 'paren') {
      next.delimiterEnabled = value.delimiterEnabled ?? true;
      next.delimiterStyle = value.delimiter;
    }

    if (value.delimiterEnabled === false) next.delimiterEnabled = false;
    if (value.delimiterStyle === 'dollar' || value.delimiterStyle === 'paren') {
      next.delimiterStyle = value.delimiterStyle;
    }

    return next;
  }

  function storedSettings() {
    return {
      delimiterEnabled: state.delimiterEnabled,
      delimiterStyle: state.delimiterStyle,
      delimiter: state.delimiterEnabled ? state.delimiterStyle : 'none'
    };
  }

  function withDelimiter(item) {
    if (!state.delimiterEnabled) return item.tex;
    if (state.delimiterStyle === 'dollar') {
      return item.display ? `$$${item.tex}$$` : `$${item.tex}$`;
    }
    if (state.delimiterStyle === 'paren') {
      return item.display ? `\\[${item.tex}\\]` : `\\(${item.tex}\\)`;
    }
    return item.tex;
  }

  function buildAll() {
    return state.items.filter((item) => item.ok).map(withDelimiter).join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Use a textarea fallback for older extension contexts.
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }

  function flashButton(button, label) {
    const original = button.textContent;
    button.textContent = label;
    button.classList.add('done');
    setTimeout(() => {
      button.textContent = original;
      button.classList.remove('done');
    }, 1100);
  }

  function syncDelimiterControls() {
    delimiterEnabled.checked = state.delimiterEnabled;
    const segmented = document.querySelector('.segmented');
    segmented.classList.toggle('disabled', !state.delimiterEnabled);
    document.querySelectorAll('.segmented button').forEach((button) => {
      button.disabled = !state.delimiterEnabled;
      button.classList.toggle('active', button.dataset.delimiterStyle === state.delimiterStyle);
    });
  }

  function setEmpty(message, subMessage, glyph = '∅') {
    list.replaceChildren();

    const empty = document.createElement('div');
    empty.className = 'empty';

    const glyphEl = document.createElement('span');
    glyphEl.className = 'glyph';
    glyphEl.textContent = glyph;

    const messageEl = document.createElement('p');
    messageEl.textContent = message;

    const subEl = document.createElement('span');
    subEl.className = 'sub';
    subEl.textContent = subMessage;

    empty.append(glyphEl, messageEl, subEl);
    list.appendChild(empty);
  }

  function render() {
    const items = state.items;
    const engines = new Set(items.map((item) => item.engine));
    const okCount = items.filter((item) => item.ok).length;

    badgeKatex.classList.toggle('on', engines.has('katex') || engines.has('chatgpt-katex'));
    badgeMathjax.classList.toggle('on', engines.has('mathjax2') || engines.has('mathjax3'));
    countEl.textContent = items.length
      ? `${state.fromCache ? '直前の結果' : '選択中'} · ${okCount} 式`
      : '';
    copyAllBtn.disabled = okCount === 0;

    list.replaceChildren();

    if (!items.length) {
      setEmpty(
        '選択範囲に数式が見つかりません。',
        'ページ上で数式を含む文章を選択してから開いてください'
      );
      return;
    }

    items.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = `row${item.ok ? '' : ' fail'}`;

      const no = document.createElement('span');
      no.className = 'no';
      no.textContent = String(index + 1);

      const cell = document.createElement('div');
      cell.className = 'codecell';

      const code = document.createElement('code');
      code.textContent = item.ok ? withDelimiter(item) : `復元不可: ${item.reason || '原因不明'}`;
      code.title = code.textContent;
      cell.appendChild(code);

      if (item.ok) {
        const tags = document.createElement('div');
        tags.className = 'tags';

        const engine = document.createElement('span');
        engine.className = `tag ${item.engine?.startsWith('mathjax') ? 'mathjax' : item.engine}`;
        engine.textContent = ENGINE_LABEL[item.engine] ?? item.engine ?? '?';
        tags.appendChild(engine);

        if (item.display) {
          const display = document.createElement('span');
          display.className = 'tag display';
          display.textContent = 'display';
          tags.appendChild(display);
        }
        if (item.approximate) {
          const guess = document.createElement('span');
          guess.className = 'tag guess';
          guess.textContent = 'guess';
          tags.appendChild(guess);
        }

        cell.appendChild(tags);
      }

      const copyOne = document.createElement('button');
      copyOne.type = 'button';
      copyOne.className = 'copy-one';
      copyOne.textContent = 'copy';
      copyOne.disabled = !item.ok;
      copyOne.addEventListener('click', async () => {
        if (await copyText(withDelimiter(item))) {
          flashButton(copyOne, 'copied');
        }
      });

      row.append(no, cell, copyOne);
      list.appendChild(row);
    });
  }

  delimiterEnabled.addEventListener('change', () => {
    state.delimiterEnabled = delimiterEnabled.checked;
    chrome.storage.local.set({ texliftSettings: storedSettings() });
    syncDelimiterControls();
    render();
  });

  document.querySelectorAll('.segmented button').forEach((button) => {
    button.addEventListener('click', () => {
      state.delimiterStyle = button.dataset.delimiterStyle;
      state.delimiterEnabled = true;
      chrome.storage.local.set({ texliftSettings: storedSettings() });
      syncDelimiterControls();
      render();
    });
  });

  copyAllBtn.addEventListener('click', async () => {
    if (await copyText(buildAll())) {
      flashButton(copyAllBtn, 'コピーしました');
    }
  });

  async function load() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'texlift:snapshot' }, { frameId: 0 });

      if (res) {
        state.items = res.items ?? [];
        state.fromCache = Boolean(res.fromCache);
        state = { ...state, ...normalizeSettings(res) };
      }
    } catch {
      setEmpty(
        'このページでは動作しません。',
        'chrome:// や Chrome Web Store などは対象外です',
        '!'
      );
      copyAllBtn.disabled = true;
      return;
    }

    syncDelimiterControls();
    render();
  }

  chrome.storage.local.get('texliftSettings').then((res) => {
    if (res.texliftSettings) {
      state = { ...state, ...normalizeSettings(res.texliftSettings) };
    }
    load();
  });
})();
