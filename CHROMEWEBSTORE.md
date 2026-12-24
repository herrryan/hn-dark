# Chrome Web Store Listing — Dark Mode for HN, Docs, X, Paul Graham & Gutenberg

> Last Updated: 2026-12-24

## Store Listing

**Extension Name** [REQUIRED]
Dark Mode for HN, Docs, X, Paul Graham & Gutenberg

**Short Description** [REQUIRED]
Customizable dark mode and modern reader for Hacker News, Google Docs, X.com, Paul Graham, and Project Gutenberg with zero white flash.

**Detailed Description** [REQUIRED]
Applies a customizable, eye-friendly dark mode and modern reading layout across Hacker News (news.ycombinator.com), Google Docs (docs.google.com), X (x.com / twitter.com), Paul Graham's essays (paulgraham.com), and Project Gutenberg eBooks (gutenberg.org) with zero white flash when loading pages.

KEY FEATURES
Per-Site Controls: Enable or disable dark mode independently on Hacker News, Google Docs, X.com, Paul Graham, and Project Gutenberg from one toolbar popup.
Project Gutenberg Book Reader: Organizes long single-page Project Gutenberg HTML books into a centered reading column with a sticky chapter toolbar, slide-over Table of Contents drawer with chapter search, Previous/Next chapter navigation, A−/A+ font scaling, collapsible license headers/footers, and automatic reading-position resume.
Paul Graham Modern Reader: Transforms cramped 1990s narrow tables and image-map menus on paulgraham.com into a centered editorial column with fluid typography, a top reading progress bar, estimated reading time, bidirectional footnote links, and instant essay search across 230+ essays.
Google Docs Full Dark Workspace: Darkens toolbars, menus, rulers, sidebars, comments, home screen, pageless documents, and document pages, with an instant switch to keep white paper on a dark desk when reviewing print layouts.
X.com Unified Dark Timeline: Applies your chosen dark palette, accent color, frosted navigation header, visited link dimming, and thread guide lines across timelines, replies, search, and modals.
Hacker News Refined Reading: Clean dark surfaces, nested comment guide lines, visited story dimming, and centered reading column.
5 Curated Dark Palettes: Dark Slate, Charcoal Zinc, Pure Black OLED, Arctic Nord, and Warm Espresso.
6 Accent Colors: Blue, Orange, Cyan, Green, Purple, and Silver.
Instant Keyboard Shortcut: Press Option+Shift+D on Mac (or Alt+Shift+D on Windows and Linux) to toggle dark mode anytime.

HOW TO USE
1. Install the extension.
2. Open Hacker News, Google Docs, X.com, or paulgraham.com — dark mode activates immediately with zero white flash, including on already-open tabs.
3. Click the toolbar icon to toggle individual sites, pick a color palette or accent color, switch between Apple sans-serif and book serif typography, or toggle dark document canvas in Google Docs.
4. Press Option+Shift+D (or Alt+Shift+D) to turn dark mode on or off at any time.

PRIVACY & PERMISSIONS
Operates exclusively on news.ycombinator.com, docs.google.com (excluding Sheets, Slides, Forms, and Drawings), x.com, twitter.com, paulgraham.com, and gutenberg.org. Theme settings stay in browser storage and are not sent to external servers. When you configure your own Gemini API key (stored only in `chrome.storage.local`) and activate Chinese translation on Project Gutenberg, only the visible or selected book paragraphs (along with the book's title, author, and active chapter heading) are sent directly from your browser to `generativelanguage.googleapis.com`; completed translations are cached locally in `chrome.storage.local`.

SUPPORT & FEEDBACK
Report issues or suggest improvements on our project issue tracker.

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Applies a customizable dark mode and comfortable reading layout across Hacker News, Google Docs, X.com, and Paul Graham's essays to reduce eye strain and improve readability.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | 🟡 Needs update | |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | 🟡 Needs update | |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | 🟡 Needs update | |
| Screenshot 4 | 1280×800 or 640×400 | ⬜ Not created | |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |
| Marquee Promo Tile | 1400×560 | ⬜ Not created | |

### Screenshot Notes
- Screenshot 1: Google Docs editor in dark mode showing dark toolbars, rulers, outline sidebar, and dark document canvas alongside the extension popup.
- Screenshot 2: X.com timeline and right sidebar styled in the unified dark palette with custom accent highlights.
- Screenshot 3: Hacker News front page and nested comment thread with vertical indentation guides.
- Screenshot 4: Extension popup showcasing per-site toggles, 5 dark palettes, 6 accent colors, and customization switches.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Saves the user's dark mode preferences locally and across signed-in Chrome instances (per-site enable switches, selected color palette, accent color, and Google Docs canvas mode). |
| `scripting` | permissions | Injects the extension's dark mode stylesheets and content scripts into already-open Hacker News, Google Docs, and X.com tabs immediately upon installation or update without requiring a manual page reload. |
| `https://news.ycombinator.com/*` | host_permissions | Injects the dark mode stylesheet and applies user theme preferences on Hacker News pages before initial paint to prevent white flashes. |
| `https://docs.google.com/*` | host_permissions | Injects the dark mode stylesheet on Google Docs home (`/`, `/u/*`), editor (`/document/*`), pageless, and published document pages while excluding Sheets, Slides, Forms, and Drawings. |
| `https://x.com/*` | host_permissions | Injects the dark mode stylesheet and adapts light-mode timeline surfaces on X.com pages according to the user's selected palette and accent color. |
| `https://twitter.com/*` | host_permissions | Ensures consistent dark mode styling on legacy twitter.com links and redirects before navigation completes. |
| `https://paulgraham.com/*` | host_permissions | Injects the dark mode stylesheet and modern reader enhancements (centered reading column, accessible text navigation, reading progress bar, footnote back-links, and essay archive search) on Paul Graham's essays. |
| `https://www.paulgraham.com/*` | host_permissions | Ensures identical dark mode and modern reader styling when users open www.paulgraham.com links directly. |
| `https://www.gutenberg.org/*` | host_permissions | Injects the dark mode stylesheet and Book Reader enhancements (centered column, sticky chapter toolbar, TOC drawer, collapsible boilerplate, and optional Gemini Chinese translation) on Project Gutenberg eBooks. |
| `https://gutenberg.org/*` | host_permissions | Ensures identical dark mode and Book Reader styling on non-www Project Gutenberg links. |
| `https://generativelanguage.googleapis.com/*` | host_permissions | Calls the Gemini API directly from the background service worker only when the user supplies their own Gemini API key and activates Chinese translation on a Project Gutenberg book. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

Note on Chrome Sync: Theme configuration flags (non-personal UI booleans and palette names) are stored via Chrome's built-in `chrome.storage.sync` API so preferences persist across the user's signed-in Chrome profile. No browsing history, document content, posts, or personal data are read, collected, or transmitted to any developer or third-party server.

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://github.com/hacker-news-dark-mode/privacy-policy

## Distribution

**Visibility**: Public
**Regions**: All regions
**Pricing**: Free

## Developer Info

**Publisher Name** [REQUIRED]
Dark Mode Suite Team

**Contact Email** [REQUIRED]
support@example.com

**Homepage URL** [RECOMMENDED]
https://github.com/hacker-news-dark-mode

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.3.0 | 2026-12-24 | Added Project Gutenberg (`gutenberg.org`) Book Reader & Dark Mode with chapter navigation drawer, font scaling, collapsible headers/footers, reading-position resume, and optional Chinese translation tuned for natural literary tone using book title, author, and chapter context. | Draft |
| 1.2.0 | 2026-11-05 | Added Paul Graham (`paulgraham.com`) Modern Reader & Dark Mode: centered editorial column, fluid typography with book-serif option, scroll progress indicator, reading-time metadata, accessible header navigation replacing legacy GIF image maps, bidirectional footnotes, and instant essay archive filtering. | Draft |
| 1.1.1 | 2026-11-03 | Added immediate retro-injection for already-open tabs via `chrome.scripting`, root `docs.google.com/` + `/u/*` support (with Sheets/Slides/Forms/Drawings exclusions), native Google Docs GM3 dark token & dark SVG sprite integration, and popup host-permission recovery prompt. | Draft |
| 1.1.0 | 2026-11-03 | Extended dark mode support to Google Docs (editor, canvas inversion toggle, rulers, menus, comments, home screen, published docs) and X.com / twitter.com; added per-site enable switches and refreshed multi-site icons. | Draft |
| 1.0.0 | 2026-09-27 | Initial release: dark palettes, typography, accent colors, zero-FOUC architecture, popup UI, and shortcut support for Hacker News. | Draft |

## Review Notes

### Known Issues / Limitations
Google Docs renders document pages inside HTML5 `<canvas>` elements; dark document canvas mode applies calibrated color-preserving inversion (`invert` + `hue-rotate(180deg)`). Users inspecting print photo colors can toggle "Dark Document Canvas" off in the popup to keep white paper on a dark workspace.
