/* TeX Lift - Qwen adapter.
 * Qwen embeds the original TeX as direct text nodes inside the KaTeX MathML
 * <math> element, but not inside a standard annotation element.
 */
(() => {
  'use strict';

  const registry = globalThis.TeXLiftAdapters ?? [];
  globalThis.TeXLiftAdapters = registry;

  registry.push({
    id: 'qwen',
    label: 'Qwen',

    matches(url) {
      return url.hostname === 'chat.qwen.ai' || url.hostname.endsWith('.qwen.ai');
    },

    selectors: [
      '.qwen-markdown-latex .katex',
      '.qwen-markdown-latex math',
      '.qwen-markdown .katex',
      '.katex'
    ],

    canonicalElement(el) {
      return el.closest('.katex') ?? el;
    },

    resolveFormula(el, helpers) {
      const root = el.closest('.katex') ?? el;
      const math = root.querySelector('.katex-mathml math');
      const directTex = math
        ? Array.from(math.childNodes)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent.trim())
            .filter(Boolean)
            .join(' ')
        : '';
      const tex = directTex || helpers.annotationTex(root);

      return tex
        ? {
            tex,
            display: helpers.isDisplayMath(root),
            engine: 'qwen-katex',
            provider: 'qwen',
            ok: true
          }
        : {
            tex: null,
            display: helpers.isDisplayMath(root),
            engine: 'qwen-katex',
            provider: 'qwen',
            ok: false,
            reason: 'Qwen の KaTeX から元TeX text node を取得できません'
          };
    }
  });
})();
