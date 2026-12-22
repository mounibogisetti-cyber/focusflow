const NOTIFIED_KEYS_STORAGE = 'focusflow_notified_keys_v1';
const MAX_STORED_KEYS = 100;

let memoryKeys: Set<string> | null = null;

function loadNotifiedKeys(): Set<string> {
  if (memoryKeys) return memoryKeys;
  try {
    const raw = window.localStorage.getItem(NOTIFIED_KEYS_STORAGE);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    memoryKeys = new Set(Array.isArray(arr) ? arr.map(String).slice(-MAX_STORED_KEYS) : []);
  } catch {
    memoryKeys = new Set();
  }
  return memoryKeys;
}

export function hasNotifiedKey(key: string): boolean {
  if (!key) return false;
  return loadNotifiedKeys().has(key);
}

export function markNotifiedKey(key: string): void {
  if (!key) return;
  const keys = loadNotifiedKeys();
  keys.add(key);
  const trimmed = Array.from(keys).slice(-MAX_STORED_KEYS);
  memoryKeys = new Set(trimmed);
  try {
    window.localStorage.setItem(NOTIFIED_KEYS_STORAGE, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors
  }
}

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export function getNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return Notification.permission;
  }
}

/**
 * Fires a deduplicated native desktop notification if permission is granted.
 * Returns true if a notification was dispatched (and not a duplicate).
 */
export function sendDeduplicatedBrowserNotification(
  dedupeKey: string,
  title: string,
  body: string
): boolean {
  if (hasNotifiedKey(dedupeKey)) {
    return false;
  }
  markNotifiedKey(dedupeKey);

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const notif = new Notification(title, {
        body,
        tag: dedupeKey,
      });
      notif.onclick = () => {
        window.focus();
        notif.close();
      };
    } catch {
      // Some browsers restrict direct Notification constructors; handled cleanly by in-app banner
    }
  }
  return true;
}

// ---- Chrome Extension Background Alarm Bridge ----
// Communicates with the FocusFlow Chrome Extension companion (public/focusflow-extension)
// via window.postMessage using origin-checked envelopes.

export function clearNotifiedKeys(): void {
  memoryKeys = new Set();
  try {
    window.localStorage.removeItem(NOTIFIED_KEYS_STORAGE);
  } catch {
    // Ignore
  }
}

export interface ExtensionAlarmPayload {
  cycleId: string;
  cycleName: string;
  phase: 'study' | 'break';
  subject: string;
  nextLabel: string;
  alarmTimeMs: number;
  alarmKey: string;
  sound: 'chime' | 'soft' | 'bell';
  accountUid?: string;
}

export function postToExtension(type: string, payload?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  const origin = window.location.origin;
  if (!origin || origin === 'null') return;
  try {
    window.postMessage(
      {
        source: 'FOCUSFLOW_APP',
        type,
        payload: payload ?? {},
      },
      origin
    );
  } catch (err) {
    console.warn('[FocusFlow] Failed posting message to extension bridge:', type, err);
  }
}

export interface DirectExtensionHandshakeResult {
  ok: boolean;
  version?: string;
  strictActive?: boolean;
  ruleCount?: number;
  error?: string;
}

interface ChromeRuntimeLike {
  sendMessage?: (
    extensionId: string,
    message: Record<string, unknown>,
    callback: (response: Record<string, unknown> | undefined) => void
  ) => void;
  lastError?: { message?: string };
}

/**
 * Optional direct handshake via externally_connectable when VITE_CHROME_EXTENSION_ID
 * is configured (e.g., Chrome Web Store builds). Safe no-op on non-Chrome browsers
 * or unpacked ZIP installs where no fixed extension ID is configured.
 */
export function pingExtensionDirect(
  extensionId: string | null,
  timeoutMs = 2500
): Promise<DirectExtensionHandshakeResult | null> {
  if (!extensionId || typeof window === 'undefined') return Promise.resolve(null);
  const chromeObj = (window as unknown as { chrome?: { runtime?: ChromeRuntimeLike } }).chrome;
  const sendMessage = chromeObj?.runtime?.sendMessage;
  if (typeof sendMessage !== 'function') return Promise.resolve(null);

  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, error: 'Direct extension handshake timed out.' });
    }, timeoutMs);

    try {
      sendMessage(extensionId, { type: 'PING' }, (resp) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const lastErr = chromeObj?.runtime?.lastError?.message;
        if (lastErr) {
          resolve({ ok: false, error: lastErr });
          return;
        }
        if (resp && resp.ok) {
          resolve({
            ok: true,
            version: typeof resp.version === 'string' ? resp.version : '',
            strictActive: Boolean(resp.strictActive),
            ruleCount: typeof resp.ruleCount === 'number' ? resp.ruleCount : 0,
            error: typeof resp.error === 'string' ? resp.error : '',
          });
          return;
        }
        resolve({ ok: false, error: 'Extension did not acknowledge PING.' });
      });
    } catch (err) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
}

export interface StrictBlockingSyncPayload {
  active: boolean;
  domains: string[];
  sessionLabel?: string;
  endAtMs?: number;
  accountUid?: string;
}

export function syncCycleAlarmToExtension(alarm: ExtensionAlarmPayload | null): void {
  if (!alarm) {
    postToExtension('CLEAR_CYCLE_ALARM');
    return;
  }
  postToExtension('SYNC_CYCLE_ALARM', {
    ...alarm,
    appUrl: window.location.origin,
  });
}

export function syncStrictBlockingToExtension(payload: StrictBlockingSyncPayload): void {
  if (typeof window === 'undefined') return;
  postToExtension('SYNC_STRICT_BLOCKING', {
    active: payload.active,
    domains: payload.domains,
    sessionLabel: payload.sessionLabel || 'Strict Focus Session',
    endAtMs: payload.endAtMs || 0,
    accountUid: payload.accountUid || '',
    appUrl: window.location.origin,
  });
}

export function updateExtensionBlocklist(domains: string[], accountUid = ''): void {
  if (typeof window === 'undefined') return;
  postToExtension('UPDATE_BLOCKLIST', {
    domains,
    accountUid,
    appUrl: window.location.origin,
  });
}

export function resetExtensionAccountState(nextAccountUid = ''): void {
  if (typeof window === 'undefined') return;
  postToExtension('RESET_ACCOUNT_STATE', {
    accountUid: nextAccountUid,
    appUrl: window.location.origin,
  });
}

export function pingExtension(): void {
  postToExtension('PING_EXTENSION');
}
