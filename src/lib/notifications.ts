import type { Deal } from '../types';

export function getLatestDealsDate(deals: Deal[]): string {
  let latest = '';
  for (const d of deals) {
    const candidate = d.updatedAt ?? '';
    if (candidate && candidate > latest) {
      latest = candidate;
    }
  }
  return latest || deals[0]?.validUntil || '';
}

export function formatDealsDateCs(isoDate: string): string {
  if (!isoDate) return 'aktuálně';
  const parsed = new Date(`${isoDate}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? isoDate : parsed.toLocaleDateString('cs-CZ');
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestDealsNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendDealsNotification(title: string, body: string): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return false;
  const options: NotificationOptions = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: 'setrilek-deals-update',
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    /* fallback na klasické Notification API */
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
