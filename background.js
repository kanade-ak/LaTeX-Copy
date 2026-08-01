/* TeX Lift - background service worker.
 * Registers the context menu and relays copy requests to content scripts.
 */

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'texlift-copy',
    title: '選択範囲の数式をLaTeXとしてコピー',
    contexts: ['selection']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'texlift-copy' || !tab?.id) return;

  chrome.tabs
    .sendMessage(tab.id, { type: 'texlift:copy' }, { frameId: info.frameId ?? 0 })
    .catch(() => {
      // No receiver in the frame, or the page is not available to extensions.
    });
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'copy-selection') return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  chrome.tabs.sendMessage(tab.id, { type: 'texlift:copy' }).catch(() => {
    // The selected tab may not be scriptable, such as chrome:// pages.
  });
});
