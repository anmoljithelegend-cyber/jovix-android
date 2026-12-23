// Native-ready notification helper supporting Capacitor LocalNotifications and Browser Notification API

export interface CapacitorLocalNotificationsPlugin {
  requestPermissions?: () => Promise<{ display?: string }>;
  checkPermissions?: () => Promise<{ display?: string }>;
  schedule?: (options: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      smallIcon?: string;
      channelId?: string;
      extra?: Record<string, unknown>;
      schedule?: { at: Date };
    }>;
  }) => Promise<void>;
  createChannel?: (channel: {
    id: string;
    name: string;
    description?: string;
    importance?: number;
    visibility?: number;
    sound?: string;
    vibration?: boolean;
  }) => Promise<void>;
}

export interface CapacitorSharePlugin {
  share?: (options: {
    title?: string;
    text?: string;
    url?: string;
    files?: string[];
    dialogTitle?: string;
  }) => Promise<unknown>;
  canShare?: () => Promise<{ value: boolean }>;
}

export interface CapacitorFilesystemPlugin {
  writeFile?: (options: {
    path: string;
    data: string;
    directory: string;
    recursive?: boolean;
  }) => Promise<{ uri: string }>;
  getUri?: (options: {
    path: string;
    directory: string;
  }) => Promise<{ uri: string }>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: Record<string, unknown>;
}

export function getCapacitor(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap || null;
}

export function getCapacitorPlugin<T>(name: string): T | null {
  const cap = getCapacitor();
  if (!cap?.Plugins) return null;
  const plugin = cap.Plugins[name];
  return plugin ? (plugin as T) : null;
}

export function isNativeCapacitor(): boolean {
  const cap = getCapacitor();
  return Boolean(cap?.isNativePlatform?.());
}

let permissionPromptAttempted = false;
let channelInitialized = false;

async function ensureAndroidChannel(localNotifs: CapacitorLocalNotificationsPlugin) {
  if (channelInitialized || !localNotifs.createChannel) return;
  try {
    await localNotifs.createChannel({
      id: 'jovix_realtime',
      name: 'Jovix Alerts',
      description: 'Calls, messages, likes, comments, and follows',
      importance: 5,
      visibility: 1,
      vibration: true,
    });
    channelInitialized = true;
  } catch {
    // Non-fatal on platforms that do not support channels
  }
}

/**
 * Requests notification permissions automatically via Capacitor LocalNotifications (when available)
 * and the standard browser Notification API so Android/Web do not mark notifications as blocked.
 */
export async function requestNotificationPermissions(force = false): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
  if (typeof window === 'undefined') return 'unsupported';
  if (permissionPromptAttempted && !force) {
    if (typeof Notification !== 'undefined') return Notification.permission;
    return 'default';
  }
  permissionPromptAttempted = true;

  // 1. Capacitor native LocalNotifications (Android / iOS)
  const localNotifs = getCapacitorPlugin<CapacitorLocalNotificationsPlugin>('LocalNotifications');
  if (localNotifs?.requestPermissions) {
    try {
      await ensureAndroidChannel(localNotifs);
      const res = await localNotifs.requestPermissions();
      if (res?.display === 'granted') {
        return 'granted';
      }
      if (res?.display === 'denied') {
        return 'denied';
      }
    } catch {
      // Fall through to browser Notification API
    }
  }

  // 2. Standard Web Notification API
  if (typeof Notification === 'undefined') {
    return 'unsupported';
  }

  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }

  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'default';
  }
}

export interface SystemNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  data?: Record<string, unknown>;
}

let notifSeq = 1000;

/**
 * Dispatches a native Capacitor LocalNotification when available,
 * or a browser system Notification if permission is granted.
 */
export async function showSystemNotification(payload: SystemNotificationPayload): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const localNotifs = getCapacitorPlugin<CapacitorLocalNotificationsPlugin>('LocalNotifications');
  if (localNotifs?.schedule && isNativeCapacitor()) {
    try {
      await ensureAndroidChannel(localNotifs);
      const id = (notifSeq++ % 2147483000) + 1;
      await localNotifs.schedule({
        notifications: [
          {
            id,
            title: payload.title,
            body: payload.body,
            channelId: 'jovix_realtime',
            extra: payload.data,
            schedule: { at: new Date(Date.now() + 100) },
          },
        ],
      });
      return true;
    } catch {
      // Fall through to browser Notification API
    }
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const notif = new Notification(payload.title, {
        body: payload.body,
        tag: payload.tag || `jovix-${Date.now()}`,
        silent: false,
      });
      notif.onclick = () => {
        try {
          window.focus();
          notif.close();
        } catch {
          // Ignore focus errors inside iframes
        }
      };
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Subtle Web Audio chime for incoming in-app notifications (messages, likes, comments, follows).
 */
export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now); // D5
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.11); // A5
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Autoplay policy or unsupported environment
  }
}
