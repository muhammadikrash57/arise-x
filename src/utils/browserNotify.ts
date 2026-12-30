/**
 * Platform notification helper with graceful fallback.
 *
 * The in-app notification center is always the source of truth. Browser
 * notifications are a best-effort mirror that only fire when the user has
 * explicitly opted in AND granted permission. If the platform refuses
 * (unsupported, denied, or not granted), everything silently degrades to
 * in-app notifications — the app never blocks on this.
 */

export function browserNotifySupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function browserNotifyPermission(): NotificationPermission | 'unsupported' {
  if (!browserNotifySupported()) return 'unsupported';
  return Notification.permission;
}

/** Requests permission. Never throws — failures map to 'denied'. */
export async function requestBrowserNotifyPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!browserNotifySupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

/** Sends a platform notification. Returns whether it was actually shown. */
export function sendBrowserNotification(title: string, body?: string): boolean {
  try {
    if (!browserNotifySupported()) return false;
    if (Notification.permission !== 'granted') return false;
    // `new Notification` can throw in some WebViews even when supported.
    new Notification(title, { body: body ?? '', tag: `arise-x-${Date.now()}` });
    return true;
  } catch {
    return false;
  }
}
