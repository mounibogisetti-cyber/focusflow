import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldOff,
  Lock,
  Unlock,
  RefreshCw,
  ExternalLink,
  Chrome,
  Loader2,
  Sparkles,
  CheckCircle2,
  Timer,
  AlertTriangle,
} from 'lucide-react';
import { useFocusFlow } from '../../context/FocusFlowContext';
import {
  CHROME_WEB_STORE_URL,
  IS_WEB_STORE_CONFIGURED,
} from '../../config/extension';
import { pingExtension } from '../../utils/notifications';
import { ExtensionZipButton } from '../common/ExtensionZipButton';
import { formatArchiveBytes } from '../../utils/extensionZip';

const WEBSITE_ONLY_STORAGE_KEY = 'focusflow_website_only_mode_v1';

export function ExtensionOnboardingCard() {
  const { strictFocus, cycle, setActivePage, showToast } = useFocusFlow();

  const [waitingForInstall, setWaitingForInstall] = useState(false);
  const [confirmUnlock, setConfirmUnlock] = useState(false);
  const [websiteOnlyMode, setWebsiteOnlyMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(WEBSITE_ONLY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const checking = strictFocus.extensionConnecting;

  useEffect(() => {
    if (strictFocus.extensionConnected) {
      setWaitingForInstall(false);
    }
  }, [strictFocus.extensionConnected]);

  // While user is installing from Chrome Web Store, poll gently until connected.
  useEffect(() => {
    if (!waitingForInstall || strictFocus.extensionConnected) return;
    const interval = window.setInterval(() => {
      pingExtension();
    }, 2000);
    const timeout = window.setTimeout(() => {
      setWaitingForInstall(false);
    }, 120000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [waitingForInstall, strictFocus.extensionConnected]);

  const handleAddToChrome = () => {
    if (!IS_WEB_STORE_CONFIGURED || !CHROME_WEB_STORE_URL) return;
    setWaitingForInstall(true);
    window.open(CHROME_WEB_STORE_URL, '_blank', 'noopener,noreferrer');
    showToast(
      'After installing from Chrome Web Store, return here to auto-connect.',
      'default'
    );
  };

  const handleEnableWebsiteOnly = () => {
    setWebsiteOnlyMode(true);
    try {
      window.localStorage.setItem(WEBSITE_ONLY_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    showToast(
      'Website-only Focus Mode ready. External websites will not be blocked.',
      'default'
    );
  };

  const handleCheckConnection = () => {
    cycle.checkExtension();
  };

  const handleStrictButtonClick = () => {
    if (strictFocus.manualActive) {
      setConfirmUnlock(true);
    } else {
      setConfirmUnlock(false);
      strictFocus.toggleManualStrict(true);
    }
  };

  const handleConfirmUnlock = () => {
    setConfirmUnlock(false);
    strictFocus.toggleManualStrict(false);
  };

  const previewUrl = `/focusflow-extension/blocked.html?site=${encodeURIComponent(
    strictFocus.activeDomains[0] || 'instagram.com'
  )}&task=${encodeURIComponent(strictFocus.reasonLabel || 'Strict Focus Preview')}`;

  // Connected state: clean live control card
  if (strictFocus.extensionConnected) {
    const blockingVerified =
      strictFocus.isActive &&
      strictFocus.extensionStrictActive &&
      strictFocus.extensionRuleCount > 0;
    const blockingUnverified =
      strictFocus.isActive && !blockingVerified;

    return (
      <section className="rounded-[28px] ff-card-lavender p-6 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#E6F6F0] text-[#216E54] dark:bg-[#16342A] dark:text-[#7CE0BD]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Extension Connected{strictFocus.extensionVersion ? ` · v${strictFocus.extensionVersion}` : ''}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                  blockingVerified
                    ? 'bg-[#6D4BD6] text-white shadow-sm'
                    : blockingUnverified || strictFocus.extensionError
                    ? 'bg-[#FEF3E6] text-[#9A5B13] dark:bg-[#3A2815] dark:text-[#F6C88A]'
                    : 'bg-white/80 dark:bg-[#241D39] text-[#5B507A] dark:text-[#CFC5E8]'
                }`}
              >
                {blockingVerified ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : blockingUnverified || strictFocus.extensionError ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
                {blockingVerified
                  ? `Blocking Active · ${strictFocus.extensionRuleCount} ${strictFocus.extensionRuleCount === 1 ? 'rule' : 'rules'}`
                  : blockingUnverified
                  ? 'Rules Not Active'
                  : strictFocus.extensionError
                  ? 'Extension Error'
                  : 'Auto-Sync Ready'}
              </span>
            </div>

            <h2 className="font-journal text-3xl sm:text-[34px] leading-tight font-semibold text-[#282136] dark:text-[#F6F4FB]">
              Strict Distraction Blocking
            </h2>

            <p className="text-sm text-[#5D5378] dark:text-[#B8AFCE] max-w-2xl leading-relaxed">
              {blockingVerified ? (
                <>
                  Blocking <span className="font-mono font-medium">{strictFocus.activeDomains.length}</span>{' '}
                  {strictFocus.activeDomains.length === 1 ? 'site' : 'sites'} during{' '}
                  <span className="font-medium text-[#3B2E66] dark:text-[#EDE8FC]">
                    {strictFocus.reasonLabel}
                  </span>{' '}
                  ({strictFocus.extensionRuleCount} verified browser{' '}
                  {strictFocus.extensionRuleCount === 1 ? 'rule' : 'rules'}).
                </>
              ) : blockingUnverified ? (
                <>
                  Focus session (<span className="font-medium text-[#3B2E66] dark:text-[#EDE8FC]">{strictFocus.reasonLabel}</span>)
                  is running, but 0 browser blocking rules are verified right now. Click{' '}
                  <span className="font-medium">Sync now</span> or inspect the extension service worker logs.
                </>
              ) : (
                <>
                  FocusFlow automatically turns blocking on when you start a Focus Timer,
                  Study Cycle study block, or Strict Focus below — and unlocks cleanly when
                  your session ends or enters a break.
                </>
              )}
            </p>

            {strictFocus.extensionError && (
              <div className="mt-2 rounded-2xl bg-[#FEF2F2] dark:bg-[#3B181A] border border-[#FECACA] dark:border-[#6E262B] px-3.5 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-start gap-2 max-w-2xl">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold">Blocking rule error reported by extension</p>
                  <p className="mt-0.5 break-words">{strictFocus.extensionError}</p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            {!confirmUnlock ? (
              <button
                type="button"
                onClick={handleStrictButtonClick}
                className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-medium transition-all ${
                  strictFocus.manualActive
                    ? 'bg-white dark:bg-[#231D36] text-[#5B3FC4] dark:text-[#D1C4FF] border border-[#D4C7F3] dark:border-[#433769] hover:bg-[#F6F2FC]'
                    : 'ff-btn-primary'
                }`}
              >
                {strictFocus.manualActive ? (
                  <>
                    <ShieldOff className="w-4 h-4" />
                    End Strict Focus
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    Start Strict Focus
                  </>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-white/90 dark:bg-[#201A33] p-1.5 rounded-2xl border border-[#DFD4F6] dark:border-[#3D325D]">
                <button
                  type="button"
                  onClick={() => setConfirmUnlock(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#544970] dark:text-[#CFC5E8] hover:bg-[#F3EEFC] dark:hover:bg-[#2B2345]"
                >
                  Keep blocking
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUnlock}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#B42318] text-white hover:bg-[#912018]"
                >
                  Confirm stop
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCheckConnection}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium ff-btn-soft"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync now
              </button>
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium ff-btn-soft"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Preview block page
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Not connected state: Web Store button if configured, otherwise free ZIP download flow
  return (
    <section className="rounded-[28px] ff-card-lavender p-6 sm:p-7 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                checking || waitingForInstall
                  ? 'bg-white/85 dark:bg-[#241D39] text-[#5538B8] dark:text-[#CFC3FF]'
                  : 'bg-[#FEF3E6] text-[#9A5B13] dark:bg-[#3A2815] dark:text-[#F6C88A]'
              }`}
            >
              {checking || waitingForInstall ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-[#D9822B]" />
              )}
              {waitingForInstall
                ? 'Waiting for installation…'
                : checking
                ? 'Checking extension…'
                : 'Extension Not Detected'}
            </span>

            {websiteOnlyMode && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/80 dark:bg-[#241D39] text-[#5B507A] dark:text-[#CFC5E8]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#6D4BD6]" />
                Website-Only Mode active
              </span>
            )}
          </div>

          <h2 className="font-journal text-3xl sm:text-[34px] leading-tight font-semibold text-[#282136] dark:text-[#F6F4FB]">
            Block distractions automatically while you study
          </h2>

          <p className="text-sm text-[#5D5378] dark:text-[#B8AFCE] max-w-2xl leading-relaxed">
            {IS_WEB_STORE_CONFIGURED
              ? 'Install the free FocusFlow Chrome extension once. After that, FocusFlow detects it automatically and syncs your blocked sites whenever a Focus Timer or Study Cycle begins.'
              : 'Download the free FocusFlow Chrome extension once and load it in Chrome. After installation, FocusFlow detects it automatically and syncs your blocked sites whenever a Focus Timer or Study Cycle begins.'}
          </p>

          {!checking && strictFocus.extensionError && (
            <div className="mt-2 rounded-2xl bg-[#FEF2F2] dark:bg-[#3B181A] border border-[#FECACA] dark:border-[#6E262B] px-3.5 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-start gap-2 max-w-2xl">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-semibold">Connection error details</p>
                <p className="mt-0.5 break-words">{strictFocus.extensionError}</p>
              </div>
            </div>
          )}
        </div>

        {/* Primary Action: Add to Chrome (only when Web Store URL is set) OR verified ZIP download */}
        <div className="flex flex-col items-stretch sm:items-start lg:items-end gap-2.5 shrink-0">
          {IS_WEB_STORE_CONFIGURED ? (
            <button
              type="button"
              onClick={handleAddToChrome}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-medium ff-btn-primary whitespace-nowrap"
            >
              <Chrome className="w-4 h-4" />
              Add to Chrome
            </button>
          ) : (
            <ExtensionZipButton
              variant="primary"
              compact
              onDownloaded={(archive) =>
                showToast(
                  `Downloaded ${archive.filename} (${archive.fileCount} files, ${formatArchiveBytes(archive.sizeBytes)}).`,
                  'success'
                )
              }
              onError={(message) => showToast(message, 'warning')}
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCheckConnection}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium ff-btn-soft whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              Re-check connection
            </button>

            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium ff-btn-soft whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Preview blocked page
            </a>
          </div>
        </div>
      </div>

      {/* 3 simple one-time setup steps matching whichever distribution mode is active */}
      {IS_WEB_STORE_CONFIGURED ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/75 dark:bg-[#1C162C]/80 border border-[#EAE0F8] dark:border-[#32294D] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7658D9] dark:text-[#C4B5FD]">
              Step 1 · One time
            </p>
            <p className="mt-1 text-xs font-medium text-[#282136] dark:text-[#F6F4FB]">
              Add FocusFlow to Chrome
            </p>
            <p className="mt-0.5 text-[11px] text-[#6A6084] dark:text-[#ACA2C4]">
              A single quick install enables real tab protection across Chrome.
            </p>
          </div>

          <div className="rounded-2xl bg-white/75 dark:bg-[#1C162C]/80 border border-[#EAE0F8] dark:border-[#32294D] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7658D9] dark:text-[#C4B5FD]">
              Step 2 · Automatic
            </p>
            <p className="mt-1 text-xs font-medium text-[#282136] dark:text-[#F6F4FB]">
              Instant connection check
            </p>
            <p className="mt-0.5 text-[11px] text-[#6A6084] dark:text-[#ACA2C4]">
              Return to this tab and your status updates automatically to Connected.
            </p>
          </div>

          <div className="rounded-2xl bg-white/75 dark:bg-[#1C162C]/80 border border-[#EAE0F8] dark:border-[#32294D] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7658D9] dark:text-[#C4B5FD]">
              Step 3 · Effortless
            </p>
            <p className="mt-1 text-xs font-medium text-[#282136] dark:text-[#F6F4FB]">
              Sessions sync by themselves
            </p>
            <p className="mt-0.5 text-[11px] text-[#6A6084] dark:text-[#ACA2C4]">
              Starting or ending a focus block turns site blocking on and off automatically.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/75 dark:bg-[#1C162C]/80 border border-[#EAE0F8] dark:border-[#32294D] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7658D9] dark:text-[#C4B5FD]">
              Step 1 · Download
            </p>
            <p className="mt-1 text-xs font-medium text-[#282136] dark:text-[#F6F4FB]">
              Download &amp; unzip once
            </p>
            <p className="mt-0.5 text-[11px] text-[#6A6084] dark:text-[#ACA2C4]">
              Save <span className="font-mono">focusflow-extension.zip</span> and extract it
              so <span className="font-mono">manifest.json</span> is inside the folder.
            </p>
          </div>

          <div className="rounded-2xl bg-white/75 dark:bg-[#1C162C]/80 border border-[#EAE0F8] dark:border-[#32294D] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7658D9] dark:text-[#C4B5FD]">
              Step 2 · Load in Chrome
            </p>
            <p className="mt-1 text-xs font-medium text-[#282136] dark:text-[#F6F4FB]">
              Developer mode → Load unpacked
            </p>
            <p className="mt-0.5 text-[11px] text-[#6A6084] dark:text-[#ACA2C4]">
              Open <span className="font-mono">chrome://extensions</span>, turn on Developer
              mode, and choose the extracted folder.
            </p>
          </div>

          <div className="rounded-2xl bg-white/75 dark:bg-[#1C162C]/80 border border-[#EAE0F8] dark:border-[#32294D] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7658D9] dark:text-[#C4B5FD]">
              Step 3 · Auto-sync
            </p>
            <p className="mt-1 text-xs font-medium text-[#282136] dark:text-[#F6F4FB]">
              Return to FocusFlow
            </p>
            <p className="mt-0.5 text-[11px] text-[#6A6084] dark:text-[#ACA2C4]">
              FocusFlow detects the extension automatically and syncs every focus session and
              blocked site.
            </p>
          </div>
        </div>
      )}

      {/* Website-Only Focus Mode fallback with honest limitation disclosure */}
      <div className="rounded-2xl bg-white/70 dark:bg-[#1B152A]/75 border border-[#E7DDF8] dark:border-[#332A4F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <Sparkles className="w-4 h-4 text-[#6D4BD6] dark:text-[#C4B5FD] mt-0.5 shrink-0" />
          <div className="text-xs leading-relaxed text-[#574D72] dark:text-[#C2B8D8]">
            <p className="font-semibold text-[#282136] dark:text-[#F6F4FB]">
              Prefer not to install an extension? Use Website-Only Focus Mode
            </p>
            <p className="mt-0.5">
              Tracks your focus timer, plays gentle chimes, logs tab switches away from
              FocusFlow, and keeps your readiness checklist handy.{' '}
              <strong className="text-[#7A4B16] dark:text-[#F6C88A]">
                Note: Website-only mode cannot actually block external websites
              </strong>{' '}
              like Instagram or YouTube—browsers require an extension for cross-tab blocking.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!websiteOnlyMode ? (
            <button
              type="button"
              onClick={handleEnableWebsiteOnly}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#261F3C] text-[#4C369E] dark:text-[#D5C9FF] border border-[#DDD2F4] dark:border-[#3F3462] hover:bg-[#F5F0FC] transition-colors whitespace-nowrap"
            >
              Use Website-Only Mode
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActivePage('timer')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium ff-btn-soft whitespace-nowrap"
            >
              <Timer className="w-3.5 h-3.5" />
              Open Focus Timer
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
