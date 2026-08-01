/* TeX Lift - Kimi adapter.
 * Kimi renders KaTeX without the usual MathML annotation on the tested page.
 * This adapter is intentionally Kimi-only and reconstructs best-effort TeX from
 * KaTeX's visual HTML/MathML structure. The result is approximate, not the
 * original source.
 */
(() => {
  'use strict';

  const registry = globalThis.TeXLiftAdapters ?? [];
  globalThis.TeXLiftAdapters = registry;

  const TEXT_MAP = new Map([
    ['−', '-'],
    ['±', '\\pm'],
    ['∓', '\\mp'],
    ['×', '\\times'],
    ['÷', '\\div'],
    ['⋅', '\\cdot'],
    ['⋆', '\\star'],
    ['∗', '\\ast'],
    ['∞', '\\infty'],
    ['π', '\\pi'],
    ['α', '\\alpha'],
    ['β', '\\beta'],
    ['γ', '\\gamma'],
    ['δ', '\\delta'],
    ['ϵ', '\\epsilon'],
    ['ε', '\\varepsilon'],
    ['ζ', '\\zeta'],
    ['η', '\\eta'],
    ['θ', '\\theta'],
    ['ϑ', '\\vartheta'],
    ['ι', '\\iota'],
    ['κ', '\\kappa'],
    ['λ', '\\lambda'],
    ['μ', '\\mu'],
    ['ν', '\\nu'],
    ['ξ', '\\xi'],
    ['ϖ', '\\varpi'],
    ['ρ', '\\rho'],
    ['ϱ', '\\varrho'],
    ['σ', '\\sigma'],
    ['ς', '\\varsigma'],
    ['τ', '\\tau'],
    ['υ', '\\upsilon'],
    ['ϕ', '\\phi'],
    ['φ', '\\varphi'],
    ['χ', '\\chi'],
    ['ψ', '\\psi'],
    ['ω', '\\omega'],
    ['Δ', '\\Delta'],
    ['Θ', '\\Theta'],
    ['Λ', '\\Lambda'],
    ['Ξ', '\\Xi'],
    ['Π', '\\Pi'],
    ['Σ', '\\Sigma'],
    ['Υ', '\\Upsilon'],
    ['Φ', '\\Phi'],
    ['Ψ', '\\Psi'],
    ['Γ', '\\Gamma'],
    ['Ω', '\\Omega'],
    ['∇', '\\nabla'],
    ['∂', '\\partial'],
    ['∫', '\\int'],
    ['∮', '\\oint'],
    ['∬', '\\iint'],
    ['∭', '\\iiint'],
    ['∑', '\\sum'],
    ['∏', '\\prod'],
    ['⋃', '\\bigcup'],
    ['⋂', '\\bigcap'],
    ['√', '\\sqrt'],
    ['←', '\\leftarrow'],
    ['→', '\\to'],
    ['↔', '\\leftrightarrow'],
    ['⇐', '\\Leftarrow'],
    ['⇒', '\\Rightarrow'],
    ['⇔', '\\Leftrightarrow'],
    ['⟵', '\\longleftarrow'],
    ['⟶', '\\longrightarrow'],
    ['↦', '\\mapsto'],
    ['⟼', '\\longmapsto'],
    ['⟹', '\\Longrightarrow'],
    ['≤', '\\le'],
    ['≥', '\\ge'],
    ['≪', '\\ll'],
    ['≫', '\\gg'],
    ['≺', '\\prec'],
    ['≻', '\\succ'],
    ['⪯', '\\preceq'],
    ['⪰', '\\succeq'],
    ['∼', '\\sim'],
    ['≃', '\\simeq'],
    ['≅', '\\cong'],
    ['≡', '\\equiv'],
    ['∝', '\\propto'],
    ['≠', '\\ne'],
    ['≈', '\\approx'],
    ['≍', '\\asymp'],
    ['∈', '\\in'],
    ['∋', '\\ni'],
    ['∉', '\\notin'],
    ['∩', '\\cap'],
    ['∪', '\\cup'],
    ['⊔', '\\sqcup'],
    ['⊓', '\\sqcap'],
    ['⊕', '\\oplus'],
    ['⊗', '\\otimes'],
    ['⊙', '\\odot'],
    ['⊂', '\\subset'],
    ['⊃', '\\supset'],
    ['⊆', '\\subseteq'],
    ['⊇', '\\supseteq'],
    ['⊈', '\\nsubseteq'],
    ['⊉', '\\nsupseteq'],
    ['∧', '\\land'],
    ['∨', '\\lor'],
    ['¬', '\\neg'],
    ['⊤', '\\top'],
    ['⊥', '\\bot'],
    ['∥', '\\parallel'],
    ['∣', '\\mid'],
    ['∤', '\\nmid'],
    ['⊢', '\\vdash'],
    ['⊣', '\\dashv'],
    ['⊨', '\\models'],
    ['∀', '\\forall'],
    ['∃', '\\exists'],
    ['∄', '\\nexists'],
    ['∵', '\\because'],
    ['∴', '\\therefore'],
    ['∅', '\\emptyset'],
    ['ℵ', '\\aleph'],
    ['ℶ', '\\beth'],
    ['ℏ', '\\hbar'],
    ['ℓ', '\\ell'],
    ['℘', '\\wp'],
    ['ℜ', '\\Re'],
    ['ℑ', '\\Im'],
    ['⌊', '\\lfloor'],
    ['⌋', '\\rfloor'],
    ['⌈', '\\lceil'],
    ['⌉', '\\rceil'],
    ['⋮', '\\vdots'],
    ['⋱', '\\ddots'],
    ['⋯', '\\cdots'],
    ['…', '\\dots']
  ]);

  const OP_MAP = new Map([
    ['sin', '\\sin'],
    ['cos', '\\cos'],
    ['tan', '\\tan'],
    ['cot', '\\cot'],
    ['sec', '\\sec'],
    ['csc', '\\csc'],
    ['arcsin', '\\arcsin'],
    ['arccos', '\\arccos'],
    ['arctan', '\\arctan'],
    ['sinh', '\\sinh'],
    ['cosh', '\\cosh'],
    ['tanh', '\\tanh'],
    ['sech', '\\operatorname{sech}'],
    ['log', '\\log'],
    ['lg', '\\lg'],
    ['ln', '\\ln'],
    ['lim', '\\lim'],
    ['det', '\\det'],
    ['min', '\\min'],
    ['max', '\\max'],
    ['exp', '\\exp'],
    ['sup', '\\sup'],
    ['inf', '\\inf'],
    ['limsup', '\\limsup'],
    ['liminf', '\\liminf'],
    ['arg', '\\arg'],
    ['argmax', '\\argmax'],
    ['argmin', '\\argmin'],
    ['deg', '\\deg'],
    ['ker', '\\ker'],
    ['dim', '\\dim'],
    ['gcd', '\\gcd'],
    ['lcm', '\\operatorname{lcm}'],
    ['Var', '\\operatorname{Var}'],
    ['Cov', '\\operatorname{Cov}']
  ]);

  function braced(tex) {
    return `{${tex || ''}}`;
  }

  function textToTex(text) {
    const tokens = Array.from(text || '')
      .map((ch) => TEXT_MAP.get(ch) ?? ch);

    return tokens
      .map((token, index) => {
        const next = tokens[index + 1] ?? '';
        return /^\\[A-Za-z]+$/.test(token) && /^[A-Za-z]/.test(next)
          ? `${token} `
          : token;
      })
      .join('')
      .replace(/\u200b/g, '')
      .replace(/\u2061/g, '')
      .replace(/\s+/g, ' ');
  }

  function directText(node) {
    return Array.from(node.childNodes)
      .filter((child) => child.nodeType === Node.TEXT_NODE)
      .map((child) => child.textContent)
      .join('');
  }

  function childElements(node, selector = ':scope > *') {
    return Array.from(node.querySelectorAll(selector));
  }

  function joinTexParts(parts) {
    return parts.reduce((joined, part) => {
      if (!part) return joined;
      return /^\\[A-Za-z]+$/.test(joined.match(/\\[A-Za-z]+$/)?.[0] ?? '') && /^[A-Za-z]/.test(part)
        ? `${joined} ${part}`
        : joined + part;
    }, '');
  }

  function texChildren(node, options = {}) {
    return joinTexParts(childElements(node)
      .filter((child) => !child.classList.contains('strut') && !child.classList.contains('pstrut'))
      .map((child) => texNode(child, options))
      .filter(Boolean));
  }

  function fullText(node) {
    return (node.textContent || '')
      .replace(/\u200b/g, '')
      .replace(/\u2061/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function texTop(node) {
    const bases = childElements(node, ':scope > .base');
    return bases.length ? bases.map((base) => texChildren(base)).join('') : texChildren(node);
  }

  function topValue(el) {
    const match = (el.getAttribute('style') || '').match(/top:\s*(-?\d+(?:\.\d+)?)em/);
    return match ? Number(match[1]) : 0;
  }

  function vlistRows(vlist) {
    return childElements(vlist)
      .filter((row) => row.querySelector('.mord, .mop, .mrel, .mbin, .mopen, .mclose, .mfrac, .sqrt, .mtable, .op-symbol'))
      .map((row) => ({ tex: texChildren(row), top: topValue(row) }))
      .filter((row) => row.tex);
  }

  function texSupSub(node) {
    const rows = vlistRows(node.querySelector('.vlist') ?? node);
    if (!rows.length) return '';
    if (rows.length === 1) {
      return rows[0].top < -2.7 ? `^${braced(rows[0].tex)}` : `_${braced(rows[0].tex)}`;
    }
    const ordered = [...rows].sort((a, b) => a.top - b.top);
    const sup = ordered[0];
    const sub = ordered[ordered.length - 1];
    if (sup === sub) return `^${braced(sup.tex)}`;
    return `_${braced(sub.tex)}^${braced(sup.tex)}`;
  }

  function texFrac(node) {
    const rows = vlistRows(node.querySelector('.vlist') ?? node);
    if (rows.length >= 2) {
      const ordered = [...rows].sort((a, b) => a.top - b.top);
      const numerator = ordered[0].tex;
      const denominator = ordered[ordered.length - 1].tex;
      const command = node.querySelector('.frac-line') ? '\\frac' : '\\binom';
      return `${command}${braced(numerator)}${braced(denominator)}`;
    }
    return `\\frac${braced('')}${braced('')}`;
  }

  function texSqrt(node) {
    const body = texChildren(node).replace(/^\\sqrt/, '');
    return `\\sqrt${braced(body)}`;
  }

  function tableRows(node) {
    const columns = childElements(node, ':scope > .col-align-c, :scope > .col-align-l, :scope > .col-align-r')
      .map((col) => {
        const vlist = col.querySelector(':scope > .vlist-t > .vlist-r > .vlist');
        return Array.from(vlist?.children ?? [])
          .filter((row) => fullText(row))
          .map((row) => {
            const visual = fullText(row);
            const tex = texChildren(row);
            if (/^\\cdot\s*s$/.test(tex.trim())) return '\\cdots';
            return /^[⋯⋮⋱]+$/.test(visual)
              ? textToTex(visual)
              : tex || textToTex(visual);
          });
      });

    const rowCount = Math.max(0, ...columns.map((col) => col.length));
    return Array.from({ length: rowCount }, (_, rowIndex) =>
      columns.map((col) => col[rowIndex] ?? '').join(' & ')
    ).filter((row) => row.replace(/[&\s]/g, ''));
  }

  function texTable(node) {
    const rows = tableRows(node);
    if (!rows.length) {
      const cells = childElements(node, '.mord, .mrel, .mbin').map((cell) => texChildren(cell)).filter(Boolean);
      return cells.join(' & ');
    }

    const text = node.textContent || '';
    if (text.includes('if')) {
      return `\\begin{cases} ${rows.join(' \\\\ ')} \\end{cases}`;
    }
    return `\\begin{matrix} ${rows.join(' \\\\ ')} \\end{matrix}`;
  }

  function texInner(node) {
    const parts = childElements(node)
      .filter((child) => !child.classList.contains('strut') && !child.classList.contains('pstrut'));
    const noLineFrac = parts
      .map((part) => part.querySelector?.(':scope > .mfrac'))
      .find((frac) => frac && !frac.querySelector('.frac-line'));
    const directNoLineFrac = parts.find((part) => part.classList?.contains('mfrac') && !part.querySelector('.frac-line'));
    const binom = directNoLineFrac ?? noLineFrac;

    const innerText = fullText(node).replace(/\s+/g, '');
    const binomText = binom ? fullText(binom).replace(/\s+/g, '') : '';
    if (binom && (innerText === binomText || innerText === `(${binomText})`)) {
      return texFrac(binom);
    }

    const table = parts.find((part) => part.classList?.contains('mtable')) ??
      parts.map((part) => part.querySelector?.(':scope > .mtable')).find(Boolean);
    if (table && fullText(table).includes('if') && parts.some((part) => /[⎧⎨⎩]/.test(fullText(part)))) {
      return texTable(table);
    }

    return texChildren(node);
  }

  function fontCommand(node) {
    if (!node.classList.contains('mord')) return null;
    if (node.classList.contains('mathbb')) return '\\mathbb';
    if (node.classList.contains('mathcal')) return '\\mathcal';
    if (node.classList.contains('mathfrak')) return '\\mathfrak';
    if (node.classList.contains('mathscr')) return '\\mathscr';
    if (node.classList.contains('mathsf')) return '\\mathsf';
    if (node.classList.contains('mathtt')) return '\\mathtt';
    if (node.classList.contains('mathbf') || node.classList.contains('mathbold')) return '\\mathbf';
    if (node.classList.contains('mathrm')) return '\\mathrm';
    if (node.classList.contains('text')) return '\\text';
    return null;
  }

  function operatorName(node) {
    const symbol = node.querySelector(':scope > .op-symbol')?.textContent;
    if (symbol) return textToTex(symbol);

    const text = operatorText(node);
    if (OP_MAP.has(text)) return OP_MAP.get(text);
    return textToTex(text);
  }

  function operatorText(node) {
    const clone = node.cloneNode(true);
    clone.querySelectorAll('.msupsub').forEach((el) => el.remove());
    return fullText(clone) || directText(node).replace(/\u00a0/g, ' ').trim();
  }

  function texLimitsOperator(node) {
    const rows = vlistRows(node.querySelector('.vlist') ?? node);
    if (!rows.length) return operatorName(node);

    const opIndex = rows.findIndex((row) =>
      /\\(sum|prod|bigcup|bigcap|lim|limsup|liminf|sup|inf)$/.test(row.tex) ||
      ['∑', '∏', '⋃', '⋂'].some((symbol) => row.tex.includes(symbol)) ||
      row.tex === 'lim'
    );

    if (opIndex < 0) return textToTex(fullText(node));

    const op = rows[opIndex].tex === 'lim'
      ? '\\lim'
      : textToTex(rows[opIndex].tex);
    const before = rows.slice(0, opIndex).map((row) => row.tex).join('');
    const after = rows.slice(opIndex + 1).map((row) => row.tex).join('');

    if (/^\\(lim|limsup|liminf|sup|inf)$/.test(op)) {
      return `${op}${before ? `_${braced(before)}` : ''}`;
    }

    return `${op}${before ? `_${braced(before)}` : ''}${after ? `^${braced(after)}` : ''}`;
  }

  function texOperator(node) {
    if (node.classList.contains('op-limits')) return texLimitsOperator(node);

    const symbol = node.querySelector(':scope > .op-symbol')?.textContent || operatorText(node);
    const mapped = OP_MAP.get(symbol) ?? textToTex(symbol);
    const supSub = node.querySelector(':scope > .msupsub');
    return mapped + (supSub ? texSupSub(supSub) : '');
  }

  function texNode(node, options = {}) {
    if (node.nodeType === Node.TEXT_NODE) return textToTex(node.textContent);
    if (!(node instanceof Element)) return '';

    if (node.classList.contains('katex-html')) return texTop(node);
    if (node.classList.contains('base')) return texChildren(node);
    if (node.classList.contains('mfrac')) return texFrac(node);
    if (node.classList.contains('sqrt')) return texSqrt(node);
    if (node.classList.contains('msupsub')) return texSupSub(node);
    if (node.classList.contains('mtable')) return texTable(node);
    if (node.classList.contains('minner')) return texInner(node);
    if (node.classList.contains('mop')) return texOperator(node);

    const font = fontCommand(node);
    if (font && !node.children.length) {
      return `${font}${braced(textToTex(fullText(node)))}`;
    }

    if (node.classList.contains('mord') || node.classList.contains('mbin') ||
        node.classList.contains('mrel') || node.classList.contains('mopen') ||
        node.classList.contains('mclose') || node.classList.contains('mpunct')) {
      const rawOwn = directText(node).replace(/\u00a0/g, ' ').trim();
      const ownOp = !node.children.length ? OP_MAP.get(rawOwn) : null;
      const own = ownOp ?? textToTex(rawOwn);
      const kids = texChildren(node, options);
      return font ? `${font}${braced(own + kids)}` : own + kids;
    }

    if (node.classList.contains('mspace')) return ' ';
    if (node.classList.contains('delimsizing') || node.classList.contains('delimcenter')) {
      return textToTex(node.textContent);
    }
    if (node.classList.contains('mathnormal') || node.classList.contains('mathrm')) {
      return textToTex(node.textContent);
    }

    const text = directText(node);
    if (text && !node.children.length) {
      const op = OP_MAP.get(text);
      return op ?? textToTex(text);
    }

    return texChildren(node, options);
  }

  function tidy(tex) {
    return tex
      .replace(/\s+/g, ' ')
      .replace(/\s*([=+\-/,()])\s*/g, '$1')
      .replace(/\\cdot(?!s)/g, ' \\cdot ')
      .replace(/\\pm/g, ' \\pm ')
      .replace(/\\Longrightarrow/g, ' \\Longrightarrow ')
      .replace(/\s+/g, ' ')
      .replace(/([a-zA-Z0-9}])_\{([^{}]+)\}\^\{([^{}]+)\}/g, '$1_{$2}^{$3}')
      .replace(/\\text\{if\}([A-Za-z])/g, '\\text{if } $1')
      .trim();
  }

  function recoverFromHtml(root) {
    const html = root.querySelector('.katex-html');
    if (!html) return null;
    const tex = tidy(texNode(html));
    return tex || null;
  }

  function isRenderedFormula(root) {
    if (!root.isConnected) return false;
    if (root.querySelector('.katex-error')) return false;
    if (!root.textContent.trim()) return false;

    const html = root.querySelector('.katex-html');
    if (!html) return false;

    const rect = root.getBoundingClientRect();
    const htmlRect = html.getBoundingClientRect();
    if (rect.width <= 2 || rect.height <= 2 || htmlRect.width <= 2 || htmlRect.height <= 2) {
      return false;
    }

    const style = getComputedStyle(root);
    return style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      Number(style.opacity) !== 0;
  }

  registry.push({
    id: 'kimi',
    label: 'Kimi',

    matches(url) {
      return url.hostname === 'www.kimi.com' || url.hostname.endsWith('.kimi.com');
    },

    selectors: [
      '.katex-wrapper .katex',
      '.katex-container .katex',
      '.katex'
    ],

    canonicalElement(el) {
      return el.closest('.katex') ?? el;
    },

    resolveFormula(el, helpers) {
      const root = el.closest('.katex') ?? el;
      if (!isRenderedFormula(root)) {
        return { ignore: true };
      }

      const exact = helpers.annotationTex(root) ?? helpers.attributeTex(root);
      const tex = exact ?? recoverFromHtml(root);

      return tex
        ? {
            tex,
            display: helpers.isDisplayMath(root),
            engine: exact ? 'kimi-katex' : 'kimi-katex-html-guess',
            provider: 'kimi',
            ok: true,
            approximate: !exact
          }
        : {
            tex: null,
            display: helpers.isDisplayMath(root),
            engine: 'kimi-katex-html-guess',
            provider: 'kimi',
            ok: false,
            reason: 'Kimi の KaTeX HTML から推測復元できません'
          };
    }
  });
})();
