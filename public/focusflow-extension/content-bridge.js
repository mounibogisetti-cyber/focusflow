// Bridge between FocusFlow web app and Chrome Extension background service worker

const EXT_VERSION = '2.0.3';

function getSafeOrigin() {
  const origin = window.location.origin;
  return origin && origin !== 'null' ? origin : '';
}

function postToApp(type, payload) {
  const targetOrigin = getSafeOrigin();
  if (!targetOrigin) return;
  window.postMessage(
    {
      source: 'FOCUSFLOW_EXT',
      type,
      payload: payload || {},
    },
    targetOrigin
  );
}

function notifyAppReady(extra) {
  postToApp(
    'EXTENSION_READY',
    Object.assign(
      {
        version: EXT_VERSION,
        origin: getSafeOrigin(),
      },
      extra || {}
    )
  );
}

function pingBackground(reason) {
  const origin = getSafeOrigin();
  if (!origin) return;
  try {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
      console.warn('[FocusFlow Bridge] Extension runtime API unavailable on', origin);
      postToApp('EXTENSION_ERROR', {
        error: 'Extension runtime unavailable. Please reload this tab.',
      });
      return;
    }

    chrome.runtime.sendMessage({ type: 'PING' }, (resp) => {
      if (chrome.runtime.lastError) {
        const msg = chrome.runtime.lastError.message || 'Service worker unreachable.';
        console.warn('[FocusFlow Bridge] PING failed:', reason, msg);
        postToApp('EXTENSION_ERROR', { error: msg });
        return;
      }
      if (resp && resp.ok) {
        console.log('[FocusFlow Bridge] Connected:', {
          reason,
          origin,
          version: resp.version || EXT_VERSION,
          strictActive: Boolean(resp.strictActive),
          ruleCount: Number(resp.ruleCount || 0),
        });
        notifyAppReady(resp);
      } else {
        console.warn('[FocusFlow Bridge] Unexpected PING response:', resp);
        postToApp('EXTENSION_ERROR', {
          error: 'Extension service worker returned an invalid response.',
        });
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[FocusFlow Bridge] Context unavailable:', msg);
    postToApp('EXTENSION_ERROR', {
      error: msg.includes('invalidated')
        ? 'Extension was reloaded or updated. Refresh this tab to reconnect.'
        : msg,
    });
  }
}

console.log('[FocusFlow Bridge] Loaded v' + EXT_VERSION + ' on', getSafeOrigin());
pingBackground('document_start');

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    () => {
      pingBackground('dom_ready');
    },
    { once: true }
  );
}

window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const expectedOrigin = getSafeOrigin();
  if (!expectedOrigin || event.origin !== expectedOrigin) return;
  const data = event.data;
  if (!data || data.source !== 'FOCUSFLOW_APP' || typeof data.type !== 'string') return;

  if (data.type === 'PING_EXTENSION') {
    pingBackground('app_ping');
    return;
  }

  const forwarded = [
    'SYNC_STRICT_BLOCKING',
    'UPDATE_BLOCKLIST',
    'SYNC_CYCLE_ALARM',
    'CLEAR_CYCLE_ALARM',
    'SNOOZE_CYCLE_ALARM',
    'RESET_ACCOUNT_STATE',
  ];

  if (forwarded.includes(data.type)) {
    console.log(`[FocusFlow Bridge] Forwarding ${data.type} (${expectedOrigin})`);
    try {
      chrome.runtime.sendMessage({ type: data.type, payload: data.payload }, (resp) => {
        if (chrome.runtime.lastError) {
          const msg = chrome.runtime.lastError.message || 'Service worker unreachable';
          console.error(`[FocusFlow Bridge] ${data.type} error:`, msg);
          postToApp(`${data.type}_ACK`, { ok: false, error: msg });
          return;
        }
        console.log(`[FocusFlow Bridge] ${data.type} ACK:`, {
          ok: resp ? resp.ok !== false : false,
          active: Boolean(resp && resp.active),
          ruleCount: Number((resp && resp.ruleCount) || 0),
        });
        postToApp(`${data.type}_ACK`, resp || {});
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[FocusFlow Bridge] ${data.type} threw:`, msg);
      postToApp(`${data.type}_ACK`, {
        ok: false,
        error: msg.includes('invalidated')
          ? 'Extension was reloaded or updated. Refresh this tab to reconnect.'
          : msg,
      });
    }
  }
});
