/**
 * Dark Mode Suite - Shared Configuration & Domain Model
 * Single authoritative contract across Service Worker, Content Scripts, and Popup.
 */

(() => {
  'use strict';

  if (globalThis.DarkModeConfig) return;

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    enableHn: true,
    enableGdocs: true,
    enableX: true,
    enablePg: true,
    enableGutenberg: true,
    theme: 'apple',          // apple, charcoal, oled, nord, warm
    accent: 'blue',          // blue, orange, cyan, emerald, purple, monochrome
    font: 'apple',           // apple, classic
    maxWidth: 'comfortable', // comfortable, full
    commentGuides: true,
    headerStyle: 'dark',     // dark, classic
    dimVisited: true,
    docsInvertCanvas: true   // Google Docs: invert document page canvas
  });

  const ACCENT_COLORS = Object.freeze({
    blue: '#2997ff',
    orange: '#ff9f0a',
    cyan: '#64d2ff',
    emerald: '#30d158',
    purple: '#bf5af2',
    monochrome: '#f5f5f7'
  });

  const EXCLUDED_DOCS_PREFIXES = Object.freeze([
    '/spreadsheets',
    '/presentation',
    '/forms',
    '/drawings'
  ]);

  const HOST_PERMISSION_ORIGINS = Object.freeze([
    'https://news.ycombinator.com/*',
    'https://docs.google.com/*',
    'https://x.com/*',
    'https://twitter.com/*',
    'https://paulgraham.com/*',
    'https://www.paulgraham.com/*',
    'https://gutenberg.org/*',
    'https://www.gutenberg.org/*'
  ]);

  const SITES = Object.freeze({
    hn: Object.freeze({
      id: 'hn',
      name: 'Hacker News',
      shortName: 'HN',
      domain: 'news.ycombinator.com',
      url: 'https://news.ycombinator.com',
      settingKey: 'enableHn',
      matchPatterns: Object.freeze(['https://news.ycombinator.com/*']),
      cssFiles: Object.freeze(['content/tokens.css', 'content/sites/hn.css']),
      jsFiles: Object.freeze(['shared/settings.js', 'content/content.js'])
    }),
    gdocs: Object.freeze({
      id: 'gdocs',
      name: 'Google Docs',
      shortName: 'Docs',
      domain: 'docs.google.com',
      url: 'https://docs.google.com/document/',
      settingKey: 'enableGdocs',
      matchPatterns: Object.freeze([
        'https://docs.google.com/',
        'https://docs.google.com/u/*',
        'https://docs.google.com/document/*'
      ]),
      cssFiles: Object.freeze(['content/tokens.css', 'content/sites/gdocs.css']),
      jsFiles: Object.freeze(['shared/settings.js', 'content/content.js'])
    }),
    x: Object.freeze({
      id: 'x',
      name: 'X (Twitter)',
      shortName: 'X',
      domain: 'x.com',
      url: 'https://x.com',
      settingKey: 'enableX',
      matchPatterns: Object.freeze(['https://x.com/*', 'https://twitter.com/*']),
      cssFiles: Object.freeze(['content/tokens.css', 'content/sites/x.css']),
      jsFiles: Object.freeze([
        'shared/settings.js',
        'content/content.js',
        'content/sites/x-observer.js'
      ])
    }),
    pg: Object.freeze({
      id: 'pg',
      name: 'Paul Graham',
      shortName: 'PG',
      domain: 'paulgraham.com',
      url: 'https://paulgraham.com/articles.html',
      settingKey: 'enablePg',
      matchPatterns: Object.freeze([
        'https://paulgraham.com/*',
        'https://www.paulgraham.com/*'
      ]),
      cssFiles: Object.freeze(['content/tokens.css', 'content/sites/pg.css']),
      jsFiles: Object.freeze([
        'shared/settings.js',
        'content/content.js',
        'content/sites/pg-reader.js'
      ])
    }),
    gutenberg: Object.freeze({
      id: 'gutenberg',
      name: 'Project Gutenberg',
      shortName: 'Books',
      domain: 'gutenberg.org',
      url: 'https://www.gutenberg.org',
      settingKey: 'enableGutenberg',
      matchPatterns: Object.freeze([
        'https://gutenberg.org/*',
        'https://www.gutenberg.org/*'
      ]),
      cssFiles: Object.freeze(['content/tokens.css', 'content/sites/gutenberg.css']),
      jsFiles: Object.freeze([
        'shared/settings.js',
        'content/content.js',
        'content/sites/gutenberg-reader.js'
      ])
    })
  });

  /**
   * Resolves which supported site matches a given hostname and pathname.
   */
  function detectSiteFromLocation(hostname, pathname = '/') {
    const host = (hostname || '').toLowerCase();
    if (host === 'news.ycombinator.com') {
      return 'hn';
    }
    if (host === 'docs.google.com') {
      const isOtherWorkspaceApp = EXCLUDED_DOCS_PREFIXES.some((prefix) =>
        pathname.startsWith(prefix)
      );
      return isOtherWorkspaceApp ? null : 'gdocs';
    }
    if (
      host === 'x.com' ||
      host.endsWith('.x.com') ||
      host === 'twitter.com' ||
      host.endsWith('.twitter.com')
    ) {
      return 'x';
    }
    if (host === 'paulgraham.com' || host.endsWith('.paulgraham.com')) {
      return 'pg';
    }
    if (host === 'gutenberg.org' || host.endsWith('.gutenberg.org')) {
      return 'gutenberg';
    }
    return null;
  }

  /**
   * Determines whether dark mode is active for a specific site given current settings.
   */
  function isSiteActive(settings, siteId) {
    if (!settings || settings.enabled === false) {
      return false;
    }
    const site = SITES[siteId];
    if (!site) {
      return Boolean(settings.enabled !== false);
    }
    return settings[site.settingKey] !== false;
  }

  /**
   * Returns preferred Chrome storage area (sync with fallback to local).
   */
  function getStorageArea() {
    return chrome.storage.sync || chrome.storage.local;
  }

  /**
   * Loads merged user settings with defaults.
   */
  async function loadSettings() {
    try {
      const storageArea = getStorageArea();
      const stored = await storageArea.get(DEFAULT_SETTINGS);
      return { ...DEFAULT_SETTINGS, ...stored };
    } catch (err) {
      console.warn('[Dark Mode] Could not load settings, using defaults:', err);
      return { ...DEFAULT_SETTINGS };
    }
  }

  globalThis.DarkModeConfig = Object.freeze({
    DEFAULT_SETTINGS,
    ACCENT_COLORS,
    EXCLUDED_DOCS_PREFIXES,
    HOST_PERMISSION_ORIGINS,
    SITES,
    detectSiteFromLocation,
    isSiteActive,
    getStorageArea,
    loadSettings
  });
})();
