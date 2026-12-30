/** Service-worker update plumbing — notify the UI when a new version is ready. */

type UpdateListener = () => void;

let listener: UpdateListener | null = null;

/** Register (or clear with null) the callback fired when a new worker is waiting. */
export function onServiceWorkerUpdate(cb: UpdateListener | null): void {
  listener = cb;
}

/** Ask the waiting service worker to activate; controllerchange then reloads the app. */
export function applyServiceWorkerUpdate(): void {
  void navigator.serviceWorker.getRegistration().then((reg) => {
    if (reg?.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
  });
}

/** Wire update events on a freshly registered service worker (call from main.tsx). */
export function wireServiceWorkerUpdates(reg: ServiceWorkerRegistration): void {
  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      // A new version is ready only when it replaced an already-active worker.
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        listener?.();
      }
    });
  });
}
