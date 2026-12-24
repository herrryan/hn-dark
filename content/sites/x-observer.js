/**
 * Dark Mode Suite - X.com Atomic Surface Normalizer
 * Non-blocking batched DOM observer using requestAnimationFrame + scheduler.yield().
 * Tags leftover light-mode React Native Web atomic elements via data-dm-x-* attributes
 * without mutating inline styles, preserving instant CSS toggling.
 */

(() => {
  'use strict';

  const BATCH_SIZE = 24;
  const SKIP_BG_SELECTOR = [
    'button',
    '[role="button"]',
    'img',
    'video',
    'svg',
    'canvas',
    '[data-testid="tweetPhoto"]',
    '[data-testid="videoPlayer"]',
    '[data-testid^="UserAvatar"]'
  ].join(', ');

  const SURFACE_TAGS = new Set([
    'DIV',
    'SECTION',
    'ASIDE',
    'HEADER',
    'NAV',
    'MAIN',
    'ARTICLE',
    'UL',
    'LI',
    'SPAN'
  ]);

  const pendingElements = new Set();
  let isProcessing = false;

  function isDarkActive() {
    return !document.documentElement?.hasAttribute('data-dm-disabled');
  }

  /**
   * Inspects a single element and applies declarative data attributes if needed.
   */
  function inspectElement(el) {
    if (!(el instanceof HTMLElement)) return;
    if (!SURFACE_TAGS.has(el.tagName)) return;
    if (!el.isConnected) return;

    const style = window.getComputedStyle(el);

    // Detect 2px vertical conversation reply guide bars
    if (
      el.tagName === 'DIV' &&
      style.width === '2px' &&
      (style.backgroundColor === 'rgb(207, 217, 222)' ||
        style.backgroundColor === 'rgb(51, 54, 57)' ||
        style.backgroundColor === 'rgb(47, 51, 54)')
    ) {
      el.setAttribute('data-dm-x-thread-line', 'true');
      return;
    }

    // Tag light-mode structural surfaces (skipping interactive buttons & media)
    if (!el.matches(SKIP_BG_SELECTOR) && !el.hasAttribute('data-dm-x-bg')) {
      const bg = style.backgroundColor;
      if (bg === 'rgb(255, 255, 255)') {
        el.setAttribute('data-dm-x-bg', 'surface');
      } else if (bg.startsWith('rgba(255, 255, 255,')) {
        const alpha = parseFloat(bg.split(',')[3]);
        if (alpha >= 0.5) {
          el.setAttribute('data-dm-x-bg', 'frosted');
        }
      } else if (bg === 'rgb(247, 249, 249)' || bg === 'rgb(239, 243, 244)') {
        el.setAttribute('data-dm-x-bg', 'card');
      }
    }

    // Tag light-mode borders
    if (!el.hasAttribute('data-dm-x-border')) {
      const borderBottom = style.borderBottomColor;
      const borderTop = style.borderTopColor;
      if (
        borderBottom === 'rgb(239, 243, 244)' ||
        borderBottom === 'rgb(207, 217, 222)' ||
        borderTop === 'rgb(239, 243, 244)'
      ) {
        el.setAttribute('data-dm-x-border', 'true');
      }
    }

    // Tag leftover dark-ink text from light mode
    if (
      !el.hasAttribute('data-dm-x-text') &&
      !el.closest('button, [role="button"]') &&
      el.childElementCount <= 2
    ) {
      const fg = style.color;
      if (fg === 'rgb(15, 20, 25)') {
        el.setAttribute('data-dm-x-text', 'primary');
      } else if (fg === 'rgb(83, 100, 113)') {
        el.setAttribute('data-dm-x-text', 'secondary');
      }
    }
  }

  /**
   * Drains queued elements in non-blocking animation-frame batches.
   */
  async function processQueue() {
    if (isProcessing) return;
    isProcessing = true;

    try {
      while (pendingElements.size > 0 && isDarkActive()) {
        const batch = [];
        for (const el of pendingElements) {
          batch.push(el);
          pendingElements.delete(el);
          if (batch.length >= BATCH_SIZE) break;
        }

        await new Promise((resolve) => {
          requestAnimationFrame(() => {
            for (const el of batch) {
              inspectElement(el);
            }
            resolve();
          });
        });

        if (globalThis.scheduler?.yield) {
          await globalThis.scheduler.yield();
        }
      }
    } finally {
      isProcessing = false;
    }
  }

  function enqueueSubtree(root) {
    if (!(root instanceof HTMLElement)) return;
    pendingElements.add(root);
    const descendants = root.querySelectorAll('div, section, aside, header, nav, span');
    for (const child of descendants) {
      pendingElements.add(child);
    }
    if (isDarkActive()) {
      processQueue();
    }
  }

  function startObserver() {
    if (document.body) {
      enqueueSubtree(document.body);
    }

    const observer = new MutationObserver((mutations) => {
      if (!isDarkActive()) return;
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLElement) {
            enqueueSubtree(node);
          }
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    // Re-scan if user re-enables dark mode while on the page
    const attrObserver = new MutationObserver(() => {
      if (isDarkActive() && document.body) {
        enqueueSubtree(document.body);
      }
    });

    attrObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-dm-disabled']
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  } else {
    startObserver();
  }
})();
