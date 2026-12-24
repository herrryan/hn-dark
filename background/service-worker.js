/**
 * Dark Mode Suite - Service Worker (Manifest V3)
 * Manages extension lifecycle, retro-injection into already-open tabs,
 * shortcut commands, and action badges.
 * Ephemeral state compliant: zero mutable global variables.
 */

importScripts('../shared/settings.js');
try {
  importScripts('../shared/local-secrets.js');
} catch {
  // Optional gitignored local workspace key file
}

const { DEFAULT_SETTINGS, SITES, getStorageArea } = globalThis.DarkModeConfig;

/**
 * Updates extension action badge text according to master active state.
 */
async function updateActionBadge(enabled) {
  try {
    if (!enabled) {
      await chrome.action.setBadgeText({ text: 'OFF' });
      await chrome.action.setBadgeBackgroundColor({ color: '#86868b' });
    } else {
      await chrome.action.setBadgeText({ text: '' });
    }
  } catch (err) {
    console.error('[Dark Mode] Failed to set badge:', err);
  }
}

/**
 * Injects dark mode CSS and content scripts into already-open supported tabs
 * that do not yet have the content script active (e.g. right after reload/install).
 */
async function injectIntoExistingTabs() {
  for (const site of Object.values(SITES)) {
    try {
      const tabs = await chrome.tabs.query({ url: [...site.matchPatterns] });
      for (const tab of tabs) {
        if (!tab?.id) continue;

        let alreadyActive = false;
        try {
          const res = await chrome.tabs.sendMessage(tab.id, {
            type: 'GET_THEME_STATUS'
          });
          alreadyActive = Boolean(res?.success && res?.installed);
        } catch {
          alreadyActive = false;
        }

        if (alreadyActive) continue;

        try {
          await chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: [...site.cssFiles]
          });
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: [...site.jsFiles]
          });
        } catch (injectErr) {
          console.warn(`[Dark Mode] Skipped tab ${tab.id} injection:`, injectErr);
        }
      }
    } catch (queryErr) {
      console.warn(`[Dark Mode] Tab query skipped for ${site.id}:`, queryErr);
    }
  }
}

/**
 * Handle initial installation and updates without overwriting user preferences,
 * then immediately activate dark mode on any already-open matching tabs.
 */
chrome.runtime.onInstalled.addListener(async () => {
  try {
    const storageArea = getStorageArea();
    const existing = await storageArea.get(null);

    const toSet = {};
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      if (existing[key] === undefined) {
        toSet[key] = value;
      }
    }

    if (Object.keys(toSet).length > 0) {
      await storageArea.set(toSet);
    }

    const isEnabled = existing.enabled !== undefined ? existing.enabled : true;
    await updateActionBadge(isEnabled);
    await injectIntoExistingTabs();
  } catch (err) {
    console.error('[Dark Mode] Setup onInstalled error:', err);
  }
});

/**
 * Restore badge on browser startup.
 */
chrome.runtime.onStartup.addListener(async () => {
  try {
    const storageArea = getStorageArea();
    const { enabled = true } = await storageArea.get('enabled');
    await updateActionBadge(enabled);
  } catch (err) {
    console.error('[Dark Mode] onStartup error:', err);
  }
});

/**
 * Keep action badge synchronized whenever storage changes.
 */
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync' && areaName !== 'local') return;

  if (changes.enabled) {
    (async () => {
      await updateActionBadge(changes.enabled.newValue);
    })();
  }
});

const GEMINI_FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-3.1-flash-lite'];

const LITERARY_ZH_TRANSLATION_GUIDE = [
  '你是资深文学翻译家，擅长把经典英文书籍译成地道、自然、像母语者写出来的简体中文，消除翻译腔。',
  '',
  '【核心原则】',
  '1. 先定人设与语域：根据书名、作者与段落判断叙述者的身份、年代和口吻（例如家书、讽刺、随笔应生动、接地气、有说话感；庄重文体应克制雅致），不要写成公文、新闻通稿、教科书或半文言腔。',
  '2. 拆欧化长定语，留短句节奏：不要把多个修饰语堆在名词前。把英文长句拆成利落的中文短句，先立主语或话题再补充情况，按需控制在 10–18 字一顿，保留原作抖包袱的节奏。',
  '3. 多用具体动词，少用抽象名词：把生硬的名词化表达、公文词与生硬连接词换成活的中文动词和日常说法（如“供应短缺/诸般妙用/痊愈所需的时间/按大原则来讲”→“货源紧/门道/好得慢/照常理说”）。',
  '4. 解开嵌套从句：不要把“as ... once put it”这类长插入语夹在句子正中。先把核心观点或金句抛出来，再用破折号（——）或独立短句补上调侃与旁白。',
  '5. 统一隐喻与搭配，严防误用误译：',
  '   - 同一比喻必须保持在同一语域和意象内（例如把写诗调侃成憋不住的病疹时，用“往外冒/捂得越久发得越凶”，不要用“喷薄而出”这类抒情大词）。',
  '   - 严格遵守中文词性、感情色彩与性别搭配，不要生造拼接词（例如“出落”不用于男生当诗人，“这号人”不用于中性泛指，“毛头年轻人”改为“年纪还轻的/很年轻的人”）；同龄关系也须准确（had known him since... 不译作长辈口吻的“看着他长大”）。',
  '   - 历史、商业、金融及行业术语须按语境准确翻译，不可望文生义（例如芝加哥交易所的 wheat pit 译作“小麦交易池”，而非“泥潭”；Board of Trade 译作“交易所”）。',
  '   - 保留双关与双重含义（例如与《奥赛罗》呼应的 tragedy 译作“悲剧”，而非“惨剧”）。',
  '   - 文化称谓与器物须贴合原著时代与地域，避免过度归化为具象的本土物品（例如 1900 年美国男孩的 short pants 译作“短裤”，而非“开裆裤”；西方语境保留上帝、弥尔顿等），自然保留典故、幽默与反讽，不要在译文中擅自插入括号注释或额外解释。',
  '6. 忠实且克制：准确传达每一条原文的意思，不遗漏、不添油加醋、不改写事实；不要无中生有地加重鄙夷或情绪词（例如 anything 不译作“鬼话”），并保留精确逻辑关系（例如 worth believing 译作“值得一信”，而非“信得过”）。',
  '',
  '【短句对照示例】',
  '- 原文："And the promising son of an honest butcher is just as like as not to turn out a poet."',
  '- 避免（翻译腔）：“一个老实本分的屠户家里原本大有指望的儿子，也保不齐会出落成个诗人。”',
  '- 推荐（母语感）：“老实本分的屠户家里，儿子原本看着挺有出息，保不齐最后也会当上诗人。”',
  '',
  '【输出格式】',
  '只输出一个 JSON 数组；每个元素必须且仅包含 "id"（与输入完全一致）和 "zh"（对应简体中文译文）两个键，不要输出 Markdown 代码块或任何多余文字。'
].join('\n');

function buildTranslationUserPrompt(items, context = {}) {
  const lines = [];
  const title = String(context?.title || '').trim();
  const author = String(context?.author || '').trim();
  const chapter = String(context?.chapter || '').trim();
  if (title || author || chapter) {
    lines.push('【书籍语境】');
    if (title) lines.push(`书名：${title}`);
    if (author) lines.push(`作者：${author}`);
    if (chapter) lines.push(`当前章节：${chapter}`);
    lines.push('');
  }
  lines.push('【待译 JSON】');
  lines.push(JSON.stringify(items.map((it) => ({ id: it.id, en: it.text }))));
  return lines.join('\n');
}

async function callGeminiTranslateBatch(model, items, apiKey, context = {}) {
  const prompt = buildTranslationUserPrompt(items, context);

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=` +
    encodeURIComponent(apiKey);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: LITERARY_ZH_TRANSLATION_GUIDE }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) {
    throw new Error('Gemini returned non-array JSON');
  }
  return parsed
    .filter((row) => row && row.id !== undefined && typeof row.zh === 'string')
    .map((row) => ({ id: row.id, zh: row.zh.trim() }));
}

async function translateBatchWithGemini(items, context = {}) {
  const { geminiApiKey = '', geminiModel = 'gemini-3.8-flash' } =
    await chrome.storage.local.get(['geminiApiKey', 'geminiModel']);

  const workspaceKey = String(globalThis.DarkModeLocalSecrets?.geminiApiKey || '').trim();
  const apiKey = String(geminiApiKey || '').trim() || workspaceKey;
  if (!apiKey) {
    return {
      ok: false,
      code: 'MISSING_KEY',
      error: '请点击浏览器右上角插件图标，配置 Gemini API Key。'
    };
  }

  const modelsToTry = [...new Set([geminiModel, ...GEMINI_FALLBACK_MODELS])];
  let lastError = null;

  for (const model of modelsToTry) {
    try {
      const translations = await callGeminiTranslateBatch(model, items, apiKey, context);
      return { ok: true, model, translations };
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      if (msg.includes('HTTP 404') || msg.toLowerCase().includes('not found')) {
        continue;
      }
      break;
    }
  }

  return {
    ok: false,
    code: 'API_ERROR',
    error: lastError?.message || 'Gemini translation failed'
  };
}

/**
 * Allow popup to trigger retro-injection when permissions are newly granted
 * or when inspecting an already-open tab, and handle Gutenberg Gemini Chinese translation.
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'ENSURE_INJECTED') {
    (async () => {
      await injectIntoExistingTabs();
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message?.type === 'GET_GEMINI_KEY_STATUS') {
    (async () => {
      const { geminiApiKey = '', geminiModel = 'gemini-3.8-flash' } =
        await chrome.storage.local.get(['geminiApiKey', 'geminiModel']);
      const hasWorkspaceKey = Boolean(
        String(globalThis.DarkModeLocalSecrets?.geminiApiKey || '').trim()
      );
      sendResponse({
        hasLocalKey: Boolean(String(geminiApiKey || '').trim()),
        hasWorkspaceKey,
        geminiModel
      });
    })();
    return true;
  }

  if (message?.type === 'TRANSLATE_ZH_BATCH' && Array.isArray(message.items)) {
    (async () => {
      try {
        const result = await translateBatchWithGemini(message.items, message.context);
        sendResponse(result);
      } catch (err) {
        sendResponse({
          ok: false,
          code: 'API_ERROR',
          error: err?.message || 'Gemini translation failed'
        });
      }
    })();
    return true;
  }

  return false;
});

/**
 * Handle keyboard shortcuts (Option+Shift+D on macOS / Alt+Shift+D).
 */
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle_theme') {
    try {
      const storageArea = getStorageArea();
      const { enabled = true } = await storageArea.get('enabled');
      const nextState = !enabled;
      await storageArea.set({ enabled: nextState });
      await updateActionBadge(nextState);
    } catch (err) {
      console.error('[Dark Mode] Failed to toggle via shortcut:', err);
    }
  }
});
