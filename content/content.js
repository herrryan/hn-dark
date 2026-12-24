/**
 * Dark Mode Suite - Content Script
 * Runs at document_start across Hacker News, Google Docs, and X.com
 * to apply unified Apple-inspired dark theme settings with Zero-FOUC.
 */

(() => {
  'use strict';

  if (globalThis.__darkModeContentInitialized) {
    if (typeof globalThis.__darkModeReapply === 'function') {
      globalThis.__darkModeReapply();
    }
    return;
  }
  globalThis.__darkModeContentInitialized = true;

  const {
    DEFAULT_SETTINGS,
    detectSiteFromLocation,
    isSiteActive,
    loadSettings
  } = globalThis.DarkModeConfig;

  const currentSite = detectSiteFromLocation(
    window.location.hostname,
    window.location.pathname
  );

  // Exit cleanly if injected on an excluded path
  if (!currentSite) return;

  let desiredActiveState = true;

  /**
   * Synchronizes <meta name="color-scheme"> in <head> for native browser UI adaptation.
   */
  function syncColorSchemeMeta(isDarkActive) {
    const head = document.head;
    if (!head) return;

    let meta = head.querySelector('meta[data-dm-color-scheme="true"]');
    if (isDarkActive) {
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'color-scheme';
        meta.setAttribute('data-dm-color-scheme', 'true');
        head.prepend(meta);
      }
      meta.content = 'dark light';
    } else if (meta) {
      meta.remove();
    }
  }

  /**
   * Synchronizes Google Docs' native dark-mode classes (.docsDarkMode & .modeElementsDark)
   * on <html> and <body> so Google's dark SVG sprite icons and GM3 dark variables activate.
   */
  function syncGoogleDocsClasses(isDarkActive) {
    if (currentSite !== 'gdocs') return;

    const targets = [document.documentElement, document.body].filter(Boolean);
    for (const el of targets) {
      if (isDarkActive) {
        if (!el.classList.contains('docsDarkMode')) {
          el.classList.add('docsDarkMode');
        }
        if (!el.classList.contains('modeElementsDark')) {
          el.classList.add('modeElementsDark');
        }
      } else {
        el.classList.remove('docsDarkMode', 'modeElementsDark');
      }
    }
  }

  /**
   * Applies dark mode preferences directly to <html> (and Google Docs classes).
   */
  function applySettings(settings) {
    const docEl = document.documentElement;
    if (!docEl) return;

    docEl.setAttribute('data-dm-site', currentSite);

    const active = isSiteActive(settings, currentSite);
    desiredActiveState = active;

    if (!active) {
      docEl.setAttribute('data-dm-disabled', 'true');
    } else {
      docEl.removeAttribute('data-dm-disabled');
    }

    docEl.setAttribute('data-dm-theme', settings.theme || DEFAULT_SETTINGS.theme);
    docEl.setAttribute('data-dm-accent', settings.accent || DEFAULT_SETTINGS.accent);
    docEl.setAttribute('data-dm-font', settings.font || DEFAULT_SETTINGS.font);
    docEl.setAttribute('data-dm-width', settings.maxWidth || DEFAULT_SETTINGS.maxWidth);
    docEl.setAttribute('data-dm-guides', settings.commentGuides === false ? 'false' : 'true');
    docEl.setAttribute('data-dm-header', settings.headerStyle || DEFAULT_SETTINGS.headerStyle);
    docEl.setAttribute('data-dm-dim-visited', settings.dimVisited === false ? 'false' : 'true');
    docEl.setAttribute(
      'data-dm-docs-canvas',
      settings.docsInvertCanvas === false ? 'light' : 'dark'
    );

    syncGoogleDocsClasses(active);
    syncColorSchemeMeta(active);
  }

  /**
   * Keeps Google Docs <body> classes attached if Docs scripts reset body.className at boot.
   */
  function observeGoogleDocsBody() {
    if (currentSite !== 'gdocs' || !document.body) return;

    syncGoogleDocsClasses(desiredActiveState);

    const bodyObserver = new MutationObserver(() => {
      syncGoogleDocsClasses(desiredActiveState);
    });
    bodyObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class']
    });
  }

  /**
   * Initializes theme configuration immediately at document_start.
   */
  async function init() {
    if (document.documentElement) {
      document.documentElement.setAttribute('data-dm-site', currentSite);
      syncGoogleDocsClasses(true);
    }

    const settings = await loadSettings();
    applySettings(settings);

    if (document.body) {
      observeGoogleDocsBody();
    } else {
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          syncColorSchemeMeta(desiredActiveState);
          observeGoogleDocsBody();
        },
        { once: true }
      );
    }
  }

  globalThis.__darkModeReapply = async () => {
    const settings = await loadSettings();
    applySettings(settings);
  };

  init();

  /**
   * Listen for real-time changes from the extension popup or service worker.
   */
  chrome.storage.onChanged.addListener((_changes, areaName) => {
    if (areaName !== 'sync' && areaName !== 'local') return;

    (async () => {
      try {
        const currentSettings = await loadSettings();
        applySettings(currentSettings);
      } catch (err) {
        console.error('[Dark Mode] Error updating settings:', err);
      }
    })();
  });

  /**
   * Listen for direct runtime messages from popup or service worker.
   */
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'GET_THEME_STATUS') {
      const installed =
        document.documentElement?.getAttribute('data-dm-site') === currentSite;
      const isDark = !document.documentElement?.hasAttribute('data-dm-disabled');
      sendResponse({
        success: true,
        installed,
        site: currentSite,
        active: isDark
      });
      return false;
    }

    if (message?.type === 'APPLY_SETTINGS' && message.settings) {
      applySettings(message.settings);
      sendResponse({ success: true, site: currentSite });
      return false;
    }

    return false;
  });
})();
