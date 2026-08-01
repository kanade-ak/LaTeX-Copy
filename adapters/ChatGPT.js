/* TeX Lift - ChatGPT adapter.
 * ChatGPT currently renders formulas with KaTeX. Visible selection text can look
 * like "102710^{27}1027" because KaTeX includes both visual HTML and hidden
 * MathML. This adapter always reads the MathML annotation from the KaTeX root.
 */
(() => {
  'use strict';

  const registry = globalThis.TeXLiftAdapters ?? [];
  globalThis.TeXLiftAdapters = registry;

  registry.push({
    id: 'chatgpt',
    label: 'ChatGPT',

    matches(url) {
      return url.hostname === 'chatgpt.com' || url.hostname.endsWith('.chatgpt.com');
    },

    selectors: [
      '.katex',
      '.markdown .katex',
      '[data-message-author-role] .katex',
      '[data-testid^="conversation-turn"] .katex',
      '.katex math',
      '.markdown .katex math',
      '[data-message-author-role] .katex math',
      '[data-testid^="conversation-turn"] .katex math'
    ],

    canonicalElement(el) {
      return el.closest('.katex') ?? el;
    },

    resolveFormula(el, helpers) {
      const root = el.closest('.katex');
      if (!root) return null;

      const error = root.querySelector('.katex-error');
      const tex = error ? error.textContent : helpers.annotationTex(root);
      const display = helpers.isDisplayMath(root);

      return tex != null
        ? {
            tex,
            display,
            engine: 'chatgpt-katex',
            provider: 'chatgpt',
            ok: true
          }
        : {
            tex: null,
            display,
            engine: 'chatgpt-katex',
            provider: 'chatgpt',
            ok: false,
            reason: 'ChatGPT の KaTeX に MathML annotation がありません'
          };
    }
  });
})();
