/* TeX Lift - page-world bridge.
 * MathJax v3/v4 keeps original TeX in page-world MathItem objects. Content
 * scripts run in an isolated world, so this bridge stamps the TeX onto shared
 * DOM nodes as data attributes.
 */
(() => {
  if (window.__texliftBridge) return;
  window.__texliftBridge = true;

  const TEX_ATTR = 'data-texlift-tex';
  const DISPLAY_ATTR = 'data-texlift-display';

  function getTypesetNodes(item) {
    if (Array.isArray(item.typesetNodes) && item.typesetNodes.length) {
      return item.typesetNodes;
    }
    if (item.typesetRoot) {
      return [item.typesetRoot];
    }
    return [];
  }

  function stampMathJax() {
    try {
      const mathItems = window.MathJax?.startup?.document?.math;
      if (!mathItems) return;

      for (const item of mathItems) {
        const tex = typeof item.tex === 'string'
          ? item.tex
          : typeof item.math === 'string'
            ? item.math
            : null;
        if (tex == null) continue;

        for (const node of getTypesetNodes(item)) {
          if (!(node instanceof Element)) continue;

          const targets = node.matches('mjx-container')
            ? [node]
            : Array.from(node.querySelectorAll('mjx-container'));

          for (const target of targets) {
            target.setAttribute(TEX_ATTR, tex);
            target.setAttribute(DISPLAY_ATTR, item.display ? '1' : '0');
          }
        }
      }
    } catch {
      // Never let a page-side MathJax variant break the page.
    }
  }

  document.addEventListener('texlift:stamp', stampMathJax);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', stampMathJax, { once: true });
  } else {
    stampMathJax();
  }
})();
