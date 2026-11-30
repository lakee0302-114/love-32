import { Capacitor } from '@capacitor/core';

// Triggers the native permission prompts for the app's features.
// Android only shows a prompt when a permission is not granted yet, so this is safe to call on every launch.
export async function requestAppPermissions() {
  if (!Capacitor.isNativePlatform()) return;

  // Location (Distance / Map)
  try {
    navigator.geolocation?.getCurrentPosition(() => {}, () => {}, { timeout: 8000 });
  } catch (e) {
    console.debug('[Permissions] location request failed', e);
  }

  // Camera + microphone (Screen share / Study / Video features)
  try {
    const stream = await navigator.mediaDevices?.getUserMedia({ audio: true, video: true });
    stream?.getTracks().forEach((t) => t.stop());
  } catch (e) {
    console.debug('[Permissions] camera/mic request failed or denied', e);
  }

  // Notifications
  try {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  } catch (e) {
    console.debug('[Permissions] notification request failed', e);
  }
}
