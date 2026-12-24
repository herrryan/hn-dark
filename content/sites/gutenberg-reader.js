/**
 * Dark Mode Suite - Project Gutenberg Book Reader Enhancer (gutenberg.org)
 * Organizes long single-page Project Gutenberg HTML books with:
 * - Sticky reader bar (title, live chapter tracker, A-/A+ font scaling, Prev/Next chapter)
 * - Slide-over Table of Contents drawer with instant chapter filter
 * - Collapsible Project Gutenberg legal header & footer (#pg-header / #pg-footer)
 * - Auto-saved reading progress per book with 1-click resume toast
 * Non-destructive: toggling dark mode off hides .dm-gb-only nodes and restores original layout.
 */

(() => {
  'use strict';

  if (globalThis.__dmGutenbergReaderInitialized) return;
  globalThis.__dmGutenbergReaderInitialized = true;

  const FONT_SCALE_KEY = 'dm_gb_font_scale';
  const MIN_SCALE = 0.85;
  const MAX_SCALE = 1.4;
  const SCALE_STEP = 0.08;
  const HEADER_ANCHOR_Y = 88; // Sticky reader header (72px) + breathing room
  const MIN_RESUME_SCROLL_Y = 150;
  const ZH_CACHE_VERSION = 3;
  const ZH_CACHE_INDEX_KEY = 'dm_gb_zh_cache_index';
  const ZH_CACHE_MAX_BOOKS = 8;
  const ZH_LOOKAHEAD_PX = 200;
  const ZH_SETTLE_DELAY_MS = 180;
  const ZH_BATCH_SIZE = 5;

  function isBookPage() {
    const path = window.location.pathname.toLowerCase();
    if (
      path.includes('/cache/epub/') ||
      path.includes('/files/') ||
      path.endsWith('.html') ||
      path.endsWith('.htm')
    ) {
      return Boolean(
        document.getElementById('pg-header') ||
          document.getElementById('pg-footer') ||
          document.querySelectorAll('body p').length >= 15
      );
    }
    return Boolean(document.getElementById('pg-header') && document.getElementById('pg-footer'));
  }

  function extractBookMeta() {
    const titleEl = document.getElementById('pg-title-no-subtitle');
    let title = titleEl?.textContent?.trim() || '';
    if (!title) {
      title = (document.title || '')
        .replace(/^The Project Gutenberg eBook of\s+/i, '')
        .replace(/,\s*by\s+.+$/i, '')
        .replace(/\|\s*Project Gutenberg$/i, '')
        .trim();
    }
    if (!title) {
      title = document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() || 'Project Gutenberg';
    }

    const authorMatch = (document.getElementById('pg-machine-header')?.textContent || '').match(
      /Author:\s*([^\n\r]+)/i
    );
    const author = authorMatch ? authorMatch[1].trim() : '';

    return { title, author };
  }

  function wrapBoilerplateSection(sectionId, label) {
    const section = document.getElementById(sectionId);
    if (!section || section.closest('details.dm-gb-boilerplate')) return;

    const details = document.createElement('details');
    details.className = 'dm-gb-boilerplate';

    const summary = document.createElement('summary');
    summary.className = 'dm-gb-only';
    summary.textContent = `${label} ▾`;

    section.parentNode?.insertBefore(details, section);
    details.append(summary, section);
  }

  /**
   * Builds a clean, deduplicated chapter list from Gutenberg anchors, headings, and TOC links.
   */
  function collectChapters() {
    const chapters = [];
    const seenIds = new Set();

    // 1. Prefer internal TOC links (pginternal) pointing to chapter anchors (e.g. #I..#XX in pg21959)
    const tocLinks = [...document.querySelectorAll('a.pginternal[href^="#"]')];
    for (const link of tocLinks) {
      const targetId = link.getAttribute('href')?.slice(1);
      if (!targetId || seenIds.has(targetId)) continue;
      if (/^(illus|fig|fn|footnote|page|pg)/i.test(targetId)) continue;

      const targetEl =
        document.getElementById(targetId) ||
        document.querySelector(`a[name="${CSS.escape(targetId)}"]`);
      if (!targetEl) continue;
      if (targetEl.closest('#pg-header, #pg-footer')) continue;

      if (!targetEl.id) targetEl.id = targetId;

      const parentP = link.closest('p, li, td');
      const rawLine = (parentP?.textContent || link.textContent || '')
        .replace(/\s+/g, ' ')
        .trim();
      const shortLabel = (link.textContent || targetId).replace(/\s+/g, ' ').trim();

      // Capture optional subtitle/epigraph on next .content2 sibling (common in Gutenberg letter books)
      let subtitle = '';
      if (rawLine.length > shortLabel.length + 4) {
        subtitle = rawLine.slice(shortLabel.length).replace(/^[\s.:–—-]+/, '').trim();
      } else if (parentP?.nextElementSibling?.classList.contains('content2')) {
        subtitle = parentP.nextElementSibling.textContent?.replace(/\s+/g, ' ').trim() || '';
      }
      subtitle = subtitle.replace(/\s*\d+\s*$/, '').trim();

      seenIds.add(targetId);
      const cleanLabel = shortLabel.replace(/\.$/, '');
      chapters.push({
        id: targetId,
        label: /^[IVXLCDM0-9]+$/i.test(cleanLabel) ? `Chapter ${cleanLabel}` : cleanLabel,
        subtitle,
        element: targetEl
      });
    }

    // 2. Fallback to semantic headings (h2, h3, .chapter) if no structured TOC links existed
    if (chapters.length < 2) {
      const headings = [...document.querySelectorAll('h2, h3, .chapter')];
      let idx = 0;
      for (const h of headings) {
        if (h.closest('#pg-header, #pg-footer')) continue;
        const text = (h.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || text.length > 140) continue;
        if (/^(contents|illustrations|table of contents)$/i.test(text)) continue;

        let id = h.id || h.querySelector('a[id], a[name]')?.getAttribute('id') || '';
        if (!id) {
          idx += 1;
          id = `dm-gb-ch-${idx}`;
          h.id = id;
        }
        if (seenIds.has(id)) continue;
        seenIds.add(id);

        chapters.push({
          id,
          label: text,
          subtitle: '',
          element: h
        });
      }
    }

    return chapters;
  }

  function injectProgressBar() {
    if (document.getElementById('dm-gb-progress')) return;
    const bar = document.createElement('div');
    bar.id = 'dm-gb-progress';
    bar.className = 'dm-gb-only';
    bar.setAttribute('aria-hidden', 'true');
    document.body.prepend(bar);

    if (!globalThis.CSS?.supports?.('animation-timeline', 'scroll()')) {
      let ticking = false;
      window.addEventListener(
        'scroll',
        () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            ticking = false;
            const scrollable = document.documentElement.scrollHeight - window.innerHeight;
            const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
            bar.style.transform = `scaleX(${ratio})`;
          });
        },
        { passive: true }
      );
    }
  }

  async function loadFontScale() {
    try {
      const stored = await chrome.storage.local.get({ [FONT_SCALE_KEY]: 1 });
      const val = Number(stored[FONT_SCALE_KEY]);
      return Number.isFinite(val) ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, val)) : 1;
    } catch {
      return 1;
    }
  }

  async function saveFontScale(scale) {
    document.documentElement.style.setProperty('--dm-gb-font-scale', String(scale));
    try {
      await chrome.storage.local.set({ [FONT_SCALE_KEY]: scale });
    } catch {
      // Ignore storage errors
    }
  }

  function getBookStorageKey() {
    return `dm_gb_pos:${window.location.pathname}`;
  }

  function getZhCacheStorageKey() {
    return `dm_gb_zh_cache:${window.location.pathname}`;
  }

  function hashTextKey(text) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return `${(hash >>> 0).toString(36)}:${text.length}`;
  }

  async function loadBookZhCache() {
    try {
      const key = getZhCacheStorageKey();
      const stored = await chrome.storage.local.get(key);
      const record = stored[key];
      if (record?.version === ZH_CACHE_VERSION && record.entries && typeof record.entries === 'object') {
        return new Map(Object.entries(record.entries));
      }
    } catch {
      // Ignore storage errors
    }
    return new Map();
  }

  async function saveBookZhCache(cacheMap) {
    const key = getZhCacheStorageKey();
    const now = Date.now();
    const payload = {
      version: ZH_CACHE_VERSION,
      updatedAt: now,
      entries: Object.fromEntries(cacheMap)
    };

    try {
      const idxStored = await chrome.storage.local.get({ [ZH_CACHE_INDEX_KEY]: [] });
      let index = Array.isArray(idxStored[ZH_CACHE_INDEX_KEY]) ? idxStored[ZH_CACHE_INDEX_KEY] : [];
      index = index.filter((item) => item && item.key !== key);
      index.push({ key, updatedAt: now });

      const toRemove = [];
      while (index.length > ZH_CACHE_MAX_BOOKS) {
        const oldest = index.shift();
        if (oldest?.key) toRemove.push(oldest.key);
      }
      if (toRemove.length > 0) {
        await chrome.storage.local.remove(toRemove);
      }

      try {
        await chrome.storage.local.set({ [key]: payload, [ZH_CACHE_INDEX_KEY]: index });
      } catch {
        // Evict one extra cached book on quota failure and retry once
        if (index.length > 1) {
          const evicted = index.shift();
          if (evicted?.key) await chrome.storage.local.remove(evicted.key);
          await chrome.storage.local.set({ [key]: payload, [ZH_CACHE_INDEX_KEY]: index });
        }
      }
    } catch {
      // Ignore storage quota or invalidated-context errors
    }
  }

  function isNearReadingViewport(el) {
    const visibleEl = getVisibleAnchorElement(el) || el;
    if (!visibleEl || !el?.isConnected) return false;
    const rect = visibleEl.getBoundingClientRect();
    return rect.height > 0 && rect.bottom > HEADER_ANCHOR_Y && rect.top <= window.innerHeight + ZH_LOOKAHEAD_PX;
  }

  function normalizeBlockText(el) {
    return (el?.textContent || '').replace(/\s+/g, ' ').trim();
  }

  const CONTENT_BLOCK_SELECTOR = 'body p, .centerbox2, h1, h2, h3';

  function isContentBlockElement(el) {
    if (!el || !el.matches?.(CONTENT_BLOCK_SELECTOR)) return false;
    if (el.closest('#pg-header, #pg-footer, .dm-gb-only')) return false;
    if (el.classList.contains('dm-gb-zh')) return false;
    const txt = normalizeBlockText(el);
    if (txt.length < 4) return false;
    if (/^[IVXLCDM0-9.\s]+$/i.test(txt)) return false;
    return true;
  }

  function getContentBlocks() {
    return [...document.querySelectorAll(CONTENT_BLOCK_SELECTOR)].filter(isContentBlockElement);
  }

  function getVisibleAnchorElement(el) {
    if (!el) return null;
    if (el.getClientRects().length > 0) return el;
    const sibling = el.nextElementSibling;
    if (sibling?.classList.contains('dm-gb-zh') && sibling.getClientRects().length > 0) {
      return sibling;
    }
    return null;
  }

  function findChapterIndexAtViewport(chapters) {
    if (!chapters || chapters.length === 0) return -1;
    let current = 0;
    for (let i = 0; i < chapters.length; i += 1) {
      const top = chapters[i].element.getBoundingClientRect().top;
      if (top <= HEADER_ANCHOR_Y + 20) {
        current = i;
      } else {
        break;
      }
    }
    return current;
  }

  function captureReadingPosition(meta, chapters) {
    const scrollY = Math.max(0, Math.round(window.scrollY));
    const scrollable = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const progress = scrollable > 0 ? Number(Math.min(1, scrollY / scrollable).toFixed(4)) : 0;

    let blockIndex = -1;
    let blockOffsetRatio = 0;
    let blockSnippet = '';
    const blocks = getContentBlocks();
    for (let i = 0; i < blocks.length; i += 1) {
      const visibleEl = getVisibleAnchorElement(blocks[i]);
      if (!visibleEl) continue;
      const rect = visibleEl.getBoundingClientRect();
      if (rect.bottom > HEADER_ANCHOR_Y) {
        blockIndex = i;
        blockOffsetRatio =
          rect.height > 0
            ? Number(Math.min(1, Math.max(0, (HEADER_ANCHOR_Y - rect.top) / rect.height)).toFixed(4))
            : 0;
        blockSnippet = normalizeBlockText(blocks[i]).slice(0, 60);
        break;
      }
    }

    const chapterIdx = findChapterIndexAtViewport(chapters);
    const chapter = chapterIdx >= 0 ? chapters[chapterIdx] : null;

    return {
      scrollY,
      progress,
      hash: window.location.hash || '',
      blockIndex,
      blockOffsetRatio,
      blockSnippet,
      chapterId: chapter?.id || '',
      chapterLabel: chapter?.label || '',
      title: meta?.title || '',
      updatedAt: Date.now()
    };
  }

  function resolveSavedScrollY(saved) {
    const blocks = getContentBlocks();
    let targetEl = null;

    if (
      Number.isInteger(saved.blockIndex) &&
      saved.blockIndex >= 0 &&
      saved.blockIndex < blocks.length
    ) {
      const candidate = blocks[saved.blockIndex];
      if (!saved.blockSnippet || normalizeBlockText(candidate).startsWith(saved.blockSnippet)) {
        targetEl = candidate;
      }
    }

    if (!targetEl && saved.blockSnippet) {
      targetEl = blocks.find((el) => normalizeBlockText(el).startsWith(saved.blockSnippet)) || null;
    }

    if (targetEl) {
      const visibleEl = getVisibleAnchorElement(targetEl) || targetEl;
      const rect = visibleEl.getBoundingClientRect();
      if (rect.height > 0 || rect.top !== 0) {
        const offset = (Number(saved.blockOffsetRatio) || 0) * rect.height;
        return Math.max(0, Math.round(window.scrollY + rect.top - HEADER_ANCHOR_Y + offset));
      }
    }

    const scrollable = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (typeof saved.progress === 'number' && saved.progress > 0 && saved.progress <= 1 && scrollable > 0) {
      return Math.max(0, Math.round(saved.progress * scrollable));
    }

    if (typeof saved.scrollY === 'number' && saved.scrollY > 0) {
      return Math.max(0, Math.round(saved.scrollY));
    }

    return 0;
  }

  function formatResumeLabel(saved) {
    const pct =
      typeof saved.progress === 'number' && Number.isFinite(saved.progress)
        ? `${Math.round(saved.progress * 100)}%`
        : '';
    if (saved.chapterLabel && pct) return `${saved.chapterLabel} · ${pct}`;
    if (saved.chapterLabel) return saved.chapterLabel;
    if (pct) return pct;
    return 'where you left off';
  }

  function showResumeToast(text, actionLabel, onAction, durationMs) {
    document.querySelector('.dm-gb-resume-toast')?.remove();

    const toast = document.createElement('div');
    toast.className = 'dm-gb-resume-toast dm-gb-only';
    toast.setAttribute('role', 'status');

    const msg = document.createElement('span');
    msg.textContent = text;

    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'dm-gb-btn dm-gb-btn-primary';
    actionBtn.textContent = actionLabel;
    actionBtn.addEventListener('click', () => {
      onAction();
      toast.remove();
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dm-gb-btn';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Dismiss resume notice');
    closeBtn.addEventListener('click', () => toast.remove());

    toast.append(msg, actionBtn, closeBtn);
    document.body.appendChild(toast);

    window.setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, durationMs);
  }

  async function restoreOrOfferResume(controller) {
    const finishReady = () => {
      controller?.syncActiveChapter();
      controller?.enablePersistence();
    };

    try {
      const key = getBookStorageKey();
      const stored = await chrome.storage.local.get(key);
      const saved = stored[key];
      const hasSavedSpot =
        saved &&
        ((Number.isInteger(saved.blockIndex) && saved.blockIndex > 0) ||
          (typeof saved.scrollY === 'number' && saved.scrollY >= MIN_RESUME_SCROLL_Y));

      if (!hasSavedSpot) {
        finishReady();
        return;
      }

      const currentHash = window.location.hash || '';
      const savedHash = saved.hash || '';
      const label = formatResumeLabel(saved);
      const shouldAutoRestore = !currentHash || currentHash === savedHash;

      if (!shouldAutoRestore) {
        finishReady();
        showResumeToast(
          `Resume at ${label}?`,
          'Resume',
          () => {
            window.scrollTo({ top: resolveSavedScrollY(saved), behavior: 'instant' });
            controller?.syncActiveChapter();
            controller?.scheduleSave();
          },
          15000
        );
        return;
      }

      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }

      let userMoved = false;
      const moveEvents = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
      const markUserMoved = () => {
        userMoved = true;
        for (const ev of moveEvents) window.removeEventListener(ev, markUserMoved);
        controller?.enablePersistence();
      };
      for (const ev of moveEvents) {
        window.addEventListener(ev, markUserMoved, { once: true, passive: true });
      }

      const applyRestore = () => {
        if (userMoved) return;
        const targetY = resolveSavedScrollY(saved);
        if (targetY >= MIN_RESUME_SCROLL_Y || (Number.isInteger(saved.blockIndex) && saved.blockIndex > 0)) {
          window.scrollTo({ top: targetY, behavior: 'instant' });
        }
        controller?.syncActiveChapter();
      };

      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            applyRestore();
            controller?.enablePersistence();
            resolve();
          });
        });
      });

      // Re-align once after late-loading illustrations if the user has not scrolled away
      if (document.readyState !== 'complete') {
        window.addEventListener('load', applyRestore, { once: true });
      }

      if (!userMoved && window.scrollY >= MIN_RESUME_SCROLL_Y) {
        showResumeToast(
          `Resumed · ${label}`,
          currentHash ? `Go to ${currentHash}` : 'Top',
          () => {
            markUserMoved();
            if (currentHash) {
              const id = currentHash.slice(1);
              const hashEl =
                document.getElementById(id) ||
                document.querySelector(`a[name="${CSS.escape(id)}"]`);
              if (hashEl) {
                hashEl.scrollIntoView({ behavior: 'instant', block: 'start' });
              } else {
                window.scrollTo({ top: 0, behavior: 'instant' });
              }
            } else {
              window.scrollTo({ top: 0, behavior: 'instant' });
            }
            controller?.syncActiveChapter();
            controller?.scheduleSave();
          },
          7000
        );
      }
    } catch {
      finishReady();
    }
  }

  async function buildReaderChrome(meta, chapters) {
    if (document.querySelector('.dm-gb-header')) return;

    let currentScale = await loadFontScale();
    document.documentElement.style.setProperty('--dm-gb-font-scale', String(currentScale));

    const bodyWords = (document.body.innerText || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const totalMinutes = Math.max(1, Math.round(bodyWords / 230));

    // Sticky Reader Header
    const header = document.createElement('header');
    header.className = 'dm-gb-header dm-gb-only';

    const inner = document.createElement('div');
    inner.className = 'dm-gb-header-inner';

    const left = document.createElement('div');
    left.className = 'dm-gb-header-left';

    const tocBtn = document.createElement('button');
    tocBtn.type = 'button';
    tocBtn.className = 'dm-gb-btn dm-gb-btn-primary';
    tocBtn.textContent = chapters.length > 0 ? `Chapters (${chapters.length})` : 'Book Info';
    tocBtn.setAttribute('aria-expanded', 'false');

    const titleWrap = document.createElement('div');
    titleWrap.className = 'dm-gb-title-wrap';

    const titleEl = document.createElement('span');
    titleEl.className = 'dm-gb-book-title';
    titleEl.textContent = meta.author ? `${meta.title} — ${meta.author}` : meta.title;

    const statusEl = document.createElement('span');
    statusEl.className = 'dm-gb-chapter-status';
    statusEl.textContent = `${totalMinutes} min read · ${bodyWords.toLocaleString()} words`;

    titleWrap.append(titleEl, statusEl);
    left.append(tocBtn, titleWrap);

    const controls = document.createElement('div');
    controls.className = 'dm-gb-controls';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'dm-gb-btn';
    prevBtn.textContent = '‹ Prev';
    prevBtn.title = 'Previous chapter';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'dm-gb-btn';
    nextBtn.textContent = 'Next ›';
    nextBtn.title = 'Next chapter';

    const decFontBtn = document.createElement('button');
    decFontBtn.type = 'button';
    decFontBtn.className = 'dm-gb-btn';
    decFontBtn.textContent = 'A−';
    decFontBtn.title = 'Decrease font size';
    decFontBtn.setAttribute('aria-label', 'Decrease font size');

    const incFontBtn = document.createElement('button');
    incFontBtn.type = 'button';
    incFontBtn.className = 'dm-gb-btn';
    incFontBtn.textContent = 'A+';
    incFontBtn.title = 'Increase font size';
    incFontBtn.setAttribute('aria-label', 'Increase font size');

    // Chinese translation toggle: off -> bilingual -> zh-only -> off (viewport-only + local cache)
    const zhBtn = document.createElement('button');
    zhBtn.type = 'button';
    zhBtn.className = 'dm-gb-btn';
    zhBtn.textContent = '译 中文';
    zhBtn.title = 'Translate visible paragraphs to Chinese (cached locally). Hover a paragraph to translate just that one.';

    let zhMode = 'off'; // 'off' | 'bilingual' | 'zh-only'
    document.documentElement.setAttribute('data-dm-gb-zh', zhMode);
    let translateObserver = null;
    const pendingVisible = new Set();
    const pinnedQueue = [];
    let translatingActive = false;
    let settleTimer = 0;
    let activeChapterIndex = -1;

    let zhCache = null;
    let zhCachePromise = null;
    let zhCacheDirty = false;
    let zhCacheSaveTimer = 0;

    async function ensureZhCache() {
      if (zhCache) return zhCache;
      if (!zhCachePromise) {
        zhCachePromise = (async () => {
          const map = await loadBookZhCache();
          zhCache = map;
          return map;
        })();
      }
      return await zhCachePromise;
    }

    function flushZhCache() {
      if (zhCacheSaveTimer) {
        window.clearTimeout(zhCacheSaveTimer);
        zhCacheSaveTimer = 0;
      }
      if (!zhCacheDirty || !zhCache) return;
      zhCacheDirty = false;
      void saveBookZhCache(zhCache);
    }

    function scheduleZhCachePersist() {
      zhCacheDirty = true;
      if (zhCacheSaveTimer) window.clearTimeout(zhCacheSaveTimer);
      zhCacheSaveTimer = window.setTimeout(flushZhCache, 300);
    }

    function ensureZhBox(el) {
      let box = el.nextElementSibling;
      if (!box || !box.classList.contains('dm-gb-zh')) {
        box = document.createElement('div');
        box.className = 'dm-gb-zh dm-gb-only';
        box.setAttribute('lang', 'zh-CN');
        el.insertAdjacentElement('afterend', box);
      }
      return box;
    }

    function applyTranslationToBlock(el, zh, pin = false) {
      const box = ensureZhBox(el);
      box.textContent = zh;
      box.dataset.state = 'done';
      if (pin) box.dataset.pinned = 'true';
      el.dataset.dmGbZhState = 'done';
      el.setAttribute('data-dm-gb-has-zh', 'true');
      pendingVisible.delete(el);
    }

    function hydrateBlockFromCache(el, cache, pin = false) {
      if (!cache) return false;
      const text = normalizeBlockText(el);
      if (!text) return false;
      const cached = cache.get(hashTextKey(text));
      if (typeof cached !== 'string' || !cached) return false;
      applyTranslationToBlock(el, cached, pin);
      return true;
    }

    function pickNextTranslationBatch(cache) {
      const batch = [];
      const seen = new Set();

      // 1. Prioritize explicit single-paragraph on-demand requests
      while (pinnedQueue.length > 0 && batch.length < ZH_BATCH_SIZE) {
        const req = pinnedQueue.shift();
        const el = req?.el;
        if (!el || !el.isConnected || seen.has(el)) continue;
        if (el.dataset.dmGbZhState === 'done') {
          if (req.pin) ensureZhBox(el).dataset.pinned = 'true';
          continue;
        }
        if (hydrateBlockFromCache(el, cache, Boolean(req.pin))) continue;
        const text = normalizeBlockText(el);
        if (!text) continue;
        const box = ensureZhBox(el);
        if (req.pin) box.dataset.pinned = 'true';
        seen.add(el);
        batch.push({ el, text, hash: hashTextKey(text), box, pin: Boolean(req.pin) });
      }

      if (zhMode === 'off' || batch.length >= ZH_BATCH_SIZE) {
        return batch;
      }

      // 2. Prune scrolled-past blocks and pick only currently visible / lookahead blocks top-to-bottom
      const candidates = [];
      for (const el of [...pendingVisible]) {
        if (!el?.isConnected || el.dataset.dmGbZhState === 'done' || el.dataset.dmGbZhState === 'loading') {
          pendingVisible.delete(el);
          continue;
        }
        if (!isNearReadingViewport(el)) {
          pendingVisible.delete(el);
          continue;
        }
        if (hydrateBlockFromCache(el, cache, false)) continue;
        if (seen.has(el)) continue;
        const rect = (getVisibleAnchorElement(el) || el).getBoundingClientRect();
        candidates.push({ el, top: rect.top });
      }

      candidates.sort((a, b) => a.top - b.top);
      for (const { el } of candidates) {
        if (batch.length >= ZH_BATCH_SIZE) break;
        const text = normalizeBlockText(el);
        if (!text) {
          pendingVisible.delete(el);
          continue;
        }
        pendingVisible.delete(el);
        seen.add(el);
        batch.push({ el, text, hash: hashTextKey(text), box: ensureZhBox(el), pin: false });
      }

      return batch;
    }

    async function processTranslationQueue() {
      if (translatingActive) return;
      translatingActive = true;
      try {
        const cache = await ensureZhCache();
        while (true) {
          const batchEls = pickNextTranslationBatch(cache);
          if (batchEls.length === 0) break;

          for (const item of batchEls) {
            item.el.dataset.dmGbZhState = 'loading';
            item.box.dataset.state = 'loading';
            item.box.textContent = 'Gemini 翻译中…';
          }

          try {
            const payload = batchEls.map((item, idx) => ({ id: idx, text: item.text }));
            const chapterIdx = findChapterIndexAtViewport(chapters);
            const activeChapter = chapterIdx >= 0 ? chapters[chapterIdx] : null;
            const context = {
              title: meta.title || '',
              author: meta.author || '',
              chapter: activeChapter
                ? [activeChapter.label, activeChapter.subtitle].filter(Boolean).join(' — ')
                : ''
            };
            const res = await chrome.runtime.sendMessage({
              type: 'TRANSLATE_ZH_BATCH',
              items: payload,
              context
            });

            if (!res?.ok) {
              const errMsg = res?.error || 'Gemini 翻译失败，请检查 API Key。';
              for (const item of batchEls) {
                item.box.textContent = `${errMsg}（点击重试）`;
                item.box.dataset.state = 'error';
                item.el.dataset.dmGbZhState = 'error';
              }
              if (res?.code === 'MISSING_KEY') {
                pendingVisible.clear();
                pinnedQueue.length = 0;
                break;
              }
              continue;
            }

            const byId = new Map((res.translations || []).map((t) => [t.id, t.zh]));
            let addedAny = false;
            batchEls.forEach((item, idx) => {
              const zh = byId.get(idx);
              if (zh) {
                cache.set(item.hash, zh);
                addedAny = true;
                applyTranslationToBlock(item.el, zh, item.pin && zhMode === 'off');
              } else {
                item.box.textContent = '翻译结果缺失（点击重试）';
                item.box.dataset.state = 'error';
                item.el.dataset.dmGbZhState = 'error';
              }
            });
            if (addedAny) scheduleZhCachePersist();
          } catch {
            for (const item of batchEls) {
              item.box.textContent = 'Gemini 翻译服务暂时不可用（点击重试）';
              item.box.dataset.state = 'error';
              item.el.dataset.dmGbZhState = 'error';
            }
          }
        }
      } finally {
        translatingActive = false;
        if (pinnedQueue.length > 0 || (zhMode !== 'off' && pendingVisible.size > 0)) {
          scheduleQueueDrain(ZH_SETTLE_DELAY_MS);
        }
      }
    }

    function scheduleQueueDrain(delayMs = ZH_SETTLE_DELAY_MS) {
      if (settleTimer) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        settleTimer = 0;
        void processTranslationQueue();
      }, delayMs);
    }

    async function startViewportTranslation() {
      if (translateObserver) translateObserver.disconnect();
      pendingVisible.clear();

      const cache = await ensureZhCache();
      if (zhMode === 'off') return;

      const blocks = getContentBlocks();
      for (const el of blocks) {
        if (!isNearReadingViewport(el)) continue;
        if (el.dataset.dmGbZhState === 'done' || el.dataset.dmGbZhState === 'loading') continue;
        if (hydrateBlockFromCache(el, cache, false)) continue;
        pendingVisible.add(el);
      }

      translateObserver = new IntersectionObserver(
        (entries) => {
          if (zhMode === 'off') return;
          let addedUncached = false;
          for (const entry of entries) {
            const el = entry.target;
            if (!entry.isIntersecting) {
              pendingVisible.delete(el);
              continue;
            }
            if (
              el.dataset.dmGbZhState === 'done' ||
              el.dataset.dmGbZhState === 'loading' ||
              el.dataset.dmGbZhState === 'error'
            ) {
              continue;
            }
            if (hydrateBlockFromCache(el, zhCache || cache, false)) continue;
            if (isNearReadingViewport(el)) {
              pendingVisible.add(el);
              addedUncached = true;
            }
          }
          if (addedUncached) {
            scheduleQueueDrain(ZH_SETTLE_DELAY_MS);
          }
        },
        { rootMargin: `0px 0px ${ZH_LOOKAHEAD_PX}px 0px` }
      );
      for (const el of blocks) translateObserver.observe(el);

      if (pendingVisible.size > 0) {
        scheduleQueueDrain(0);
      }
    }

    async function toggleSingleBlockTranslation(el) {
      if (!el || !el.isConnected) return;
      const existingBox = el.nextElementSibling?.classList.contains('dm-gb-zh')
        ? el.nextElementSibling
        : null;
      if (zhMode === 'off' && existingBox?.dataset.state === 'done' && existingBox.dataset.pinned === 'true') {
        delete existingBox.dataset.pinned;
        return;
      }
      const cache = await ensureZhCache();
      if (hydrateBlockFromCache(el, cache, zhMode === 'off')) return;
      if (el.dataset.dmGbZhState === 'done') {
        if (zhMode === 'off' && existingBox) existingBox.dataset.pinned = 'true';
        return;
      }
      pinnedQueue.push({ el, pin: zhMode === 'off' });
      void processTranslationQueue();
    }

    // Floating single-paragraph on-demand translate button (shown on hover when global mode is off)
    const paraBtn = document.createElement('button');
    paraBtn.type = 'button';
    paraBtn.className = 'dm-gb-btn dm-gb-para-btn dm-gb-only';
    paraBtn.textContent = '译';
    paraBtn.title = 'Translate this paragraph';
    paraBtn.setAttribute('aria-label', 'Translate this paragraph');
    paraBtn.hidden = true;
    let hoveredBlock = null;

    function hideParaBtn() {
      paraBtn.hidden = true;
      hoveredBlock = null;
    }

    function positionParaBtn(el) {
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0 || rect.bottom <= HEADER_ANCHOR_Y || rect.top >= window.innerHeight) {
        hideParaBtn();
        return;
      }
      hoveredBlock = el;
      const existingBox = el.nextElementSibling?.classList.contains('dm-gb-zh')
        ? el.nextElementSibling
        : null;
      paraBtn.textContent =
        existingBox?.dataset.state === 'done' && existingBox.dataset.pinned === 'true' ? '隐' : '译';
      paraBtn.style.top = `${Math.max(HEADER_ANCHOR_Y, Math.round(rect.top) + 2)}px`;
      paraBtn.style.left = `${Math.min(window.innerWidth - 40, Math.round(rect.right) + 8)}px`;
      paraBtn.hidden = false;
    }

    paraBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (hoveredBlock) {
        const target = hoveredBlock;
        void toggleSingleBlockTranslation(target);
        hideParaBtn();
      }
    });

    document.addEventListener(
      'mouseover',
      (ev) => {
        if (zhMode !== 'off') return;
        const target = ev.target;
        if (target === paraBtn || paraBtn.contains?.(target)) return;
        const block = target?.closest?.(CONTENT_BLOCK_SELECTOR);
        if (isContentBlockElement(block)) {
          positionParaBtn(block);
        } else if (hoveredBlock) {
          hideParaBtn();
        }
      },
      { passive: true }
    );

    // Click an error translation box to retry that paragraph on demand
    document.addEventListener('click', (ev) => {
      const box = ev.target?.closest?.('.dm-gb-zh[data-state="error"]');
      if (!box) return;
      const el = box.previousElementSibling;
      if (isContentBlockElement(el)) {
        delete el.dataset.dmGbZhState;
        pinnedQueue.push({ el, pin: box.dataset.pinned === 'true' });
        void processTranslationQueue();
      }
    });

    function setZhMode(nextMode) {
      zhMode = nextMode;
      document.documentElement.setAttribute('data-dm-gb-zh', zhMode);
      hideParaBtn();
      if (zhMode === 'off') {
        zhBtn.textContent = '译 中文';
        zhBtn.classList.remove('dm-gb-btn-primary');
        if (translateObserver) translateObserver.disconnect();
        if (settleTimer) {
          window.clearTimeout(settleTimer);
          settleTimer = 0;
        }
        pendingVisible.clear();
        for (const box of document.querySelectorAll('.dm-gb-zh[data-pinned="true"]')) {
          delete box.dataset.pinned;
        }
      } else if (zhMode === 'bilingual') {
        zhBtn.textContent = '双语 中/英';
        zhBtn.classList.add('dm-gb-btn-primary');
        void startViewportTranslation();
      } else {
        zhBtn.textContent = '纯中文';
        zhBtn.classList.add('dm-gb-btn-primary');
        void startViewportTranslation();
      }
    }

    zhBtn.addEventListener('click', () => {
      const next =
        zhMode === 'off' ? 'bilingual' : zhMode === 'bilingual' ? 'zh-only' : 'off';
      setZhMode(next);
    });

    decFontBtn.addEventListener('click', async () => {
      currentScale = Math.max(MIN_SCALE, Number((currentScale - SCALE_STEP).toFixed(2)));
      await saveFontScale(currentScale);
    });

    incFontBtn.addEventListener('click', async () => {
      currentScale = Math.min(MAX_SCALE, Number((currentScale + SCALE_STEP).toFixed(2)));
      await saveFontScale(currentScale);
    });

    if (chapters.length >= 2) {
      controls.append(prevBtn, nextBtn);
    }
    controls.append(zhBtn, decFontBtn, incFontBtn);
    inner.append(left, controls);
    header.appendChild(inner);

    // Slide-over TOC Drawer + Backdrop
    const backdrop = document.createElement('div');
    backdrop.className = 'dm-gb-backdrop dm-gb-only';
    backdrop.dataset.open = 'false';

    const drawer = document.createElement('aside');
    drawer.className = 'dm-gb-drawer dm-gb-only';
    drawer.dataset.open = 'false';
    drawer.setAttribute('aria-label', 'Book Table of Contents');

    const drawerHeader = document.createElement('div');
    drawerHeader.className = 'dm-gb-drawer-header';

    const drawerHeading = document.createElement('div');
    drawerHeading.className = 'dm-gb-drawer-heading';
    drawerHeading.textContent = meta.title;

    const closeDrawerBtn = document.createElement('button');
    closeDrawerBtn.type = 'button';
    closeDrawerBtn.className = 'dm-gb-btn';
    closeDrawerBtn.textContent = '✕';
    closeDrawerBtn.setAttribute('aria-label', 'Close table of contents');

    drawerHeader.append(drawerHeading, closeDrawerBtn);

    const drawerMeta = document.createElement('div');
    drawerMeta.className = 'dm-gb-drawer-meta';
    drawerMeta.textContent = `${meta.author ? `${meta.author} · ` : ''}${totalMinutes} min read · ${chapters.length} sections`;

    const searchWrap = document.createElement('div');
    searchWrap.className = 'dm-gb-drawer-search';
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Filter chapters...';
    searchInput.setAttribute('aria-label', 'Filter chapters');
    searchWrap.appendChild(searchInput);

    const tocList = document.createElement('ul');
    tocList.className = 'dm-gb-toc-list';

    const tocEntries = [];
    for (const ch of chapters) {
      const li = document.createElement('li');
      li.className = 'dm-gb-toc-item';

      const a = document.createElement('a');
      a.className = 'dm-gb-toc-link';
      a.href = `#${ch.id}`;

      const lbl = document.createElement('span');
      lbl.className = 'dm-gb-toc-label';
      lbl.textContent = ch.label;
      a.appendChild(lbl);

      if (ch.subtitle) {
        const sub = document.createElement('span');
        sub.className = 'dm-gb-toc-sub';
        sub.textContent = ch.subtitle;
        a.appendChild(sub);
      }

      a.addEventListener('click', () => setDrawerOpen(false));
      li.appendChild(a);
      tocList.appendChild(li);

      tocEntries.push({
        li,
        a,
        searchText: `${ch.label} ${ch.subtitle}`.toLowerCase()
      });
    }

    drawer.append(drawerHeader, drawerMeta, searchWrap, tocList);

    function setDrawerOpen(open) {
      drawer.dataset.open = open ? 'true' : 'false';
      backdrop.dataset.open = open ? 'true' : 'false';
      tocBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        searchInput.focus({ preventScroll: true });
      }
    }

    tocBtn.addEventListener('click', () => setDrawerOpen(drawer.dataset.open !== 'true'));
    closeDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
    backdrop.addEventListener('click', () => setDrawerOpen(false));
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && drawer.dataset.open === 'true') {
        setDrawerOpen(false);
      }
    });

    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      for (const entry of tocEntries) {
        entry.li.hidden = Boolean(q && !entry.searchText.includes(q));
      }
    });

    // Track active chapter as the user scrolls
    function setActiveChapter(index) {
      if (index === activeChapterIndex || index < 0 || index >= chapters.length) return;
      activeChapterIndex = index;
      const ch = chapters[index];
      statusEl.textContent = `${ch.label} (${index + 1}/${chapters.length}) · ${totalMinutes} min read`;
      prevBtn.disabled = index <= 0;
      nextBtn.disabled = index >= chapters.length - 1;
      tocEntries.forEach((entry, i) => {
        if (i === index) entry.a.setAttribute('aria-current', 'location');
        else entry.a.removeAttribute('aria-current');
      });
    }

    prevBtn.addEventListener('click', () => {
      const target = Math.max(0, activeChapterIndex <= 0 ? 0 : activeChapterIndex - 1);
      chapters[target]?.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    nextBtn.addEventListener('click', () => {
      const target = Math.min(chapters.length - 1, activeChapterIndex + 1);
      chapters[target]?.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    if (chapters.length > 0) {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const idx = chapters.findIndex((c) => c.element === entry.target);
              if (idx !== -1) setActiveChapter(idx);
            }
          }
        },
        { rootMargin: '-80px 0px -70% 0px', threshold: 0 }
      );
      for (const ch of chapters) observer.observe(ch.element);
      setActiveChapter(0);
    }

    // Auto-save reading position (debounced on scroll, flushed on hide/unload/hashchange)
    let canPersist = false;
    let saveTimer = 0;

    function syncActiveChapter() {
      const idx = findChapterIndexAtViewport(chapters);
      if (idx >= 0) setActiveChapter(idx);
    }

    function flushSavePosition() {
      if (!canPersist) return;
      if (saveTimer) {
        window.clearTimeout(saveTimer);
        saveTimer = 0;
      }
      syncActiveChapter();
      try {
        const snapshot = captureReadingPosition(meta, chapters);
        chrome.storage.local.set({ [getBookStorageKey()]: snapshot })?.catch?.(() => {});
      } catch {
        // Ignore storage errors (e.g. invalidated extension context after reload)
      }
    }

    function scheduleSave(delayMs = 400) {
      if (!canPersist) return;
      if (saveTimer) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(flushSavePosition, delayMs);
    }

    window.addEventListener(
      'scroll',
      () => {
        if (hoveredBlock) hideParaBtn();
        if (canPersist) {
          scheduleSave(400);
        }
      },
      { passive: true }
    );

    window.addEventListener('hashchange', () => {
      hideParaBtn();
      syncActiveChapter();
      scheduleSave(500);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushSavePosition();
        flushZhCache();
      }
    });

    window.addEventListener('pagehide', () => {
      flushSavePosition();
      flushZhCache();
    });

    document.body.prepend(backdrop, drawer, header, paraBtn);

    return {
      syncActiveChapter,
      scheduleSave,
      flushSavePosition,
      enablePersistence: () => {
        canPersist = true;
      }
    };
  }

  async function initBookReader() {
    if (!document.body || !isBookPage()) return;

    document.documentElement.setAttribute('data-dm-gb-book', 'true');
    wrapBoilerplateSection('pg-header', 'Project Gutenberg Header & Metadata');
    wrapBoilerplateSection('pg-footer', 'Project Gutenberg License & Footer');

    injectProgressBar();
    const meta = extractBookMeta();
    const chapters = collectChapters();
    const controller = await buildReaderChrome(meta, chapters);
    if (controller) {
      await restoreOrOfferResume(controller);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        void initBookReader();
      },
      { once: true }
    );
  } else {
    void initBookReader();
  }
})();
