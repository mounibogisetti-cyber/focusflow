const STORAGE_KEY = 'focusflow_ext_state';
const STRICT_KEY = 'focusflow_strict_state';
const APP_URL_KEY = 'focusflow_app_url';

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

let cachedStrict = null;
let cachedCycle = null;
let cachedAppUrl = '';

function render() {
  const badgeEl = document.getElementById('statusBadge');
  const titleEl = document.getElementById('phaseTitle');
  const timeEl = document.getElementById('countdown');
  const sitesEl = document.getElementById('sitesList');
  const unlockWrap = document.getElementById('unlockWrap');

  const isStrict = Boolean(cachedStrict && cachedStrict.active);
  const domains = cachedStrict && Array.isArray(cachedStrict.domains) ? cachedStrict.domains : [];

  if (isStrict) {
    badgeEl.textContent = `ON · ${cachedStrict.ruleCount || domains.length}`;
    badgeEl.classList.add('on');
    titleEl.textContent = cachedStrict.sessionLabel || 'Strict Focus Active';
    if (cachedStrict.endAtMs && cachedStrict.endAtMs > Date.now()) {
      timeEl.textContent = formatHMS(cachedStrict.endAtMs - Date.now());
    } else if (cachedCycle && cachedCycle.status === 'active' && cachedCycle.alarmTimeMs > Date.now()) {
      timeEl.textContent = formatHMS(cachedCycle.alarmTimeMs - Date.now());
    } else {
      timeEl.textContent = 'Locked';
    }
    sitesEl.textContent =
      domains.length > 0 ? `Blocking: ${domains.join(', ')}` : 'No domains selected.';
    unlockWrap.style.display = 'block';
  } else {
    badgeEl.textContent = 'OFF';
    badgeEl.classList.remove('on');
    unlockWrap.style.display = 'none';
    if (cachedCycle && cachedCycle.status === 'active' && cachedCycle.alarmTimeMs > Date.now()) {
      titleEl.textContent =
        cachedCycle.phase === 'break'
          ? 'Break in progress'
          : cachedCycle.subject || 'Studying now';
      timeEl.textContent = formatHMS(cachedCycle.alarmTimeMs - Date.now());
    } else {
      titleEl.textContent = 'Blocking inactive';
      timeEl.textContent = '--:--';
    }
    sitesEl.textContent =
      domains.length > 0
        ? `Synced list (${domains.length}): ${domains.join(', ')}`
        : 'Start Strict Focus Mode in FocusFlow to block distracting sites.';
  }
}

function loadAndRender() {
  chrome.storage.local.get([STORAGE_KEY, STRICT_KEY, APP_URL_KEY], (data) => {
    cachedCycle = data[STORAGE_KEY] || null;
    cachedStrict = data[STRICT_KEY] || null;
    cachedAppUrl =
      sanitizeFocusFlowAppUrl(data[APP_URL_KEY]) ||
      sanitizeFocusFlowAppUrl(cachedStrict && cachedStrict.appUrl) ||
      sanitizeFocusFlowAppUrl(cachedCycle && cachedCycle.appUrl) ||
      '';
    render();
  });
}

loadAndRender();
setInterval(render, 1000);

document.getElementById('openBtn').addEventListener('click', () => {
  const url = cachedAppUrl;
  if (!url) {
    document.getElementById('sitesList').textContent =
      "Open your FocusFlow tab once so the extension can save your app's address.";
    return;
  }
  const targetOrigin = getTabOrigin(url);
  chrome.tabs.query({}, (tabs) => {
    const existing = tabs.find((t) => t.url && getTabOrigin(t.url) === targetOrigin);
    if (existing && existing.id) {
      chrome.tabs.update(existing.id, { active: true });
      if (existing.windowId) chrome.windows.update(existing.windowId, { focused: true });
    } else {
      chrome.tabs.create({ url });
    }
  });
});

document.getElementById('showUnlockBtn').addEventListener('click', () => {
  document.getElementById('unlockBox').classList.toggle('show');
});

document.getElementById('confirmUnlockBtn').addEventListener('click', () => {
  const val = document.getElementById('unlockInput').value.trim().toUpperCase();
  if (val !== 'END FOCUS') return;
  chrome.runtime.sendMessage(
    {
      type: 'SYNC_STRICT_BLOCKING',
      payload: {
        active: false,
        domains: cachedStrict?.domains || [],
        appUrl: cachedAppUrl,
      },
    },
    () => {
      document.getElementById('unlockInput').value = '';
      document.getElementById('unlockBox').classList.remove('show');
      loadAndRender();
    }
  );
});
