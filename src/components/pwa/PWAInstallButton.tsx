import { useState } from 'react';
import { Download, Share, PlusSquare, CheckCircle2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'card' | 'compact';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const handleClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    if (isInstallable) {
      await install();
    }
  };

  // For sidebar & compact buttons, hide automatically if already installed or not supported
  if (variant !== 'card') {
    if (isInstalled || (!isInstallable && !isIOS)) {
      return null;
    }
  }

  const iosModal = showIOSGuide && (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-[#282136]/45 backdrop-blur-[3px]"
      onClick={() => setShowIOSGuide(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
    >
      <div
        className="w-full max-w-sm rounded-3xl ff-card p-6 space-y-4 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3
              id="ios-install-title"
              className="font-journal text-xl font-semibold text-[#282136] dark:text-[#F8F5FD]"
            >
              Install FocusFlow
            </h3>
            <p className="text-xs text-[#6C6282] dark:text-[#A49DBB]">
              Add FocusFlow to your iPhone or iPad home screen for quick, app-like access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            aria-label="Close installation guide"
            className="p-1.5 rounded-xl text-[#7D7296] hover:bg-[#F3ECFC] dark:hover:bg-[#2A243F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="space-y-3 text-xs text-[#3C3352] dark:text-[#DED6F0]">
          <li className="flex items-center gap-3 p-3 rounded-2xl bg-[#F7F2FD] dark:bg-[#241D37]">
            <span className="w-8 h-8 rounded-xl bg-white dark:bg-[#352B53] text-[#6D4BD6] dark:text-[#C8BAFF] flex items-center justify-center shrink-0 shadow-sm">
              <Share className="w-4 h-4" />
            </span>
            <span>
              Tap the <strong className="font-semibold">Share</strong> button in Safari&apos;s toolbar.
            </span>
          </li>
          <li className="flex items-center gap-3 p-3 rounded-2xl bg-[#F7F2FD] dark:bg-[#241D37]">
            <span className="w-8 h-8 rounded-xl bg-white dark:bg-[#352B53] text-[#6D4BD6] dark:text-[#C8BAFF] flex items-center justify-center shrink-0 shadow-sm">
              <PlusSquare className="w-4 h-4" />
            </span>
            <span>
              Scroll down and choose <strong className="font-semibold">Add to Home Screen</strong>.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={() => setShowIOSGuide(false)}
          className="w-full py-2.5 px-4 rounded-2xl text-xs font-semibold ff-btn-primary"
        >
          Got it
        </button>
      </div>
    </div>
  );

  if (variant === 'card') {
    return (
      <>
        <section className="rounded-3xl ff-card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#6D4AFF] dark:text-[#A78BFA]" />
                Install App
              </h2>
              <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
                {isInstalled
                  ? 'FocusFlow is installed and running in standalone app mode on this device.'
                  : isInstallable || isIOS
                  ? 'Install FocusFlow on your phone or desktop for instant standalone launching and cached offline access to the app shell.'
                  : 'Open your browser menu and choose "Install app" or "Add to Home Screen" to install FocusFlow on this device.'}
              </p>
            </div>

            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#1F6A4F] dark:text-[#6EE7B7] bg-[#EFFAF5] dark:bg-[#173028] shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Installed
              </span>
            ) : isInstallable || isIOS ? (
              <button
                type="button"
                onClick={() => void handleClick()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium ff-btn-primary shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Install FocusFlow
              </button>
            ) : null}
          </div>
        </section>
        {iosModal}
      </>
    );
  }

  if (variant === 'compact') {
    return (
      <>
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => void handleClick()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium ff-btn-soft"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install FocusFlow App</span>
          </button>
        </div>
        {iosModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium ff-btn-soft"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>
      {iosModal}
    </>
  );
}
