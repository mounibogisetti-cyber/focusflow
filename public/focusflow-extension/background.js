const EXT_VERSION = '2.0.3';
const CYCLE_ALARM_NAME = 'focusflow_cycle_transition';
const SNOOZE_ALARM_NAME = 'focusflow_cycle_snooze';
const STRICT_END_ALARM_NAME = 'focusflow_strict_end';
const STORAGE_KEY = 'focusflow_ext_state';
const STRICT_KEY = 'focusflow_strict_state';
const APP_URL_KEY = 'focusflow_app_url';
const ACCOUNT_KEY = 'focusflow_account_uid';
const RULE_ID_BASE = 1000;
const MAX_DYNAMIC_RULES = 200;

// Serialize all declarativeNetRequest rule mutations so overlapping sync calls never race.
let ruleMutationQueue = Promise.resolve();

function enqueueRuleTask(task) {
  const next = ruleMutationQueue.then(task, task);
  ruleMutationQueue = next.catch(() => {});
  return next;
}

function normalizePattern(raw) {
  let value = String(raw || '').trim().toLowerCase();
  if (!value) return null;
  value = value.replace(/^https?:\/\//, '');
  // Strip leading www. so www.youtube.com normalizes to youtube.com and covers all subdomains
  value = value.replace(/^www\./, '');
  value = value.split('#')[0].split('?')[0];
  value = value.replace(/\/+$/, '');
  if (!value || value.includes(' ')) return null;
  if (!/^[a-z0-9.-]+(:\d+)?(\/[^\s]*)?$/.test(value)) return null;
  return value;
}

function getBaseDomain(pattern) {
  const hostPort = pattern.split('/')[0];
  const host = hostPort.split(':')[0];
  return host;
}

function buildDnrCondition(pattern) {
  if (pattern.includes('/')) {
    const baseDomain = getBaseDomain(pattern);
    const [, ...pathParts] = pattern.split('/');
    const pathSegment = pathParts.join('/');
    // Matches youtube.com/shorts, www.youtube.com/shorts, m.youtube.com/shorts, etc.
    return {
      urlFilter: `||${baseDomain}/${pathSegment}*`,
      requestDomains: [baseDomain],
      resourceTypes: ['main_frame'],
    };
  }
  const baseDomain = getBaseDomain(pattern);
  // Matches youtube.com, www.youtube.com, m.youtube.com, music.youtube.com, and any path such as /shorts
  return {
    requestDomains: [baseDomain],
    resourceTypes: ['main_frame'],
  };
}

function urlMatchesPattern(urlStr, pattern) {
  if (!urlStr || !pattern) return false;
  if (urlStr.startsWith('chrome://') || urlStr.startsWith('chrome-extension://')) return false;
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const pathLower = parsed.pathname.toLowerCase();
    const baseDomain = getBaseDomain(pattern);
    const hostMatches = host === baseDomain || host.endsWith(`.${baseDomain}`);
    if (!hostMatches) return false;

    if (pattern.includes('/')) {
      const [, ...pathParts] = pattern.split('/');
      const requiredPath = `/${pathParts.join('/')}`.toLowerCase();
      return pathLower === requiredPath || pathLower.startsWith(`${requiredPath}/`) || pathLower.startsWith(requiredPath);
    }
    return true;
  } catch {
    return false;
  }
}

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

function getVerifiedSenderAppUrl(sender) {
  if (!sender || !sender.tab) return '';
  return sanitizeFocusFlowAppUrl(sender.url || sender.origin || '');
}

async function saveVerifiedAppUrl(sender) {
  const verifiedUrl = getVerifiedSenderAppUrl(sender);
  if (!verifiedUrl) return '';
  await chrome.storage.local.set({ [APP_URL_KEY]: verifiedUrl });
  console.log('[FocusFlow] Saved verified app URL:', verifiedUrl);
  return verifiedUrl;
}

async function resolveStoredAppUrl(sender) {
  const fromSender = await saveVerifiedAppUrl(sender);
  if (fromSender) return fromSender;
  const data = await chrome.storage.local.get([APP_URL_KEY, STRICT_KEY, STORAGE_KEY]);
  return (
    sanitizeFocusFlowAppUrl(data[APP_URL_KEY]) ||
    sanitizeFocusFlowAppUrl(data[STRICT_KEY] && data[STRICT_KEY].appUrl) ||
    sanitizeFocusFlowAppUrl(data[STORAGE_KEY] && data[STORAGE_KEY].appUrl) ||
    ''
  );
}

function buildBlockedExtensionPath(siteLabel, sessionLabel, endAtMs) {
  const params = new URLSearchParams();
  if (siteLabel) params.set('site', siteLabel);
  if (sessionLabel) params.set('task', sessionLabel);
  if (endAtMs && endAtMs > 0) params.set('until', String(Math.round(endAtMs)));
  return `/blocked.html?${params.toString()}`;
}

function buildBlockedFullUrl(siteLabel, sessionLabel, endAtMs) {
  return chrome.runtime.getURL(
    buildBlockedExtensionPath(siteLabel, sessionLabel, endAtMs).slice(1)
  );
}

async function getActiveFocusFlowRules() {
  const allRules = await chrome.declarativeNetRequest.getDynamicRules();
  return allRules.filter(
    (r) => r.id >= RULE_ID_BASE && r.id < RULE_ID_BASE + MAX_DYNAMIC_RULES
  );
}

async function clearAllStrictRules() {
  const existing = await getActiveFocusFlowRules();
  const idsToRemove = existing.map((r) => r.id);
  if (idsToRemove.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: idsToRemove,
      addRules: [],
    });
  }
  const remaining = await getActiveFocusFlowRules();
  console.log('[FocusFlow] Blocking rules cleared. Active blocking rules:', remaining.length);
  return remaining.length;
}

async function resetAccountState(nextAccountUid = '', verifiedAppUrl = '') {
  return enqueueRuleTask(async () => {
    const cleanUid = String(nextAccountUid || '').slice(0, 128);
    const existing = await chrome.storage.local.get([APP_URL_KEY]);
    const preservedAppUrl =
      sanitizeFocusFlowAppUrl(verifiedAppUrl) ||
      sanitizeFocusFlowAppUrl(existing[APP_URL_KEY]) ||
      '';
    console.log('[FocusFlow] Focus session ended — resetting account state.');
    await clearAllStrictRules();
    await chrome.alarms.clear(STRICT_END_ALARM_NAME);
    await chrome.alarms.clear(CYCLE_ALARM_NAME);
    await chrome.alarms.clear(SNOOZE_ALARM_NAME);
    chrome.action.setBadgeText({ text: '' });
    const updates = {
      [ACCOUNT_KEY]: cleanUid,
      [STRICT_KEY]: {
        active: false,
        domains: [],
        sessionLabel: '',
        endAtMs: 0,
        appUrl: preservedAppUrl,
        ruleCount: 0,
        accountUid: cleanUid,
        lastError: '',
        updatedAtMs: Date.now(),
      },
      [STORAGE_KEY]: { status: 'idle', accountUid: cleanUid, clearedAtMs: Date.now() },
      notifiedKeys: [],
    };
    if (preservedAppUrl) updates[APP_URL_KEY] = preservedAppUrl;
    await chrome.storage.local.set(updates);
    return { ok: true, reset: true, active: false, ruleCount: 0, accountUid: cleanUid };
  });
}

async function redirectOpenBlockedTabs(patterns, sessionLabel, endAtMs) {
  if (!patterns.length) return 0;
  let redirectedCount = 0;
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab.id || !tab.url) continue;
      const matched = patterns.find((p) => urlMatchesPattern(tab.url, p));
      if (matched) {
        redirectedCount += 1;
        console.log('[FocusFlow] Blocked navigation detected (open tab):', {
          tabId: tab.id,
          url: tab.url,
          matchedPattern: matched,
        });
        const dest = buildBlockedFullUrl(matched, sessionLabel, endAtMs);
        await chrome.tabs.update(tab.id, { url: dest }).catch((err) => {
          console.warn('[FocusFlow] Failed redirecting open tab:', tab.id, err);
        });
      }
    }
  } catch (err) {
    console.warn('[FocusFlow] Error querying open tabs:', err);
  }
  return redirectedCount;
}

async function applyStrictBlockingStateInternal(incoming) {
  const active = Boolean(incoming.active);
  const rawDomains = Array.isArray(incoming.domains) ? incoming.domains : [];
  const patterns = Array.from(
    new Set(rawDomains.map(normalizePattern).filter(Boolean))
  ).slice(0, MAX_DYNAMIC_RULES);

  const sessionLabel = String(incoming.sessionLabel || 'Strict Focus Session').slice(0, 120);
  const endAtMs = Number(incoming.endAtMs || 0);
  const storedAppData = await chrome.storage.local.get([APP_URL_KEY]);
  const appUrl =
    sanitizeFocusFlowAppUrl(incoming.appUrl) ||
    sanitizeFocusFlowAppUrl(storedAppData[APP_URL_KEY]) ||
    '';
  const incomingUid = String(incoming.accountUid || '').slice(0, 128);

  console.log('[FocusFlow] Blocklist received:', {
    active,
    patternCount: patterns.length,
    sessionLabel,
    hasEndTime: endAtMs > 0,
  });

  const accountData = await chrome.storage.local.get([ACCOUNT_KEY]);
  const storedUid = String(accountData[ACCOUNT_KEY] || '');
  if (storedUid && incomingUid && storedUid !== incomingUid) {
    console.log('[FocusFlow] Account switched — clearing previous user rules.');
    await clearAllStrictRules();
    await chrome.alarms.clear(STRICT_END_ALARM_NAME);
    await chrome.alarms.clear(CYCLE_ALARM_NAME);
    await chrome.alarms.clear(SNOOZE_ALARM_NAME);
    await chrome.storage.local.set({ [ACCOUNT_KEY]: incomingUid, notifiedKeys: [] });
  } else if (incomingUid) {
    await chrome.storage.local.set({ [ACCOUNT_KEY]: incomingUid });
  }
  const activeAccountUid = incomingUid || storedUid;

  const existing = await getActiveFocusFlowRules();
  const removeRuleIds = existing.map((r) => r.id);

  // Deactivate only when session actually ended, paused, entered break, or blocklist is empty
  if (!active || patterns.length === 0) {
    if (removeRuleIds.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds,
        addRules: [],
      });
    }
    await chrome.alarms.clear(STRICT_END_ALARM_NAME);
    const verifiedAfterClear = await getActiveFocusFlowRules();
    console.log('[FocusFlow] Focus session ended — blocking rules removed.');
    console.log('[FocusFlow] Active blocking rules:', verifiedAfterClear.length);

    const nextState = {
      active: false,
      domains: patterns,
      sessionLabel: '',
      endAtMs: 0,
      appUrl,
      accountUid: activeAccountUid,
      ruleCount: verifiedAfterClear.length,
      lastError: '',
      updatedAtMs: Date.now(),
    };
    await chrome.storage.local.set({ [STRICT_KEY]: nextState });
    chrome.action.setBadgeText({ text: '' });
    return {
      ok: true,
      active: false,
      ruleCount: verifiedAfterClear.length,
      domains: patterns,
      version: EXT_VERSION,
    };
  }

  // If an explicit end timestamp is already in the past, deactivate automatically
  if (endAtMs > 0 && endAtMs <= Date.now()) {
    console.log('[FocusFlow] Focus session end time already passed — clearing rules.');
    return applyStrictBlockingStateInternal({
      active: false,
      domains: patterns,
      appUrl,
      accountUid: activeAccountUid,
    });
  }

  console.log('[FocusFlow] Focus session started:', {
    sessionLabel,
    patterns,
    endsInSeconds: endAtMs > 0 ? Math.round((endAtMs - Date.now()) / 1000) : 'manual',
  });

  // Build MV3-compliant rules using redirect.extensionPath (required by Chrome DNR)
  const addRules = patterns.map((pattern, idx) => ({
    id: RULE_ID_BASE + idx,
    priority: pattern.includes('/') ? 2 : 1,
    action: {
      type: 'redirect',
      redirect: {
        extensionPath: buildBlockedExtensionPath(pattern, sessionLabel, endAtMs),
      },
    },
    condition: buildDnrCondition(pattern),
  }));

  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error('[FocusFlow] FAILED to register declarativeNetRequest rules:', errorMessage, addRules);
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#B42318' });
    await chrome.storage.local.set({
      [STRICT_KEY]: {
        active: false,
        domains: patterns,
        sessionLabel,
        endAtMs,
        appUrl,
        accountUid: activeAccountUid,
        ruleCount: 0,
        lastError: errorMessage,
        updatedAtMs: Date.now(),
      },
    });
    return {
      ok: false,
      active: false,
      ruleCount: 0,
      domains: patterns,
      error: `Chrome failed to register blocking rules: ${errorMessage}`,
      version: EXT_VERSION,
    };
  }

  // Independently verify the rules registered inside Chrome
  const verifiedRules = await getActiveFocusFlowRules();
  console.log('[FocusFlow] Blocking rules registered:', verifiedRules.map((r) => ({ id: r.id, condition: r.condition, redirect: r.action.redirect })));
  console.log('[FocusFlow] Active blocking rules:', verifiedRules.length);

  if (verifiedRules.length === 0) {
    const errorMessage = 'Chrome accepted updateDynamicRules but reported 0 active rules.';
    console.error('[FocusFlow]', errorMessage);
    await chrome.storage.local.set({
      [STRICT_KEY]: {
        active: false,
        domains: patterns,
        sessionLabel,
        endAtMs,
        appUrl,
        accountUid: activeAccountUid,
        ruleCount: 0,
        lastError: errorMessage,
        updatedAtMs: Date.now(),
      },
    });
    return {
      ok: false,
      active: false,
      ruleCount: 0,
      domains: patterns,
      error: errorMessage,
      version: EXT_VERSION,
    };
  }

  if (endAtMs > Date.now() + 500) {
    await chrome.alarms.create(STRICT_END_ALARM_NAME, { when: endAtMs });
  } else {
    await chrome.alarms.clear(STRICT_END_ALARM_NAME);
  }

  const nextState = {
    active: true,
    domains: patterns,
    sessionLabel,
    endAtMs,
    appUrl,
    accountUid: activeAccountUid,
    ruleCount: verifiedRules.length,
    lastError: '',
    updatedAtMs: Date.now(),
  };
  await chrome.storage.local.set({ [STRICT_KEY]: nextState });

  chrome.action.setBadgeText({ text: 'ON' });
  chrome.action.setBadgeBackgroundColor({ color: '#6645D8' });

  // Immediately redirect any already-open distracting tabs
  await redirectOpenBlockedTabs(patterns, sessionLabel, endAtMs);

  return {
    ok: true,
    active: true,
    ruleCount: verifiedRules.length,
    domains: patterns,
    version: EXT_VERSION,
  };
}

function applyStrictBlockingState(incoming) {
  return enqueueRuleTask(() => applyStrictBlockingStateInternal(incoming));
}

async function restoreStrictStateOnBoot() {
  const data = await chrome.storage.local.get([STRICT_KEY]);
  const st = data[STRICT_KEY];
  if (!st || !st.active) {
    await enqueueRuleTask(() => clearAllStrictRules());
    chrome.action.setBadgeText({ text: '' });
    return;
  }
  if (st.endAtMs && st.endAtMs > 0 && st.endAtMs <= Date.now()) {
    await applyStrictBlockingState({
      active: false,
      domains: st.domains || [],
      appUrl: st.appUrl,
      accountUid: st.accountUid || '',
    });
    return;
  }
  await applyStrictBlockingState(st);
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('[FocusFlow] Extension installed/updated v' + EXT_VERSION);
  restoreStrictStateOnBoot().catch((err) => console.error('[FocusFlow] Boot restore failed:', err));
});

chrome.runtime.onStartup.addListener(() => {
  console.log('[FocusFlow] Browser startup — checking saved Strict Focus state');
  restoreStrictStateOnBoot().catch((err) => console.error('[FocusFlow] Startup restore failed:', err));
});

function checkAndRedirectTab(tabId, url) {
  if (!tabId || !url) return;
  if (url.startsWith('chrome://') || url.startsWith('chrome-extension://')) return;

  chrome.storage.local.get([STRICT_KEY], (data) => {
    const st = data[STRICT_KEY];
    if (!st || !st.active || !Array.isArray(st.domains) || !st.domains.length) return;
    if (st.endAtMs && st.endAtMs > 0 && st.endAtMs <= Date.now()) {
      applyStrictBlockingState({
        active: false,
        domains: st.domains,
        appUrl: st.appUrl,
        accountUid: st.accountUid || '',
      }).catch(() => {});
      return;
    }
    const matched = st.domains.find((p) => urlMatchesPattern(url, p));
    if (matched) {
      console.log('[FocusFlow] Blocked navigation detected:', { tabId, url, matchedPattern: matched });
      const dest = buildBlockedFullUrl(matched, st.sessionLabel, st.endAtMs);
      chrome.tabs.update(tabId, { url: dest }).catch((err) => {
        console.warn('[FocusFlow] Failed redirecting tab:', tabId, err);
      });
    }
  });
}

// Safety net for SPA client-side navigations (YouTube /shorts), cached tabs, and prerenders
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const url = changeInfo.url || tab.url;
  if (!url) return;
  if (!changeInfo.url && changeInfo.status !== 'loading' && changeInfo.status !== 'complete') return;
  checkAndRedirectTab(tabId, url);
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (chrome.runtime.lastError || !tab || !tab.url) return;
    checkAndRedirectTab(tab.id, tab.url);
  });
});

function handleExtensionMessage(message, sender, sendResponse) {
  if (!message || typeof message.type !== 'string') return false;

  if (message.type === 'PING') {
    Promise.all([
      resolveStoredAppUrl(sender),
      chrome.storage.local.get([STRICT_KEY]),
      getActiveFocusFlowRules(),
    ])
      .then(([savedAppUrl, data, verifiedRules]) => {
        const st = data[STRICT_KEY] || { active: false, domains: [], endAtMs: 0, lastError: '' };
        console.log('[FocusFlow] Active blocking rules:', verifiedRules.length);
        sendResponse({
          ok: true,
          version: EXT_VERSION,
          strictActive: Boolean(st.active) && verifiedRules.length > 0,
          ruleCount: verifiedRules.length,
          domains: Array.isArray(st.domains) ? st.domains : [],
          focusEndAtMs: Number(st.endAtMs || 0),
          appUrl: savedAppUrl,
          error: st.lastError || '',
        });
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[FocusFlow] PING verification error:', msg);
        sendResponse({ ok: true, version: EXT_VERSION, strictActive: false, ruleCount: 0, error: msg });
      });
    return true;
  }

  if (message.type === 'SYNC_STRICT_BLOCKING') {
    resolveStoredAppUrl(sender)
      .then((verifiedAppUrl) => {
        const payload = { ...(message.payload || {}) };
        // Trust only Chrome-verified sender origin or previously stored FocusFlow origin
        payload.appUrl = verifiedAppUrl;
        return applyStrictBlockingState(payload);
      })
      .then((res) => sendResponse(res))
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[FocusFlow] SYNC_STRICT_BLOCKING error:', msg);
        sendResponse({ ok: false, active: false, ruleCount: 0, error: msg });
      });
    return true;
  }

  if (message.type === 'RESET_ACCOUNT_STATE') {
    const nextUid = String((message.payload && message.payload.accountUid) || '');
    const verifiedAppUrl = getVerifiedSenderAppUrl(sender);
    resetAccountState(nextUid, verifiedAppUrl)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'UPDATE_BLOCKLIST') {
    const payload = message.payload || {};
    Promise.all([
      resolveStoredAppUrl(sender),
      chrome.storage.local.get([STRICT_KEY, ACCOUNT_KEY]),
    ])
      .then(([verifiedAppUrl, data]) => {
        const prev = data[STRICT_KEY] || { active: false };
        const storedUid = String(data[ACCOUNT_KEY] || '');
        const incomingUid = String(payload.accountUid || '').slice(0, 128);
        const switchingAccount = Boolean(storedUid && incomingUid && storedUid !== incomingUid);
        return applyStrictBlockingState({
          active: switchingAccount ? false : Boolean(prev.active),
          domains: Array.isArray(payload.domains) ? payload.domains : prev.domains || [],
          sessionLabel: switchingAccount ? '' : prev.sessionLabel || '',
          endAtMs: switchingAccount ? 0 : prev.endAtMs || 0,
          accountUid: incomingUid || storedUid,
          appUrl: verifiedAppUrl,
        });
      })
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'SYNC_CYCLE_ALARM') {
    const payload = message.payload || {};
    const alarmTimeMs = Number(payload.alarmTimeMs || 0);
    const incomingUid = String(payload.accountUid || '').slice(0, 128);
    if (alarmTimeMs > Date.now() + 500) {
      Promise.all([
        resolveStoredAppUrl(sender),
        chrome.storage.local.get([ACCOUNT_KEY]),
      ]).then(([verifiedAppUrl, data]) => {
        const storedUid = String(data[ACCOUNT_KEY] || '');
        const finishSync = () => {
          chrome.alarms.clear(CYCLE_ALARM_NAME, () => {
            chrome.alarms.create(CYCLE_ALARM_NAME, { when: alarmTimeMs });
            chrome.storage.local.set({
              [ACCOUNT_KEY]: incomingUid || storedUid,
              [STORAGE_KEY]: {
                ...payload,
                appUrl: verifiedAppUrl,
                accountUid: incomingUid || storedUid,
                status: 'active',
                syncedAtMs: Date.now(),
              },
            });
            sendResponse({ ok: true, scheduledFor: alarmTimeMs });
          });
        };
        if (storedUid && incomingUid && storedUid !== incomingUid) {
          resetAccountState(incomingUid, verifiedAppUrl).then(finishSync);
        } else {
          finishSync();
        }
      });
      return true;
    }
    sendResponse({ ok: false, reason: 'time_in_past' });
    return true;
  }

  if (message.type === 'CLEAR_CYCLE_ALARM') {
    chrome.alarms.clear(CYCLE_ALARM_NAME);
    chrome.alarms.clear(SNOOZE_ALARM_NAME);
    chrome.storage.local.set({
      [STORAGE_KEY]: { status: 'idle', clearedAtMs: Date.now() },
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === 'SNOOZE_CYCLE_ALARM') {
    const snoozeMs = Date.now() + 5 * 60 * 1000;
    chrome.alarms.create(SNOOZE_ALARM_NAME, { when: snoozeMs });
    sendResponse({ ok: true, snoozeUntilMs: snoozeMs });
    return true;
  }

  return false;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) =>
  handleExtensionMessage(message, sender, sendResponse)
);

if (chrome.runtime.onMessageExternal) {
  chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
    const verifiedUrl = getVerifiedSenderAppUrl(sender);
    if (!verifiedUrl) {
      console.warn('[FocusFlow] Rejected external message from unverified origin.');
      sendResponse({ ok: false, error: 'Origin not permitted.' });
      return false;
    }
    return handleExtensionMessage(message, sender, sendResponse);
  });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  // Auto-deactivate strict website blocking when the focus timer finishes
  if (alarm.name === STRICT_END_ALARM_NAME) {
    chrome.storage.local.get([STRICT_KEY], async (data) => {
      const prev = data[STRICT_KEY] || {};
      await applyStrictBlockingState({
        active: false,
        domains: prev.domains || [],
        appUrl: sanitizeFocusFlowAppUrl(prev.appUrl),
        accountUid: prev.accountUid || '',
      });
      chrome.notifications.create(`strict_done_${Date.now()}`, {
        type: 'basic',
        iconUrl: 'icon128.png',
        title: 'FocusFlow — Sites Unblocked',
        message: 'Your focus session ended. Distracting websites are now accessible again.',
        priority: 1,
      });
    });
    return;
  }

  chrome.storage.local.get([STORAGE_KEY, 'notifiedKeys'], (data) => {
    const state = data[STORAGE_KEY] || {};
    const notifiedKeys = Array.isArray(data.notifiedKeys) ? data.notifiedKeys : [];

    const dedupeKey =
      alarm.name === SNOOZE_ALARM_NAME
        ? `snooze_${Math.floor(alarm.scheduledTime / 1000)}`
        : state.alarmKey || `${state.cycleId}_${alarm.scheduledTime}`;

    if (notifiedKeys.includes(dedupeKey)) return;

    const nextKeys = [...notifiedKeys, dedupeKey].slice(-60);
    chrome.storage.local.set({ notifiedKeys: nextKeys });

    let title = 'FocusFlow Reminder';
    let message = 'Your scheduled study timer transition is ready.';

    if (alarm.name === SNOOZE_ALARM_NAME) {
      title = 'FocusFlow Snooze Complete';
      message = 'Time to return to your study cycle.';
    } else if (state.phase === 'study') {
      title = `${state.subject || 'Study'} session complete`;
      message = state.nextLabel
        ? `Up next: ${state.nextLabel}.`
        : 'Open FocusFlow to review your progress.';
    } else if (state.phase === 'break') {
      title = 'Break time is over';
      message = state.nextLabel
        ? `Time to begin ${state.nextLabel}.`
        : 'Ready for your next study block.';
    }

    chrome.notifications.create(dedupeKey, {
      type: 'basic',
      iconUrl: 'icon128.png',
      title,
      message,
      priority: 2,
      requireInteraction: true,
      buttons: [{ title: 'Snooze 5 min' }, { title: 'Open FocusFlow' }],
    });
  });
});

chrome.notifications.onButtonClicked.addListener((notifId, buttonIndex) => {
  if (buttonIndex === 0) {
    chrome.alarms.create(SNOOZE_ALARM_NAME, { when: Date.now() + 5 * 60 * 1000 });
    chrome.notifications.clear(notifId);
    return;
  }

  chrome.storage.local.get([APP_URL_KEY, STORAGE_KEY, STRICT_KEY], (data) => {
    const targetUrl =
      sanitizeFocusFlowAppUrl(data[APP_URL_KEY]) ||
      sanitizeFocusFlowAppUrl(data[STRICT_KEY] && data[STRICT_KEY].appUrl) ||
      sanitizeFocusFlowAppUrl(data[STORAGE_KEY] && data[STORAGE_KEY].appUrl);
    if (!targetUrl) {
      chrome.notifications.clear(notifId);
      return;
    }
    const targetOrigin = getTabOrigin(targetUrl);
    chrome.tabs.query({}, (tabs) => {
      const existing = tabs.find((t) => t.url && getTabOrigin(t.url) === targetOrigin);
      if (existing && existing.id) {
        chrome.tabs.update(existing.id, { active: true });
        if (existing.windowId) chrome.windows.update(existing.windowId, { focused: true });
      } else {
        chrome.tabs.create({ url: targetUrl });
      }
    });
    chrome.notifications.clear(notifId);
  });
});
