# FocusFlow Chrome Extension — Chrome Web Store Submission Pack

## Store Listing Metadata

- **Extension Name**: FocusFlow — Strict Blocker & Study Companion
- **Version**: `2.0.0` (Manifest V3)
- **Category**: Productivity
- **Pricing**: Free
- **Primary Language**: English

## Short Description (under 132 characters)

Block distracting websites during FocusFlow study sessions and receive background Study Cycle alarms & break notifications.

## Detailed Description

Stay focused during exams, deep study blocks, and multi-subject rotations with the **FocusFlow** companion extension.

**What it does:**
- **Real Website Blocking (`declarativeNetRequest`)**: Automatically blocks Instagram, YouTube, Facebook, Reddit, and your own custom domains or paths (such as `youtube.com/shorts`) whenever a Focus Timer, Study Cycle study phase, or manual Strict Focus lock starts in FocusFlow.
- **Instant Tab Protection**: Redirects already-open distracting tabs immediately when Strict Focus begins and guards client-side navigations (like opening YouTube Shorts) while you study.
- **Calming FocusFlow Blocked Page**: Replaces blocked tabs with a serene lavender reminder displaying your current session name, live countdown timer, a motivational quote, and a one-click **Return to FocusFlow** button.
- **Per-Account Privacy & Isolation**: Connects privately to whichever FocusFlow Google account is signed into the web app. Signing out or switching accounts immediately clears the previous user's blocklist, active rules, and scheduled alarms.
- **Background Study Cycle Alarms**: Delivers desktop notifications with **Snooze 5 min** and **Open FocusFlow** actions even if your FocusFlow tab is closed (while Chrome stays running).
- **Anti-Bypass Friction**: Restores active rules if Chrome restarts during a session and requires typing `END FOCUS` in the toolbar popup to emergency-unlock early.

**Note on Browser Behavior:**
- Extensions do not run while Chrome is completely closed; on relaunch, FocusFlow restores active blocking rules if your session end time is still in the future or clears expired rules automatically.
- To block distracting sites in Incognito windows, enable **Allow in Incognito** under `chrome://extensions` → Details.

## Single Purpose Statement (Chrome Web Store Privacy Tab)

FocusFlow helps students avoid distracting websites during active study sessions and notifies them when Study Cycle focus or break blocks end.

## Permission Justifications (Copy into Chrome Web Store Dashboard)

- **`declarativeNetRequest`**: Required to dynamically add and remove redirect rules that block the user's selected distracting websites during active FocusFlow sessions.
- **`host_permissions` (`<all_urls>`)**: Required by Chrome MV3 so `declarativeNetRequest` redirect rules can apply to any custom domain or URL path the user chooses to add to their blocklist. The extension does not collect, scrape, or transmit browsing history or page contents.
- **`tabs`**: Required to redirect already-open distracting tabs when Strict Focus starts, detect SPA route changes (such as `youtube.com/shorts`), and focus an existing FocusFlow tab when the user clicks **Return to FocusFlow**.
- **`alarms`**: Required to schedule background Study Cycle end-of-session notifications and automatically deactivate Strict Focus blocking when a timed session finishes.
- **`notifications`**: Required to show native desktop notifications with Snooze/Open actions when study or break blocks transition.
- **`storage`**: Required to store the active session state, synced domain blocklist, notification dedupe keys, and active account binding locally on the user's device (`chrome.storage.local`).

## Data Usage & Privacy Disclosures (Chrome Web Store Questionnaire)

- **Collects personally identifiable information?** No (only stores the opaque Firebase account UID locally in `chrome.storage.local` to isolate shared-browser sessions; never transmits it off-device).
- **Collects browsing history / web activity?** No. URLs are checked locally in memory solely against the user's active blocklist.
- **Sells or transfers user data to third parties?** No.
- **Uses user data for personalized advertising or creditworthiness?** No.
- **Remote code execution?** No. All scripts (`background.js`, `content-bridge.js`, `blocked.js`, `popup.js`) are packaged locally inside the extension archive.

## Checklist Before Uploading to Chrome Web Store Developer Dashboard

1. Add your final production HTTPS website origin (for example `"https://focusflow.yourdomain.com/*"`) to `content_scripts[0].matches` inside `public/focusflow-extension/manifest.json` if you host outside `*.run.app`.
2. Rebuild the extension archive (`public/focusflow-extension.zip`) and confirm `manifest.json` sits at the root of the ZIP.
3. Upload the ZIP in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
4. Attach the store icon (`icon128.png`) and the generated promo screenshots from this folder (resize/verify 1280×800 or 640×400 PNG before submission if Chrome requires exact pixel dimensions).
5. Enter your hosted FocusFlow Privacy Policy URL (pointing to your deployed app's Privacy Policy page) and submit for review.
