/**
 * Dark Mode Suite - Popup Script
 * Handles real-time customization, host permission checks, retro-injection,
 * and state persistence across Hacker News, Google Docs, and X.com.
 */

(() => {
  'use strict';

  const {
    DEFAULT_SETTINGS,
    ACCENT_COLORS,
    HOST_PERMISSION_ORIGINS,
    SITES,
    getStorageArea,
    loadSettings
  } = globalThis.DarkModeConfig;

  const REQUIRED_ORIGINS = [...HOST_PERMISSION_ORIGINS];

  // DOM Elements
  const toggleEnabled = document.getElementById('toggle-enabled');
  const settingsGroup = document.getElementById('settings-group');
  const brandSubtitle = document.getElementById('brand-subtitle');
  const permissionBanner = document.getElementById('permission-banner');
  const grantPermissionsBtn = document.getElementById('grant-permissions-btn');
  const toggleSiteHn = document.getElementById('toggle-site-hn');
  const toggleSiteGdocs = document.getElementById('toggle-site-gdocs');
  const toggleSiteX = document.getElementById('toggle-site-x');
  const toggleSitePg = document.getElementById('toggle-site-pg');
  const toggleSiteGutenberg = document.getElementById('toggle-site-gutenberg');
  const themeButtons = document.querySelectorAll('.theme-btn');
  const accentButtons = document.querySelectorAll('.accent-btn');
  const toggleDocsCanvas = document.getElementById('toggle-docs-canvas');
  const toggleGuides = document.getElementById('toggle-guides');
  const toggleDimVisited = document.getElementById('toggle-dim-visited');
  const toggleFont = document.getElementById('toggle-font');
  const toggleWidth = document.getElementById('toggle-width');
  const toggleHeader = document.getElementById('toggle-header');
  const shortcutBadge = document.querySelector('.shortcut-badge');
  const geminiApiKeyInput = document.getElementById('gemini-api-key');
  const geminiModelSelect = document.getElementById('gemini-model');
  const saveGeminiBtn = document.getElementById('save-gemini-btn');
  const geminiStatus = document.getElementById('gemini-status');

  function updatePopupAccentColor(accent) {
    const color = ACCENT_COLORS[accent] || ACCENT_COLORS.blue;
    document.documentElement.style.setProperty('--accent-active', color);
  }

  function renderSettings(settings) {
    toggleEnabled.checked = settings.enabled !== false;
    settingsGroup.classList.toggle('disabled', !toggleEnabled.checked);

    toggleSiteHn.checked = settings.enableHn !== false;
    toggleSiteGdocs.checked = settings.enableGdocs !== false;
    toggleSiteX.checked = settings.enableX !== false;
    toggleSitePg.checked = settings.enablePg !== false;
    toggleSiteGutenberg.checked = settings.enableGutenberg !== false;

    const currentTheme = settings.theme || DEFAULT_SETTINGS.theme;
    themeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === currentTheme);
    });

    const currentAccent = settings.accent || DEFAULT_SETTINGS.accent;
    accentButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.accent === currentAccent);
    });
    updatePopupAccentColor(currentAccent);

    toggleDocsCanvas.checked = settings.docsInvertCanvas !== false;
    toggleGuides.checked = settings.commentGuides !== false;
    toggleDimVisited.checked = settings.dimVisited !== false;
    toggleFont.checked = (settings.font || DEFAULT_SETTINGS.font) !== 'classic';
    toggleWidth.checked = (settings.maxWidth || DEFAULT_SETTINGS.maxWidth) === 'comfortable';
    toggleHeader.checked = (settings.headerStyle || DEFAULT_SETTINGS.headerStyle) === 'dark';
  }

  async function saveSetting(delta) {
    try {
      await getStorageArea().set(delta);
    } catch (err) {
      console.error('[Dark Mode] Failed to save setting:', err);
    }
  }

  async function checkHostPermissions() {
    try {
      const granted = await chrome.permissions.contains({
        origins: REQUIRED_ORIGINS
      });
      if (permissionBanner) {
        permissionBanner.hidden = granted;
      }
      return granted;
    } catch {
      return true;
    }
  }

  function highlightCurrentSite(siteId) {
    if (!siteId || !SITES[siteId]) return;
    const badge = document.getElementById(`badge-${siteId}`);
    const row = document.querySelector(`[data-site-row="${siteId}"]`);
    if (badge) badge.hidden = false;
    if (row) row.classList.add('current-site');
    if (brandSubtitle) {
      brandSubtitle.textContent = `Active on ${SITES[siteId].name}`;
    }
  }

  async function checkPlatformAndActiveTab() {
    if (shortcutBadge && navigator.userAgent?.includes('Mac')) {
      shortcutBadge.textContent = '⌥ + ⇧ + D';
    }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return;

      try {
        const response = await chrome.tabs.sendMessage(tab.id, {
          type: 'GET_THEME_STATUS'
        });
        highlightCurrentSite(response?.site);
      } catch {
        // Tab might have been open prior to extension reload; ask service worker to inject
        await chrome.runtime.sendMessage({ type: 'ENSURE_INJECTED' });
        const retryResponse = await chrome.tabs.sendMessage(tab.id, {
          type: 'GET_THEME_STATUS'
        });
        highlightCurrentSite(retryResponse?.site);
      }
    } catch {
      // Active tab is not a supported site
    }
  }

  function setupListeners() {
    if (grantPermissionsBtn) {
      grantPermissionsBtn.addEventListener('click', async () => {
        // Must invoke chrome.permissions.request synchronously on user gesture before any await
        const requestPromise = chrome.permissions.request({
          origins: REQUIRED_ORIGINS
        });
        try {
          const granted = await requestPromise;
          if (granted) {
            if (permissionBanner) permissionBanner.hidden = true;
            await chrome.runtime.sendMessage({ type: 'ENSURE_INJECTED' });
            await checkPlatformAndActiveTab();
          }
        } catch (err) {
          console.error('[Dark Mode] Permission request failed:', err);
        }
      });
    }

    toggleEnabled.addEventListener('change', async () => {
      const isEnabled = toggleEnabled.checked;
      settingsGroup.classList.toggle('disabled', !isEnabled);
      await saveSetting({ enabled: isEnabled });
    });

    toggleSiteHn.addEventListener('change', async () => {
      await saveSetting({ enableHn: toggleSiteHn.checked });
    });

    toggleSiteGdocs.addEventListener('change', async () => {
      await saveSetting({ enableGdocs: toggleSiteGdocs.checked });
    });

    toggleSiteX.addEventListener('change', async () => {
      await saveSetting({ enableX: toggleSiteX.checked });
    });

    toggleSitePg.addEventListener('change', async () => {
      await saveSetting({ enablePg: toggleSitePg.checked });
    });

    toggleSiteGutenberg.addEventListener('change', async () => {
      await saveSetting({ enableGutenberg: toggleSiteGutenberg.checked });
    });

    themeButtons.forEach((btn) => {
      btn.addEventListener('click', async () => {
        const theme = btn.dataset.theme;
        themeButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        await saveSetting({ theme });
      });
    });

    accentButtons.forEach((btn) => {
      btn.addEventListener('click', async () => {
        const accent = btn.dataset.accent;
        accentButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        updatePopupAccentColor(accent);
        await saveSetting({ accent });
      });
    });

    toggleDocsCanvas.addEventListener('change', async () => {
      await saveSetting({ docsInvertCanvas: toggleDocsCanvas.checked });
    });

    toggleGuides.addEventListener('change', async () => {
      await saveSetting({ commentGuides: toggleGuides.checked });
    });

    toggleDimVisited.addEventListener('change', async () => {
      await saveSetting({ dimVisited: toggleDimVisited.checked });
    });

    toggleFont.addEventListener('change', async () => {
      const font = toggleFont.checked ? 'apple' : 'classic';
      await saveSetting({ font });
    });

    toggleWidth.addEventListener('change', async () => {
      const maxWidth = toggleWidth.checked ? 'comfortable' : 'full';
      await saveSetting({ maxWidth });
    });

    toggleHeader.addEventListener('change', async () => {
      const headerStyle = toggleHeader.checked ? 'dark' : 'classic';
      await saveSetting({ headerStyle });
    });

    if (saveGeminiBtn) {
      saveGeminiBtn.addEventListener('click', saveGeminiSettings);
    }

    if (geminiApiKeyInput) {
      geminiApiKeyInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          saveGeminiSettings();
        }
      });
    }

    if (geminiModelSelect) {
      geminiModelSelect.addEventListener('change', saveGeminiSettings);
    }
  }

  async function loadGeminiSettings() {
    if (!geminiApiKeyInput || !geminiModelSelect) return;
    try {
      const { geminiApiKey = '', geminiModel = 'gemini-3.8-flash' } =
        await chrome.storage.local.get(['geminiApiKey', 'geminiModel']);
      geminiApiKeyInput.value = geminiApiKey;
      geminiModelSelect.value = geminiModel;
      if (geminiStatus) {
        if (geminiApiKey) {
          geminiStatus.textContent = 'API key saved locally.';
        } else {
          const status = await chrome.runtime
            .sendMessage({ type: 'GET_GEMINI_KEY_STATUS' })
            .catch(() => null);
          geminiStatus.textContent = status?.hasWorkspaceKey
            ? 'Using workspace Gemini key (override optional).'
            : 'Enter a Gemini API key to translate Gutenberg books.';
        }
      }
    } catch (err) {
      console.error('[Dark Mode] Failed to load Gemini settings:', err);
    }
  }

  async function saveGeminiSettings() {
    if (!geminiApiKeyInput || !geminiModelSelect) return;
    const geminiApiKey = geminiApiKeyInput.value.trim();
    const geminiModel = geminiModelSelect.value || 'gemini-3.8-flash';
    try {
      await chrome.storage.local.set({ geminiApiKey, geminiModel });
      if (geminiStatus) {
        geminiStatus.textContent = geminiApiKey
          ? `Saved locally (${geminiModel}).`
          : 'Key cleared.';
      }
    } catch (err) {
      console.error('[Dark Mode] Failed to save Gemini settings:', err);
      if (geminiStatus) {
        geminiStatus.textContent = 'Failed to save locally.';
      }
    }
  }

  async function init() {
    setupListeners();
    const settings = await loadSettings();
    renderSettings(settings);
    await loadGeminiSettings();
    await checkHostPermissions();
    await checkPlatformAndActiveTab();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
