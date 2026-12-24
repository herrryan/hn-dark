/**
 * Dark Mode Suite - Paul Graham Modern Reader Enhancer (paulgraham.com)
 * Non-destructively upgrades 1990s image-maps, GIF headlines, footnotes,
 * and essay archives into an accessible modern reading experience.
 * Toggling dark mode off hides .dm-pg-only nodes and restores original markup immediately.
 */

(() => {
  'use strict';

  if (globalThis.__dmPgReaderInitialized) return;
  globalThis.__dmPgReaderInitialized = true;

  const NON_ESSAY_PATHS = new Set([
    '/',
    '/index.html',
    '/articles.html',
    '/books.html',
    '/rss.html',
    '/ind.html',
    '/info.html',
    '/quo.html'
  ]);

  const NAV_CATALOG = new Map([
    ['articles.html', { label: 'Essays', primary: true }],
    ['books.html', { label: 'Books', primary: true }],
    ['arc.html', { label: 'Arc', primary: true }],
    ['bel.html', { label: 'Bel', primary: true }],
    ['lisp.html', { label: 'Lisp', primary: true }],
    ['faq.html', { label: 'FAQ', primary: true }],
    ['quo.html', { label: 'Quotes', primary: true }],
    ['bio.html', { label: 'Bio', primary: true }],
    ['rss.html', { label: 'RSS', primary: true }],
    ['index.html', { label: 'Home', primary: false }],
    ['antispam.html', { label: 'Spam', primary: false }],
    ['kedrosky.html', { label: 'Kedrosky', primary: false }],
    ['raq.html', { label: 'RAQ', primary: false }],
    ['ind.html', { label: 'Index', primary: false }],
    ['info.html', { label: 'Info', primary: false }]
  ]);

  const DATE_PREFIX_RE =
    /^\s*((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})(?:,\s*rev\.\s*[A-Za-z]+\s+\d{4})?/i;

  function classifyNavHref(rawHref) {
    if (!rawHref) return null;
    const lower = rawHref.trim().toLowerCase();

    for (const [suffix, meta] of NAV_CATALOG.entries()) {
      if (lower === suffix || lower.endsWith(`/${suffix}`)) {
        return { href: rawHref, label: meta.label, primary: meta.primary, key: suffix };
      }
    }
    if (lower.includes('amazon.com')) {
      return { href: rawHref, label: 'Hackers & Painters', primary: false, key: 'amazon' };
    }
    if (lower.includes('ycombinator.com')) {
      return { href: rawHref, label: 'Y Combinator', primary: false, key: 'yc' };
    }
    if (lower.includes('twitter.com') || lower.includes('x.com')) {
      return { href: rawHref, label: 'X (@paulg)', primary: false, key: 'x' };
    }
    if (lower.includes('mas.to')) {
      return { href: rawHref, label: 'Mastodon', primary: false, key: 'mastodon' };
    }
    return null;
  }

  function injectScrollProgressBar() {
    if (!document.body || document.getElementById('dm-pg-progress')) return;

    const bar = document.createElement('div');
    bar.id = 'dm-pg-progress';
    bar.className = 'dm-pg-only';
    bar.setAttribute('aria-hidden', 'true');
    document.body.prepend(bar);

    // Fallback only if CSS scroll-driven animations are unavailable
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

  function injectModernHeader() {
    if (!document.body || document.querySelector('.dm-pg-header')) return;

    const areas = [...document.querySelectorAll('map area[href]')];
    const seen = new Set();
    const primaryItems = [];
    const secondaryItems = [];

    const sourceHrefs =
      areas.length > 0
        ? areas.map((a) => a.getAttribute('href'))
        : ['articles.html', 'books.html', 'arc.html', 'lisp.html', 'faq.html', 'quo.html', 'bio.html', 'rss.html'];

    for (const href of sourceHrefs) {
      const item = classifyNavHref(href);
      if (!item || seen.has(item.key)) continue;
      seen.add(item.key);
      if (item.primary) primaryItems.push(item);
      else secondaryItems.push(item);
    }

    const currentFile =
      window.location.pathname === '/' ? 'index.html' : window.location.pathname.split('/').pop()?.toLowerCase();

    const header = document.createElement('header');
    header.className = 'dm-pg-header dm-pg-only';

    const inner = document.createElement('div');
    inner.className = 'dm-pg-header-inner';

    const brand = document.createElement('a');
    brand.className = 'dm-pg-brand';
    brand.href = 'index.html';
    const mark = document.createElement('span');
    mark.className = 'dm-pg-brand-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = 'PG';
    const brandName = document.createElement('span');
    brandName.textContent = 'Paul Graham';
    brand.append(mark, brandName);

    const nav = document.createElement('nav');
    nav.className = 'dm-pg-nav';
    nav.setAttribute('aria-label', 'Site navigation');

    for (const item of primaryItems) {
      const a = document.createElement('a');
      a.className = 'dm-pg-nav-link';
      a.href = item.href;
      a.textContent = item.label;
      if (currentFile === item.key) {
        a.setAttribute('aria-current', 'page');
      }
      nav.appendChild(a);
    }

    if (secondaryItems.length > 0) {
      const details = document.createElement('details');
      details.className = 'dm-pg-more';
      const summary = document.createElement('summary');
      summary.textContent = 'More ▾';
      const menu = document.createElement('div');
      menu.className = 'dm-pg-more-menu';

      for (const item of secondaryItems) {
        const a = document.createElement('a');
        a.href = item.href;
        a.textContent = item.label;
        if (item.href.startsWith('http')) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        menu.appendChild(a);
      }

      details.append(summary, menu);
      nav.appendChild(details);

      document.addEventListener('click', (ev) => {
        if (details.open && !details.contains(ev.target)) {
          details.open = false;
        }
      });
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && details.open) {
          details.open = false;
        }
      });
    }

    inner.append(brand, nav);
    header.appendChild(inner);

    const progress = document.getElementById('dm-pg-progress');
    if (progress) {
      progress.insertAdjacentElement('afterend', header);
    } else {
      document.body.prepend(header);
    }
  }

  function enhanceTitleAndReadingMeta() {
    if (document.querySelector('.dm-pg-title-block')) return;

    const docTitle = (document.title || '').trim();
    if (!docTitle) return;

    const candidateImgs = [...document.querySelectorAll('td img[alt]')];
    let titleImg = candidateImgs.find(
      (img) => img.getAttribute('alt')?.trim().toLowerCase() === docTitle.toLowerCase()
    );
    if (!titleImg) {
      titleImg = document.querySelector('td[width="435"] > img[alt][height="18"], td[width="435"] > img[alt][height="36"]');
    }
    if (!titleImg) return;

    const headingText = titleImg.getAttribute('alt')?.trim() || docTitle;
    titleImg.setAttribute('data-dm-pg-replaced-title', 'true');

    const titleBlock = document.createElement('div');
    titleBlock.className = 'dm-pg-title-block dm-pg-only';

    const h1 = document.createElement('h1');
    h1.className = 'dm-pg-h1';
    h1.textContent = headingText;
    titleBlock.appendChild(h1);

    const pathname = window.location.pathname.toLowerCase();
    const contentCell = titleImg.closest('td');
    if (contentCell && !NON_ESSAY_PATHS.has(pathname)) {
      const rawText = (contentCell.innerText || contentCell.textContent || '').trim();
      const words = rawText.split(/\s+/).filter(Boolean).length;

      if (words >= 120) {
        const meta = document.createElement('div');
        meta.className = 'dm-pg-meta';

        const dateMatch = rawText.match(DATE_PREFIX_RE);
        if (dateMatch) {
          const datePill = document.createElement('span');
          datePill.className = 'dm-pg-meta-pill';
          datePill.textContent = dateMatch[0].trim();
          meta.appendChild(datePill);

          // Wrap duplicate leading date text node so it hides only while reader mode is active
          const firstFont = contentCell.querySelector('font');
          const firstNode = firstFont?.firstChild;
          if (firstNode && firstNode.nodeType === Node.TEXT_NODE) {
            const nodeMatch = firstNode.nodeValue?.match(DATE_PREFIX_RE);
            if (nodeMatch && nodeMatch[0].trim() === firstNode.nodeValue.trim()) {
              const dupSpan = document.createElement('span');
              dupSpan.className = 'dm-pg-dup-date';
              firstFont.replaceChild(dupSpan, firstNode);
              dupSpan.appendChild(firstNode);
            }
          }
        }

        const minutes = Math.max(1, Math.round(words / 230));
        const readPill = document.createElement('span');
        readPill.className = 'dm-pg-meta-pill';
        readPill.textContent = `${minutes} min read`;
        meta.appendChild(readPill);

        const wordSpan = document.createElement('span');
        wordSpan.textContent = `${words.toLocaleString()} words`;
        meta.appendChild(wordSpan);

        titleBlock.appendChild(meta);
      }
    }

    titleImg.parentElement?.insertBefore(titleBlock, titleImg);
  }

  function enhanceFootnotes() {
    const namedAnchors = new Map();
    for (const a of document.querySelectorAll('a[name]')) {
      const name = a.getAttribute('name');
      if (!name) continue;
      if (!a.id) a.id = name;
      a.classList.add('dm-pg-fn-anchor');
      namedAnchors.set(name, a);
    }

    if (namedAnchors.size === 0) return;

    const seenRefs = new Set();
    for (const ref of document.querySelectorAll('a[href^="#"]')) {
      const targetName = ref.getAttribute('href')?.slice(1);
      if (!targetName || !namedAnchors.has(targetName)) continue;

      ref.classList.add('dm-pg-fn-ref');
      if (ref.parentElement?.tagName === 'FONT') {
        const parentText = (ref.parentElement.textContent || '').trim();
        if (parentText.startsWith('[') && parentText.endsWith(']')) {
          ref.parentElement.classList.add('dm-pg-fn-wrap');
        }
      }

      if (!seenRefs.has(targetName)) {
        seenRefs.add(targetName);
        const refId = `dm-pg-ref-${targetName}`;
        ref.id = refId;

        const noteAnchor = namedAnchors.get(targetName);
        if (noteAnchor && !noteAnchor.parentElement?.querySelector(`a[href="#${refId}"]`)) {
          const backLink = document.createElement('a');
          backLink.href = `#${refId}`;
          backLink.className = 'dm-pg-backref dm-pg-only';
          backLink.title = 'Jump back to essay text';
          backLink.setAttribute('aria-label', 'Jump back to citation');
          backLink.textContent = '↩';

          // Place right after closing ']' text node if present, otherwise after anchor
          const next = noteAnchor.nextSibling;
          if (next && next.nodeType === Node.TEXT_NODE && next.nodeValue?.startsWith(']')) {
            const rest = next.nodeValue.slice(1);
            next.nodeValue = ']';
            const restNode = document.createTextNode(rest);
            noteAnchor.parentNode?.insertBefore(backLink, next.nextSibling);
            noteAnchor.parentNode?.insertBefore(restNode, backLink.nextSibling);
          } else {
            noteAnchor.insertAdjacentElement('afterend', backLink);
          }
        }
      }
    }
  }

  function collapseExcessiveLineBreaks() {
    for (const container of document.querySelectorAll('td font, td')) {
      let consecutiveBr = 0;
      for (const node of container.childNodes) {
        if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'BR') {
          consecutiveBr++;
          if (consecutiveBr >= 3) {
            node.setAttribute('data-dm-pg-extra-br', 'true');
          }
        } else if (node.nodeType === Node.TEXT_NODE && !node.nodeValue?.trim()) {
          // Pure whitespace between <br> tags does not reset the run
          continue;
        } else {
          consecutiveBr = 0;
        }
      }
    }
  }

  async function enhanceEssaysArchive() {
    const pathname = window.location.pathname.toLowerCase();
    if (!pathname.endsWith('/articles.html') && pathname !== '/articles.html') return;
    if (document.querySelector('.dm-pg-filter-bar')) return;

    const candidateTables = [...document.querySelectorAll('table[width="435"]')];
    const archiveTable = candidateTables.find(
      (tbl) => tbl.querySelectorAll('tr td a[href]').length >= 25
    );
    if (!archiveTable) return;

    // Detect Paul Graham's explicitly recommended starter essays in the intro table above the archive
    const starterHrefs = new Set();
    for (const tbl of candidateTables) {
      if (tbl === archiveTable) break;
      for (const a of tbl.querySelectorAll('a[href]')) {
        const href = a.getAttribute('href')?.trim().toLowerCase();
        if (href) starterHrefs.add(href);
      }
    }

    const allRows = [...archiveTable.querySelectorAll(':scope > tbody > tr, :scope > tr')];
    const essayRows = [];

    const BATCH = 40;
    for (let i = 0; i < allRows.length; i += BATCH) {
      const slice = allRows.slice(i, i + BATCH);
      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          for (const tr of slice) {
            const link = tr.querySelector('td a[href]');
            if (!link) {
              if (tr.querySelector('img[src*="trans_1x1.gif"]')) {
                tr.setAttribute('data-dm-pg-spacer', 'true');
              }
              continue;
            }

            tr.classList.add('dm-pg-essay-row');
            tr.dataset.dmPgSearch = (tr.textContent || '').trim().toLowerCase();
            essayRows.push(tr);

            const linkHref = link.getAttribute('href')?.trim().toLowerCase();
            if (linkHref && starterHrefs.has(linkHref) && !tr.querySelector('.dm-pg-star-badge')) {
              const badge = document.createElement('span');
              badge.className = 'dm-pg-star-badge dm-pg-only';
              badge.textContent = '★ Starter Pick';
              link.insertAdjacentElement('afterend', badge);
            }
          }
          resolve();
        });
      });
      if (globalThis.scheduler?.yield) {
        await globalThis.scheduler.yield();
      }
    }

    if (essayRows.length === 0) return;

    const filterBar = document.createElement('div');
    filterBar.className = 'dm-pg-filter-bar dm-pg-only';

    const input = document.createElement('input');
    input.type = 'search';
    input.className = 'dm-pg-filter-input';
    input.placeholder = `Filter ${essayRows.length} essays by title or topic...`;
    input.setAttribute('aria-label', 'Filter Paul Graham essays');

    const countEl = document.createElement('span');
    countEl.className = 'dm-pg-filter-count';
    countEl.textContent = `${essayRows.length} essays`;

    let filterFrame = 0;
    input.addEventListener('input', () => {
      if (filterFrame) cancelAnimationFrame(filterFrame);
      filterFrame = requestAnimationFrame(() => {
        const query = input.value.trim().toLowerCase();
        let visible = 0;
        for (const row of essayRows) {
          const match = !query || row.dataset.dmPgSearch?.includes(query);
          if (match) {
            row.removeAttribute('data-dm-pg-filtered');
            visible++;
          } else {
            row.setAttribute('data-dm-pg-filtered', 'hidden');
          }
        }
        countEl.textContent = query
          ? `${visible} / ${essayRows.length}`
          : `${essayRows.length} essays`;
      });
    });

    filterBar.append(input, countEl);
    archiveTable.parentElement?.insertBefore(filterBar, archiveTable);
  }

  async function runEnhancements() {
    injectScrollProgressBar();
    injectModernHeader();
    enhanceTitleAndReadingMeta();
    collapseExcessiveLineBreaks();
    enhanceFootnotes();
    await enhanceEssaysArchive();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      runEnhancements();
    }, { once: true });
  } else {
    runEnhancements();
  }
})();
