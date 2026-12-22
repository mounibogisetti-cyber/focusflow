import { ArrowLeft, Database, Lock, ShieldCheck, Trash2, EyeOff, Globe } from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';

export function PrivacyPolicy() {
  const { setActivePage } = useFocusFlow();

  return (
    <div className="max-w-3xl space-y-6 animate-page-in">
      <section className="rounded-[28px] ff-card-lavender p-6 sm:p-8 space-y-2.5">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/80 dark:bg-[#241D39] text-[#5538B8] dark:text-[#CFC3FF]">
          <ShieldCheck className="w-3.5 h-3.5" />
          Privacy &amp; Data Handling Disclosure
        </span>
        <h2 className="font-journal text-3xl sm:text-4xl font-semibold text-[#282136] dark:text-[#F6F4FB]">
          FocusFlow Privacy Policy
        </h2>
        <p className="text-xs text-[#6B6186] dark:text-[#B3A9CC]">
          Last updated: December 2026 · Applies to the FocusFlow web app and companion Chrome extension (v2.0.0)
        </p>
      </section>

      <article className="rounded-[28px] ff-card p-6 sm:p-7 space-y-6 text-sm leading-relaxed text-[#4B4263] dark:text-[#CBC3DF]">
        <section className="space-y-2">
          <h3 className="font-journal text-2xl font-semibold text-[#282136] dark:text-[#F6F4FB] flex items-center gap-2">
            <Database className="w-4 h-4 text-[#6D4BD6]" />
            1. What information FocusFlow stores
          </h3>
          <p className="text-xs sm:text-sm">
            When you sign in with Google, Firebase Authentication provides your account ID (UID),
            verified email address, display name, and optional profile photo. Inside Cloud
            Firestore, FocusFlow stores only the productivity records you create under your own
            private path (<span className="font-mono text-xs">/users/&#123;your-uid&#125;/...</span>):
          </p>
          <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-[#5C5372] dark:text-[#B9B0CE]">
            <li>Profile preferences (display name, major, daily focus goal, timer &amp; theme settings)</li>
            <li>Study tasks, personal goals, saved quotes, and checklist progress</li>
            <li>Alarms, Study Cycle configurations, and active cycle timer state</li>
            <li>Completed focus session history and your chosen distracted website blocklist</li>
          </ul>
          <p className="text-xs sm:text-sm">
            If you browse without signing in, FocusFlow uses local sample data stored only in
            your browser&apos;s <span className="font-mono text-xs">localStorage</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-journal text-2xl font-semibold text-[#282136] dark:text-[#F6F4FB] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#6D4BD6]" />
            2. Account isolation &amp; security
          </h3>
          <p className="text-xs sm:text-sm">
            Every Firestore read, list query, write, and delete is enforced by server-side
            Firestore Security Rules scoped strictly to your authenticated user ID. No other
            student can read, list, modify, or delete your tasks, alarms, study cycles, focus
            history, or blocked website list. No private server keys or Firebase Admin
            credentials are included in the frontend app.
          </p>
          <p className="text-xs sm:text-sm">
            On shared browsers, signing out clears your cached local workspace and immediately
            resets the FocusFlow Chrome extension&apos;s active blocking rules and alarms so the
            next person never inherits your settings.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-journal text-2xl font-semibold text-[#282136] dark:text-[#F6F4FB] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#6D4BD6]" />
            3. Chrome extension data &amp; permissions
          </h3>
          <p className="text-xs sm:text-sm">
            The optional FocusFlow Manifest V3 extension stores your synced blocklist, active
            session label/end time, notification dedupe keys, and active account UID locally in{' '}
            <span className="font-mono text-xs">chrome.storage.local</span>.
          </p>
          <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-[#5C5372] dark:text-[#B9B0CE]">
            <li>
              <strong>No browsing history collection:</strong> The extension checks tab URLs
              locally solely to redirect sites on your active blocklist during Strict Focus Mode.
            </li>
            <li>
              <strong>No third-party tracking:</strong> It does not transmit visited URLs, page
              content, or personal information to external servers or advertisers.
            </li>
            <li>
              <strong>Required permissions:</strong> <span className="font-mono text-xs">declarativeNetRequest</span> and{' '}
              <span className="font-mono text-xs">&lt;all_urls&gt;</span> enforce custom site
              blocking; <span className="font-mono text-xs">tabs</span> redirects open blocked
              tabs; <span className="font-mono text-xs">alarms</span> and{' '}
              <span className="font-mono text-xs">notifications</span> power Study Cycle alerts;{' '}
              <span className="font-mono text-xs">storage</span> keeps session state locally.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="font-journal text-2xl font-semibold text-[#282136] dark:text-[#F6F4FB] flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-[#6D4BD6]" />
            4. What we never do
          </h3>
          <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-[#5C5372] dark:text-[#B9B0CE]">
            <li>We never sell, rent, or trade your personal information or study data.</li>
            <li>We do not show third-party advertising or cross-site tracking scripts.</li>
            <li>We do not share your blocked websites or focus logs with other users.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="font-journal text-2xl font-semibold text-[#282136] dark:text-[#F6F4FB] flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-[#6D4BD6]" />
            5. Exporting &amp; deleting your data
          </h3>
          <p className="text-xs sm:text-sm">
            At any time in <strong>Settings</strong>, you can export your full workspace as JSON,
            sign out of your browser session, or click <strong>Delete Account &amp; All Data</strong>{' '}
            to permanently erase your profile document, tasks, alarms, study cycles, focus
            sessions, goals, blocklist, and Firebase Authentication account. You may also remove
            local extension data at any time by uninstalling the extension in{' '}
            <span className="font-mono text-xs">chrome://extensions</span>.
          </p>
        </section>

        <div className="pt-3 border-t border-[#EFE7F8] dark:border-[#2C2444] flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setActivePage('settings')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium ff-btn-soft"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Manage account &amp; data
          </button>
          <button
            type="button"
            onClick={() => setActivePage('getting-started')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium ff-btn-soft"
          >
            Getting Started guide
          </button>
        </div>
      </article>
    </div>
  );
}
