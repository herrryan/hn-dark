# Dark Mode for HN, Docs, X & Paul Graham — Chrome Extension (Manifest V3)

A unified, zero-flash dark mode and modern reading Chrome extension for **[Hacker News](https://news.ycombinator.com)**, **[Google Docs](https://docs.google.com/document/)**, **[X.com](https://x.com)**, and **[Paul Graham](https://paulgraham.com)**, inspired by Apple website dark palettes and editorial typography.

![Dark Mode Suite Icon](icons/icon-128.png)

## Features

- **Multi-Site Support with Per-Site Toggles**:
  - **Hacker News (`news.ycombinator.com`)**: Dark cards, translucent header, nested comment thread guide lines, visited story dimming, and centered comfortable reading column.
  - **Paul Graham (`paulgraham.com`, `www.paulgraham.com`)**: Upgrades 1990s 435px tables and GIF image-maps into a centered `~68ch` modern editorial layout with fluid `rem` typography (SF Pro sans or Charter/Georgia book serif), top scroll progress bar, crisp semantic `<h1>` titles replacing 18px GIFs, estimated reading time & word count, bidirectional footnote links (`[1]` ↔ `↩`), `<xmp>`/`<pre>` code styling, and instant search across 230+ essays on `articles.html`.
  - **Google Docs (`docs.google.com` — Home `/`, `/u/*`, Editor `/document/*`, Pageless, `/pub`)**: Bridges your chosen dark palette into Google Docs' GM3 `--gm3-sys-color-*` tokens and official dark vector sprite icons across the title bar, menus, formatting toolbar, rulers, outline/tabs sidebar, snackbars, comments stream, home screen picker, and published `/pub` docs (while excluding Sheets, Slides, Forms, and Drawings). Includes a **Dark Document Canvas** switch to invert `<canvas>` pages while preserving hue, cursor visibility, and selection contrast—or keep classic white paper on a dark desk.
  - **X.com (`x.com`, `twitter.com`)**: Unified dark palettes across timelines, frosted sticky headers, posts, quote cards, right-rail search/trends, dialogs, and leftover light-mode surfaces, with reply thread guides and visited link dimming.
- **5 Curated Dark Palettes**:
  - **Apple Dark (Default)**: `#000000` page, `#161617` main surface, `#1d1d1f` cards, `#f5f5f7` primary text.
  - **Charcoal Zinc**: `#121214` / `#18181b`.
  - **OLED Pure Black**: `#000000` pitch black.
  - **Nord Arctic Slate**: `#1e222a` / `#242933`.
  - **Warm Coffee**: `#191614` / `#231f1c`.
- **6 System Accent Colors**:
  - Blue (`#2997ff`), Orange (`#ff9f0a`), Cyan (`#64d2ff`), Green (`#30d158`), Purple (`#bf5af2`), and Silver (`#f5f5f7`).
- **Zero White Flash & Instant Retro-Injection**: Stylesheets inject at `document_start` before initial paint, and already-open tabs receive dark mode immediately upon extension install or reload without requiring a manual refresh.
- **Instant Keyboard Toggle**: Press `⌥ + ⇧ + D` (macOS) or `Alt + Shift + D` (Windows/Linux) to toggle dark mode globally.
- **Privacy First**: Requires only `storage`, `scripting` (for existing-tab style injection), and scoped host permissions. Zero analytics, zero external network requests, and no `tabs` browsing-history permission.

---

## Install Unpacked

1. Open `chrome://extensions` in Chrome, Brave, Arc, or Edge.
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select this repository directory.
4. Visit [news.ycombinator.com](https://news.ycombinator.com), [docs.google.com/document](https://docs.google.com/document/), or [x.com](https://x.com).

---

## Project Architecture

```text
hacker-news-dark-mode/
├── manifest.json                 # Manifest V3 configuration
├── CHROMEWEBSTORE.md             # Chrome Web Store listing & permissions docs
├── shared/
│   └── settings.js               # Single authoritative settings & site registry
├── content/
│   ├── tokens.css                # Shared palettes, accents, typography & scrollbars
│   ├── content.js                # Zero-FOUC attribute controller & messaging
│   └── sites/
│       ├── hn.css                # Hacker News dark theme rules
│       ├── gdocs.css             # Google Docs editor, canvas, home & /pub rules
│       ├── pg.css                # Paul Graham modern editorial reader & dark rules
│       ├── pg-reader.js          # Non-destructive nav, title, footnote & search enhancer
│       ├── x.css                 # X.com timeline, cards, nav & modal rules
│       └── x-observer.js         # Batched rAF surface normalizer for X.com
├── background/
│   └── service-worker.js         # Ephemeral service worker for shortcuts & badge
├── popup/
│   ├── popup.html                # Popup settings UI with per-site controls
│   ├── popup.css                 # Apple HIG dark popup stylesheet
│   └── popup.js                  # Reactive popup controller
├── icons/
│   ├── icon-16.png
│   ├── icon-48.png
│   └── icon-128.png
└── scripts/
    └── generate_icons.py         # Zero-dependency PNG icon generator
```
