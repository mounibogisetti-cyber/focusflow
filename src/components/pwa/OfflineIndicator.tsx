import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-4 py-2 rounded-2xl bg-[#FFF7E6]/95 dark:bg-[#2F2418]/95 border border-[#F3D8A8] dark:border-[#634828] shadow-lg backdrop-blur-md flex items-center gap-2 text-xs font-medium text-[#7A4F16] dark:text-[#F8D8A6] animate-toast-in"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#B7791F] dark:text-[#F6AD55]" />
      <span className="truncate">
        Offline mode — changes will sync when you&apos;re back online.
      </span>
    </div>
  );
}
