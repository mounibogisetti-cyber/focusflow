import { useState } from 'react';
import { Bell, ChevronDown, ChevronUp, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { useFocusFlow } from '../../context/FocusFlowContext';
import { ExtensionZipButton } from '../common/ExtensionZipButton';
import { formatArchiveBytes } from '../../utils/extensionZip';

const EXTENSION_FILES = [
  'manifest.json',
  'background.js',
  'content-bridge.js',
  'blocked.html',
  'blocked.js',
  'popup.html',
  'popup.js',
  'icon16.png',
  'icon48.png',
  'icon128.png',
  'README.md',
];

export function ExtensionBridgeCard() {
  const { cycle, strictFocus, setActivePage, showToast } = useFocusFlow();
  const [expanded, setExpanded] = useState(false);

  const downloadFile = async (filename: string) => {
    try {
      const resp = await fetch(`/focusflow-extension/${filename}`);
      if (!resp.ok) throw new Error('File unavailable');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      showToast(`Could not download ${filename}.`, 'warning');
    }
  };

  return (
    <article className="rounded-[28px] ff-card p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#F3ECFC] dark:bg-[#2A2244] text-[#6D4BD6] dark:text-[#C5B4FF] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-journal text-[20px] leading-tight font-semibold text-[#282136] dark:text-[#F6F4FB]">
              Background Alerts
            </h3>
            <p className="text-[11px] text-[#7D7296] dark:text-[#9D95B5]">
              Browser notifications &amp; Chrome extension blocker
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="p-1.5 rounded-xl text-[#7D7296] hover:bg-[#F3ECFC] dark:hover:bg-[#292140] transition-colors shrink-0"
          aria-label="Toggle Chrome extension setup"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Browser Notification Permission */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F2EBF9] dark:border-[#2C2444]">
        <div className="text-xs">
          <p className="font-medium text-[#282136] dark:text-[#F5F2FB]">Desktop notifications</p>
          <p className="text-[11px] text-[#7D7296] dark:text-[#9D95B5]">
            {cycle.notificationPermission === 'granted'
              ? 'Allowed — duplicate-free alerts enabled'
              : cycle.notificationPermission === 'denied'
              ? 'Blocked in browser settings'
              : cycle.notificationPermission === 'unsupported'
              ? 'Not supported in this browser'
              : 'Enable to receive study & break alerts'}
          </p>
        </div>
        {cycle.notificationPermission !== 'granted' &&
          cycle.notificationPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void cycle.enableNotifications()}
              className="px-3 py-1.5 rounded-xl text-xs font-medium ff-btn-soft shrink-0"
            >
              Enable
            </button>
          )}
      </div>

      {/* Chrome Extension Companion Status */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F2EBF9] dark:border-[#2C2444]">
        <div className="text-xs min-w-0">
          <p className="font-medium text-[#282136] dark:text-[#F5F2FB] flex items-center gap-1.5">
            {cycle.extensionConnected && (
              <ShieldCheck className="w-3.5 h-3.5 text-[#3E9A7A]" />
            )}
            Chrome extension bridge
          </p>
          <p className="text-[11px] text-[#7D7296] dark:text-[#9D95B5]">
            {cycle.extensionConnected
              ? `Connected v${strictFocus.extensionVersion || '2.0.0'} — alarms & site blocker synced`
              : 'Not detected (install extension for alarms & real blocking)'}
          </p>
        </div>
        <button
          type="button"
          onClick={cycle.checkExtension}
          aria-label="Re-check Chrome extension"
          className="p-2 rounded-xl ff-btn-soft shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Collapsible Setup & Optional Developer Package */}
      {expanded && (
        <div className="pt-3 border-t border-[#F2EBF9] dark:border-[#2C2444] space-y-3">
          <p className="text-[11.5px] leading-relaxed text-[#6E6489] dark:text-[#ABA0C6]">
            Install the FocusFlow extension once to enable background Study Cycle alerts and
            cross-tab website blocking. Connection and session sync happen automatically when
            you return to FocusFlow.
          </p>
          <button
            type="button"
            onClick={() => setActivePage('distractions')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium ff-btn-primary"
          >
            Set up in Distraction Control
          </button>

          <details className="pt-1">
            <summary className="cursor-pointer text-[11px] font-medium text-[#7D7296] dark:text-[#9D95B5] hover:text-[#5538B8]">
              Developer preview files
            </summary>
            <div className="pt-2.5 space-y-2.5">
              <ExtensionZipButton
                compact
                onDownloaded={(archive) =>
                  showToast(
                    `Downloaded ${archive.filename} (${archive.fileCount} files, ${formatArchiveBytes(archive.sizeBytes)}).`,
                    'success'
                  )
                }
                onError={(message) => showToast(message, 'warning')}
              />
              <div className="flex flex-wrap gap-1.5">
                {EXTENSION_FILES.map((file) => (
                  <button
                    key={file}
                    type="button"
                    onClick={() => void downloadFile(file)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-mono bg-[#F4EEFC] dark:bg-[#261E3B] text-[#5538B8] dark:text-[#C8B7FF] hover:bg-[#EAE0FA] transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    {file}
                  </button>
                ))}
              </div>
            </div>
          </details>
        </div>
      )}
    </article>
  );
}
