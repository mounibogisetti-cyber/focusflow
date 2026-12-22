/**
 * Chrome Extension configuration for the FocusFlow MV3 extension.
 * Both environment variables are completely optional:
 * - VITE_CHROME_WEB_STORE_URL: When set, displays the "Add to Chrome" Web Store button.
 *   When unset, the app defaults to the free verified ZIP download workflow.
 * - VITE_CHROME_EXTENSION_ID: Optional 32-char Chrome extension ID (for Chrome Web Store
 *   builds using externally_connectable). Unpacked ZIP installs connect automatically
 *   via content-bridge.js without requiring an extension ID.
 */

const RAW_STORE_URL = String(import.meta.env.VITE_CHROME_WEB_STORE_URL || '').trim();
const RAW_EXTENSION_ID = String(import.meta.env.VITE_CHROME_EXTENSION_ID || '').trim();

function validateChromeWebStoreUrl(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'chromewebstore.google.com' || host === 'chrome.google.com') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function validateExtensionId(id: string): string | null {
  if (!id) return null;
  return /^[a-p]{32}$/.test(id) ? id : null;
}

export const CHROME_WEB_STORE_URL = validateChromeWebStoreUrl(RAW_STORE_URL);
export const IS_WEB_STORE_CONFIGURED = Boolean(CHROME_WEB_STORE_URL);
export const CHROME_EXTENSION_ID = validateExtensionId(RAW_EXTENSION_ID);
export const EXTENSION_VERSION_LABEL = '2.0.3';
