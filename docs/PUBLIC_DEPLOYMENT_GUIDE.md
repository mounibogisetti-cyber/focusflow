# FocusFlow Public Deployment & Multi-User Verification Guide

This project is prepared for free, multi-user HTTPS sharing without publishing anything automatically. Follow these steps when you are ready to share FocusFlow publicly.

## 1. Pre-Deployment Security Review

- **No private credentials in frontend code**: Confirmed zero `firebase-admin`, private service-account keys, or server secrets inside `src/` or `public/`. Only standard public Firebase Web SDK identifiers exist in `firebase-applet-config.json`.
- **Firestore rules scoped per user**: Every collection under `/users/{userId}` (`tasks`, `alarms`, `sessions`, `distractions`, `goals`, `cycles`, and `cycleState/current`) enforces `isOwner(userId)` / `isVerifiedOwner(userId)` and checks `resource.data.ownerId == request.auth.uid` on list queries.
- **Client queries scoped per user**: Every `getDocs` call in `src/firebase/firestoreService.ts` queries `/users/{uid}/...` with `where('ownerId', '==', uid)`.
- **Independent browser cache & extension state**: `localStorage` caches are keyed per `uid`, and signing out or switching accounts clears local cache, notification dedupe keys, active alarms, and Chrome extension blocking rules.
- **Account deletion included**: Students can permanently delete their Firestore records and Firebase Auth account from **Settings → Delete Account** (with `"DELETE"` confirmation and automatic Google re-authentication if required).

> **Important**: Always review `firestore.rules` yourself before opening an app to the public, especially if you later add shared/collaborative features.

## 2. Hosting & Firebase Setup Checklist

1. **Publish / host on HTTPS**:
   - Use AI Studio **Publish** (or any static HTTPS host like Firebase Hosting / Cloud Run / Netlify serving the `dist/` folder built by `npm run build`).
2. **Firebase Authentication Authorized Domains**:
   - Open **Firebase Console → Authentication → Settings → Authorized domains**.
   - Ensure your public HTTPS domain (e.g., `your-app.run.app` or your custom domain) is listed so Google Sign-In popups succeed for all students.
3. **Verify Firestore Security Rules are deployed**:
   - Deploy `firestore.rules` (already validated with `@firebase/eslint-plugin-security-rules`) to your active Firebase project (`soy-elevator-160cq` / database `ai-studio-focusflow-15f0cc49-bb01-44e4-a8da-09d77453c117`).
4. **Update Chrome Extension origin (custom domains only)**:
   - If you deploy to a custom HTTPS domain outside `*.run.app`, add `"https://your-domain.com/*"` to `content_scripts[0].matches` in `public/focusflow-extension/manifest.json` and re-download/rebuild the extension ZIP.
5. **Quota awareness**:
   - FocusFlow uses Firestore Enterprise free-tier quotas (50k daily read units / 40k daily write units, resetting midnight Pacific). All queries are bounded with `limit(...)` and writes happen only on explicit user actions or phase transitions.

## 3. Chrome Web Store Submission Steps

1. Review `/docs/chrome-web-store/STORE_LISTING.md` for copy, single-purpose statement, permission justifications, and privacy questionnaire answers.
2. Upload the verified extension ZIP (`public/focusflow-extension.zip`, containing `manifest.json` at the root — 11 files total).
3. Attach `public/focusflow-extension/icon128.png` and screenshots from `docs/chrome-web-store/` (verify Chrome's exact 1280×800 or 640×400 screenshot pixel dimensions prior to upload).
4. Provide your public Privacy Policy page URL and submit for review.

## 4. Two-Account Manual Isolation Test Checklist

Before announcing FocusFlow to other students, run this quick test using **two real Google accounts** (Student A and Student B):

1. **Account A setup**:
   - Sign in as **Student A**.
   - Create task `"A — Biology Midterm"`, alarm `"A — 07:00 Review"`, Study Cycle `"A — Bio/Chem"`, and enable blocking on `instagram.com` only.
   - Start **Strict Focus** and verify `https://instagram.com` redirects to the lavender FocusFlow blocked page.
2. **Sign out & verify reset**:
   - Click **Settings → Sign Out**.
   - Verify the extension popup shows **OFF** and `https://instagram.com` loads normally again.
3. **Account B isolation**:
   - Sign in as **Student B** (same browser or a second browser profile).
   - Confirm Student B sees **zero** of Student A's tasks, alarms, study cycles, focus history, or blocked sites.
   - Create task `"B — Calculus Set"`, alarm `"B — 09:00 Lab"`, Study Cycle `"B — Math/Physics"`, and enable blocking on `reddit.com` only.
   - Start **Strict Focus** and verify `reddit.com` is blocked while `instagram.com` is accessible.
4. **Cross-user Firestore check**:
   - Switch back to **Student A** and verify only `"A — ..."` records and `instagram.com` remain.
5. **Account deletion check**:
   - On a disposable test Google account, click **Settings → Delete Account**, type `DELETE`, confirm, and verify its `/users/{uid}` document and subcollections are gone in the Firebase Console.
