import { CheckCircle2, AlertTriangle, Sparkles, X } from 'lucide-react';
import { useFocusFlow } from '../../context/FocusFlowContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useFocusFlow();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] sm:w-auto pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-white/92 dark:bg-[#241E38]/92 backdrop-blur-xl text-[#221D35] dark:text-[#F5F2FB] text-sm border border-[#E6DCF8] dark:border-[#423663] shadow-[0_14px_34px_-10px_rgba(114,81,240,0.22)] animate-toast-in"
        >
          <span
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              toast.tone === 'success'
                ? 'bg-[#EAF8F2] dark:bg-[#19352B] text-[#1D8F63] dark:text-[#6EE7B7]'
                : toast.tone === 'warning'
                ? 'bg-[#FEF4E6] dark:bg-[#3A2C19] text-[#C67A1E] dark:text-[#FCD34D]'
                : 'bg-[#F2ECFD] dark:bg-[#332756] text-[#7251F0] dark:text-[#C4B5FD]'
            }`}
          >
            {toast.tone === 'success' && <CheckCircle2 className="w-4 h-4" />}
            {toast.tone === 'warning' && <AlertTriangle className="w-4 h-4" />}
            {toast.tone === 'default' && <Sparkles className="w-3.5 h-3.5" />}
          </span>
          <span className="flex-1 leading-snug font-medium text-[13px]">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#8E85A5] hover:text-[#221D35] dark:hover:text-white transition-colors p-1 rounded-lg hover:bg-[#F3EEFC] dark:hover:bg-[#332A52]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
