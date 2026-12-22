import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Loader2, RefreshCw } from 'lucide-react';
import {
  buildVerifiedExtensionZip,
  formatArchiveBytes,
  triggerExtensionZipDownload,
  type VerifiedExtensionArchive,
} from '../../utils/extensionZip';

interface ExtensionZipButtonProps {
  variant?: 'default' | 'primary';
  compact?: boolean;
  onDownloaded?: (archive: VerifiedExtensionArchive) => void;
  onError?: (message: string) => void;
}

export function ExtensionZipButton({
  variant = 'default',
  compact = false,
  onDownloaded,
  onError,
}: ExtensionZipButtonProps) {
  const [archive, setArchive] = useState<VerifiedExtensionArchive | null>(null);
  const [preparing, setPreparing] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prepareArchive = useCallback(async (): Promise<VerifiedExtensionArchive | null> => {
    setPreparing(true);
    setError(null);
    try {
      const built = await buildVerifiedExtensionZip();
      setArchive(built);
      return built;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not build the extension ZIP archive.';
      setArchive(null);
      setError(message);
      return null;
    } finally {
      setPreparing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    buildVerifiedExtensionZip()
      .then((built) => {
        if (!active) return;
        setArchive(built);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setArchive(null);
        setError(
          err instanceof Error ? err.message : 'Could not build the extension ZIP archive.'
        );
      })
      .finally(() => {
        if (!active) return;
        setPreparing(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setError(null);

    try {
      // Always wait for a verified non-empty ZIP archive before starting download.
      const ready = archive ?? (await prepareArchive());
      if (!ready) {
        throw new Error('Archive is unavailable. Please fix missing files and retry.');
      }
      triggerExtensionZipDownload(ready);
      onDownloaded?.(ready);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to download extension ZIP.';
      setError(message);
      onError?.(message);
    } finally {
      setDownloading(false);
    }
  };

  const buttonClass =
    variant === 'primary'
      ? 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium ff-btn-primary disabled:opacity-60'
      : 'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#231D36] text-[#4C369E] dark:text-[#D5C9FF] border border-[#DDD2F4] dark:border-[#3D325E] hover:bg-[#F5F0FC] dark:hover:bg-[#2C2446] transition-colors disabled:opacity-60';

  return (
    <div className={compact ? 'space-y-1.5' : 'flex flex-wrap items-center gap-2.5'}>
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={preparing || downloading}
        className={buttonClass}
      >
        {preparing || downloading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        {preparing
          ? 'Preparing ZIP...'
          : downloading
          ? 'Downloading...'
          : 'Download Extension (.zip)'}
      </button>

      {archive && !preparing && !error && (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#216E54] dark:text-[#7CE0BD]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono tabular-nums">
            {archive.fileCount} files · {formatArchiveBytes(archive.sizeBytes)}
          </span>
          {!compact && (
            <span className="text-[#6B6186] dark:text-[#A99EC3]">
              (v{archive.manifestVersion}, manifest.json at root)
            </span>
          )}
        </span>
      )}

      {error && !preparing && (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-[#B42318] dark:text-[#FCA5A5]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void prepareArchive()}
            className="inline-flex items-center gap-1 underline font-medium hover:opacity-80"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </span>
      )}
    </div>
  );
}
