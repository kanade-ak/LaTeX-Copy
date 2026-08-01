/* TeX Lift - Gemini adapter.
 * Gemini stores original TeX on math wrappers as data-math while rendering the
 * visible formula with KaTeX HTML that lacks MathML annotation.
 */
(() => {
  'use strict';

  const registry = globalThis.TeXLiftAdapters ?? [];
  globalThis.TeXLiftAdapters = registry;

  registry.push({
    id: 'gemini',
    label: 'Gemini',

    matches(url) {
      return url.hostname === 'gemini.google.com';
    },

    selectors: [
      '[data-math]',
      '[data-math] .katex',
      '[data-math] math'
    ],

    canonicalElement(el) {
      return el.closest('[data-math]') ?? el;
    },

    resolveFormula(el, helpers) {
      const root = el.closest('[data-math]') ?? el;
      const tex = root.getAttribute('data-math');
      if (!tex) return null;

      return {
        tex,
        display: root.classList.contains('math-block') || helpers.isDisplayMath(root),
        engine: 'gemini-data-math',
        provider: 'gemini',
        ok: true
      };
    }
  });
})();
