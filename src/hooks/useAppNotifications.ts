import { useCallback, useState } from 'react';
import type { AppEntry } from '../types/store';

export type NotificationStatus = NotificationPermission | 'unsupported';

const NOTIFY_OPT_IN_KEY = 'negm_notifications_opt_in';

async function dispatchBrowserNotification(
  title: string,
  options: NotificationOptions & { url?: string }
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const { url, ...notifOptions } = options;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          ...notifOptions,
          data: { url: url || './' },
        });
        return;
      }
    }
  } catch {
    // fallback to window Notification API
  }

  const n = new Notification(title, notifOptions);
  if (url) {
    n.onclick = () => {
      window.focus();
      window.location.hash = url.replace(/^#/, '');
      n.close();
    };
  }
}

function readSafePermission(supported: boolean): NotificationStatus {
  if (!supported) return 'unsupported';
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

function readSafeStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSafeStorage(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore storage errors in private mode
  }
}

export function useAppNotifications() {
  const isSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationStatus>(() =>
    readSafePermission(isSupported)
  );
  const [enabled, setEnabled] = useState<boolean>(() => {
    const perm = readSafePermission(isSupported);
    return perm === 'granted' && readSafeStorage(NOTIFY_OPT_IN_KEY) !== 'false';
  });

  const enableNotifications = useCallback(async (): Promise<'granted' | 'denied' | 'unsupported'> => {
    if (!isSupported) return 'unsupported';
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        writeSafeStorage(NOTIFY_OPT_IN_KEY, 'true');
        setEnabled(true);
        await dispatchBrowserNotification('NEGM STORE — الإشعارات مفعّلة', {
          body: 'سيصلك إشعار فوري فور نشر أي لعبة أو تطبيق Android جديد على المتجر.',
          icon: './pwa-192x192.png',
          badge: './pwa-192x192.png',
          tag: 'negm-notify-enabled',
          url: '#/',
        });
        return 'granted';
      }
      writeSafeStorage(NOTIFY_OPT_IN_KEY, 'false');
      setEnabled(false);
      return 'denied';
    } catch {
      return 'unsupported';
    }
  }, [isSupported]);

  const disableNotifications = useCallback(() => {
    writeSafeStorage(NOTIFY_OPT_IN_KEY, 'false');
    setEnabled(false);
  }, []);

  const notifyNewApp = useCallback(
    async (app: AppEntry) => {
      if (!isSupported || Notification.permission !== 'granted' || !enabled) return;
      await dispatchBrowserNotification(`جديد في NEGM STORE: ${app.name}`, {
        body: `${app.shortDesc} (v${app.version})`,
        icon: app.iconUrl || './pwa-192x192.png',
        badge: './pwa-192x192.png',
        tag: `negm-new-app-${app.id}`,
        url: `#/app/${app.slug}`,
      });
    },
    [enabled, isSupported]
  );

  return {
    isSupported,
    permission,
    enabled,
    enableNotifications,
    disableNotifications,
    notifyNewApp,
  };
}
