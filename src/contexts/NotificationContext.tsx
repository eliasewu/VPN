import { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from 'react';
import { useWebSocket } from './WebSocketContext';

// ═══════════════════════════════════════════════════════════════
//  Notification Context — Toast system + WebSocket push alerts
// ═══════════════════════════════════════════════════════════════

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  /** Optional category for filtering (e.g., 'device', 'call', 'registration', 'system') */
  category?: string;
  /** Auto-expire duration in ms (default: 8000) */
  duration?: number;
  /** Timestamp */
  createdAt: number;
  /** Whether user has seen/dismissed it */
  read: boolean;
}

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  /** Add a toast notification */
  notify: (type: NotificationType, title: string, message: string, opts?: Partial<Pick<AppNotification, 'category' | 'duration'>>) => void;
  /** Dismiss a notification by id */
  dismiss: (id: string) => void;
  /** Mark all as read */
  markAllRead: () => void;
  /** Clear all notifications */
  clearAll: () => void;
  /** Whether the notification panel is open */
  panelOpen: boolean;
  /** Toggle the notification panel */
  togglePanel: () => void;
  /** Close the notification panel */
  closePanel: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const MAX_NOTIFICATIONS = 100;
const DEFAULT_DURATION = 8000;

let notifId = 0;
const genId = () => `notif_${++notifId}_${Date.now()}`;

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const timersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const { on, isConnected } = useWebSocket();
  const hasConnectedOnceRef = useRef(false);

  // ── Add notification with auto-expire ──
  const notify = useCallback((
    type: NotificationType,
    title: string,
    message: string,
    opts?: Partial<Pick<AppNotification, 'category' | 'duration'>>,
  ) => {
    const id = genId();
    const duration = opts?.duration ?? DEFAULT_DURATION;
    const notif: AppNotification = {
      id, type, title, message,
      category: opts?.category,
      duration,
      createdAt: Date.now(),
      read: false,
    };

    setNotifications(prev => {
      const next = [notif, ...prev];
      // Cap at MAX_NOTIFICATIONS
      return next.length > MAX_NOTIFICATIONS ? next.slice(0, MAX_NOTIFICATIONS) : next;
    });

    // Auto-expire (unless duration is 0 = persistent)
    if (duration > 0) {
      const timer = setTimeout(() => {
        dismiss(id);
        timersRef.current.delete(id);
      }, duration);
      timersRef.current.set(id, timer);
    }
  }, []);

  // ── Dismiss ──
  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  // ── Mark all read ──
  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }, []);

  // ── Clear all ──
  const clearAll = useCallback(() => {
    // Clear all timers
    for (const timer of timersRef.current.values()) clearTimeout(timer);
    timersRef.current.clear();
    setNotifications([]);
  }, []);

  // ── Panel toggles ──
  const togglePanel = useCallback(() => {
    setPanelOpen(prev => {
      if (!prev) markAllRead(); // Mark read when opening
      return !prev;
    });
  }, [markAllRead]);
  const closePanel = useCallback(() => setPanelOpen(false), []);

  // ── WebSocket alert listeners ──
  useEffect(() => {
    // Device offline/online alerts
    const unsubDevice = on('alert:device', (data: { deviceId: string; hostname: string; status: 'online' | 'offline' }) => {
      if (data.status === 'offline') {
        notify('error', 'Device Offline', `Device "${data.hostname || data.deviceId}" has gone offline.`, { category: 'device', duration: 12000 });
      } else {
        notify('success', 'Device Online', `Device "${data.hostname || data.deviceId}" is back online.`, { category: 'device' });
      }
    });

    // Call failure alerts
    const unsubCall = on('alert:call', (data: { type: 'failure' | 'spike'; carrier?: string; details?: string }) => {
      if (data.type === 'failure') {
        notify('warning', 'Call Failure Detected', `Calls failing on ${data.carrier || 'carrier'}. ${data.details || 'Check gateway status.'}`, { category: 'call', duration: 12000 });
      } else if (data.type === 'spike') {
        notify('warning', 'Call Volume Spike', `Unusual call volume detected on ${data.carrier || 'carrier'}. ${data.details || ''}`, { category: 'call' });
      }
    });

    // Registration spike alerts
    const unsubReg = on('alert:registration', (data: { type: 'spike' | 'drop'; count?: number; details?: string }) => {
      if (data.type === 'spike') {
        notify('info', 'Registration Spike', `${data.count || 'Multiple'} new SIP registrations detected. ${data.details || ''}`, { category: 'registration' });
      } else if (data.type === 'drop') {
        notify('warning', 'Registration Drop', `SIP registrations dropped. ${data.details || 'Possible network issue.'}`, { category: 'registration', duration: 12000 });
      }
    });

    // Generic system alerts
    const unsubSystem = on('alert:system', (data: { type: NotificationType; title: string; message: string }) => {
      notify(data.type, data.title, data.message, { category: 'system' });
    });

    // Connection lost/recovered
    const unsubLost = on('connection:lost', () => {
      notify('warning', 'Connection Lost', 'Real-time updates disconnected. Attempting to reconnect...', { category: 'system', duration: 0 }); // persistent
    });

    const unsubConnected = on('connected', () => {
      // Only show 'restored' notification on reconnect, not initial connect
      if (hasConnectedOnceRef.current) {
        notify('success', 'Connected', 'Real-time updates restored.', { category: 'system' });
      }
      hasConnectedOnceRef.current = true;
    });

    return () => {
      unsubDevice();
      unsubCall();
      unsubReg();
      unsubSystem();
      unsubLost();
      unsubConnected();
    };
  }, [on, notify]);

  // Show connection status notification when WebSocket state changes
  useEffect(() => {
    if (isConnected) {
      // Dismiss any persistent "Connection Lost" notifications
      setNotifications(prev => prev.filter(n => !(n.category === 'system' && n.title === 'Connection Lost')));
    }
  }, [isConnected]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const value: NotificationContextType = {
    notifications,
    unreadCount,
    notify,
    dismiss,
    markAllRead,
    clearAll,
    panelOpen,
    togglePanel,
    closePanel,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const c = useContext(NotificationContext);
  if (!c) throw new Error('useNotifications must be used within NotificationProvider');
  return c;
}
