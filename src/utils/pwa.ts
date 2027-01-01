import { registerSW } from 'virtual:pwa-register';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

export function initPWA(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      // Check periodically for updated builds without disrupting active timers
      window.setInterval(() => {
        if (!navigator.onLine) return;
        registration.update().catch(() => {
          // Silently ignore transient network issues while polling for updates
        });
      }, UPDATE_CHECK_INTERVAL_MS);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          registration.update().catch(() => {
            // Silently ignore transient network issues on resume
          });
        }
      });
    },
    onRegisterError(error) {
      console.warn('FocusFlow service worker registration failed:', error);
    },
  });
}
