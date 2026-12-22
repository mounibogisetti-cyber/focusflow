const QUOTES = [
  'You do not need to finish the whole semester today. You only need to stay gently present for this block.',
  'Small, steady sessions build more mastery than frantic all-nighters ever could.',
  'Concentrate all your thoughts upon the work at hand. The sun’s rays do not burn until brought to a focus.',
  'Guard your quiet hours gently — future you will thank you for finishing this session.',
  'Progress, not perfection, is what turns difficult chapters into familiar ground.',
];

const STRICT_KEY = 'focusflow_strict_state';
const APP_URL_KEY = 'focusflow_app_url';
const params = new URLSearchParams(window.location.search);

const site = params.get('site') || 'This website';
const paramTask = params.get('task') || '';
const paramUntil = Number(params.get('until') || 0);

document.getElementById('blockedSite').textContent = site;
document.getElementById('quoteText').textContent = `“${QUOTES[Math.floor(Math.random() * QUOTES.length)]}”`;

function sanitizeFocusFlowAppUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isLocalhost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalhost)) {
      return '';
    }
    if (parsed.username || parsed.password) return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

function getTabOrigin(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return '';
  try {
    return new URL(rawUrl).origin;
  } catch {
    return '';
  }
}

function showNavError(message) {
  const errEl = document.getElementById('navError');
  if (!errEl) return;
  errEl.textContent = message;
  errEl.hidden = false;
}

function clearNavError() {
  const errEl = document.getElementById('navError');
  if (!errEl) return;
  errEl.textContent = '';
  errEl.hidden = true;
}

function formatHMS(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

let activeEndAtMs = paramUntil;
let savedAppUrl = '';

function resolveAppUrlFromStorage(data) {
  const fromDedicatedKey = sanitizeFocusFlowAppUrl(data && data[APP_URL_KEY]);
  if (fromDedicatedKey) return fromDedicatedKey;
  const st = data && data[STRICT_KEY];
  return sanitizeFocusFlowAppUrl(st && st.appUrl);
}

function tick() {
  const el = document.getElementById('countdown');
  const label = document.getElementById('timerLabel');
  if (!activeEndAtMs || activeEndAtMs <= 0) {
    label.textContent = 'Focus guard status';
    el.textContent = 'Locked';
    return;
  }
  const rem = activeEndAtMs - Date.now();
  if (rem <= 0) {
    label.textContent = 'Session finished';
    el.textContent = '00:00';
    return;
  }
  label.textContent = 'Unlocks automatically in';
  el.textContent = formatHMS(rem);
}

function loadState(callback) {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get([STRICT_KEY, APP_URL_KEY], (data) => {
      const safeData = chrome.runtime && chrome.runtime.lastError ? {} : data || {};
      const st = safeData[STRICT_KEY];
      if (st) {
        if (st.sessionLabel) {
          document.getElementById('taskName').textContent = st.sessionLabel;
        } else if (paramTask) {
          document.getElementById('taskName').textContent = paramTask;
        }
        if (st.endAtMs && st.endAtMs > 0) activeEndAtMs = st.endAtMs;
      } else if (paramTask) {
        document.getElementById('taskName').textContent = paramTask;
      }
      savedAppUrl = resolveAppUrlFromStorage(safeData);
      tick();
      if (callback) callback(savedAppUrl);
    });
  } else {
    if (paramTask) document.getElementById('taskName').textContent = paramTask;
    tick();
    if (callback) callback('');
  }
}

function navigateToFocusFlow(targetUrl) {
  const safeTarget = sanitizeFocusFlowAppUrl(targetUrl);
  if (!safeTarget) {
    showNavError(
      "FocusFlow's website URL isn't saved yet. Open your FocusFlow tab once so the extension can reconnect, then click Return to FocusFlow again."
    );
    return;
  }

  clearNavError();
  const targetOrigin = getTabOrigin(safeTarget);

  if (typeof chrome !== 'undefined' && chrome.tabs) {
    chrome.tabs.getCurrent((cur) => {
      const currentTabId = cur && typeof cur.id === 'number' ? cur.id : null;
      chrome.tabs.query({}, (tabs) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          if (currentTabId !== null) {
            chrome.tabs.update(currentTabId, { url: safeTarget });
          } else {
            window.location.href = safeTarget;
          }
          return;
        }

        const existing = (Array.isArray(tabs) ? tabs : []).find((t) => {
          if (!t || typeof t.id !== 'number' || !t.url) return false;
          if (currentTabId !== null && t.id === currentTabId) return false;
          return getTabOrigin(t.url) === targetOrigin;
        });

        if (existing) {
          chrome.tabs.update(existing.id, { active: true }, () => {
            if (typeof existing.windowId === 'number' && chrome.windows) {
              chrome.windows.update(existing.windowId, { focused: true });
            }
            if (currentTabId !== null) {
              chrome.tabs.remove(currentTabId, () => {
                // Ignore if browser prevents removing the last remaining tab
                void (chrome.runtime && chrome.runtime.lastError);
              });
            }
          });
        } else if (currentTabId !== null) {
          chrome.tabs.update(currentTabId, { url: safeTarget }, () => {
            if (chrome.runtime && chrome.runtime.lastError) {
              window.location.href = safeTarget;
            }
          });
        } else {
          window.location.href = safeTarget;
        }
      });
    });
  } else {
    showNavError(
      'Unable to read the saved FocusFlow address outside the Chrome extension context.'
    );
  }
}

loadState();
setInterval(tick, 1000);

document.getElementById('returnBtn').addEventListener('click', () => {
  // Re-read storage on click in case FocusFlow reconnected in another tab while this page was open
  loadState((latestUrl) => {
    navigateToFocusFlow(latestUrl || savedAppUrl);
  });
});

document.getElementById('closeBtn').addEventListener('click', () => {
  if (typeof chrome !== 'undefined' && chrome.tabs) {
    chrome.tabs.getCurrent((cur) => {
      if (cur && cur.id) chrome.tabs.remove(cur.id);
      else window.close();
    });
  } else {
    window.close();
  }
});
