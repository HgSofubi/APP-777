// Real OS-level notifications, routed through the registered service worker
// so they work even if the tab isn't focused (as long as the app/browser process is running).

export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch (e) {
    return 'denied';
  }
}

export async function sendNotification(title, options = {}) {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const payload = {
    body: options.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: options.tag || 'bitacora-recordatorio',
    requireInteraction: false,
    ...options,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, payload);
        return true;
      }
    }
    // fallback for browsers/contexts without an active service worker registration
    new Notification(title, payload);
    return true;
  } catch (e) {
    console.error('No se pudo enviar la notificación', e);
    return false;
  }
}
