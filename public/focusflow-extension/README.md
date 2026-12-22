# FocusFlow — Strict Blocker & Study Companion (Chrome Extension MV3)

FocusFlow's Manifest V3 Chrome extension pairs with the FocusFlow web app to help students stay distraction-free during study sessions and receive background Study Cycle notifications.

## Features

- **Real Website Blocking (`declarativeNetRequest`)**: Blocks user-selected distracting domains (Instagram, YouTube, Facebook, Reddit) and custom URLs/paths (e.g., `youtube.com/shorts`) during active Focus Timer, Study Cycle, or Strict Focus sessions.
- **Instant Redirect & Custom Blocked Page**: Redirects blocked sites (including already-open tabs) to a local lavender `blocked.html` page showing the session label, live countdown, motivational note, and Return to FocusFlow button.
- **Per-Account Isolation**: Tracks the signed-in FocusFlow account ID (`accountUid`) locally and automatically clears all blocking rules, cached domains, and scheduled alarms when you sign out or switch Google accounts on a shared computer.
- **Anti-Bypass Guardrails**: Restores active rules if Chrome restarts before a session expires, re-checks client-side SPA navigations via `tabs.onUpdated`, and requires typing `END FOCUS` for an emergency unlock from the toolbar popup.
- **Study Cycle Alarms & Notifications**: Fires background notifications with Snooze (5 min) and Open FocusFlow actions via `chrome.alarms` and `chrome.notifications`.

## Permissions & Why They Are Required

| Permission | Purpose |
| --- | --- |
| `declarativeNetRequest` | Installs and removes dynamic redirect rules for the user's chosen blocked sites during active focus sessions. |
| `host_permissions` (`<all_urls>`) | Required by Chrome MV3 so dynamic `declarativeNetRequest` redirect rules can apply to any custom domain or URL the student chooses to block. The extension does not read, scrape, or transmit browsing history or page content. |
| `tabs` | Redirects already-open distracting tabs when blocking starts, catches SPA route changes (such as `youtube.com/shorts`), and focuses an existing FocusFlow tab when clicking Return. |
| `alarms` | Automatically unlocks blocked sites when a focus session finishes and triggers background Study Cycle alerts even if the FocusFlow tab is closed. |
| `notifications` | Displays desktop notifications when a study session or break ends (with snooze support). |
| `storage` | Stores the active session timer, synced blocked domain list, notification dedupe keys, and active account binding locally in `chrome.storage.local`. |

## Privacy Summary

- All extension data stays inside `chrome.storage.local` on your device.
- No browsing history, visited URLs, keystrokes, or page contents are collected, sold, or sent to external servers or advertisers.
- The extension only communicates with the FocusFlow web app origin via `window.postMessage` content-script bridging.

## Developer Mode Installation

1. Download `focusflow-extension.zip` from FocusFlow (**Distraction Control** or **Getting Started**) and extract it into a permanent folder (so `manifest.json` sits directly inside that folder).
2. Open Google Chrome and visit `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
5. Refresh your FocusFlow tab — the connection indicator will switch to **Extension Connected · v2.0.0**.

## Custom Production Domain Note

When hosting FocusFlow on a custom HTTPS domain outside `localhost`, `127.0.0.1`, or `*.run.app`, add your domain pattern (e.g., `"https://your-domain.com/*"`) to `content_scripts[0].matches` in `manifest.json` before submitting to the Chrome Web Store.

## Known Browser Limitations

- **Chrome completely closed**: Extensions do not run while Chrome is quit. On relaunch, `onStartup` restores active rules if the session end time is still in the future, or clears expired rules automatically.
- **Extension disabled/removed**: Chrome immediately removes dynamic blocking rules until the extension is re-enabled.
- **Incognito windows**: Enable **Allow in Incognito** under `chrome://extensions` → Details if you want blocking inside Incognito windows.
