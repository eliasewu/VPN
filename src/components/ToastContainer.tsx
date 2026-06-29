import { useEffect, useRef, useState } from 'react';
import { X, CheckCircle, AlertTriangle, Info, AlertOctagon } from 'lucide-react';
import { AppNotification, useNotifications } from '../contexts/NotificationContext';

// ═══════════════════════════════════════════════════════════════
//  Toast Notification — Animated slide-in toast
// ═══════════════════════════════════════════════════════════════

const TYPE_CONFIG = {
  success: { icon: CheckCircle, bg: 'bg-emerald-500/10 border-emerald-500/30', text: 'text-emerald-300', ring: 'ring-emerald-500/20' },
  warning: { icon: AlertTriangle, bg: 'bg-amber-500/10 border-amber-500/30', text: 'text-amber-300', ring: 'ring-amber-500/20' },
  error:   { icon: AlertOctagon, bg: 'bg-red-500/10 border-red-500/30', text: 'text-red-300', ring: 'ring-red-500/20' },
  info:    { icon: Info, bg: 'bg-cyan-500/10 border-cyan-500/30', text: 'text-cyan-300', ring: 'ring-cyan-500/20' },
};

function Toast({ notification }: { notification: AppNotification }) {
  const { dismiss } = useNotifications();
  const [entering, setEntering] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(100);
  const dismissTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cfg = TYPE_CONFIG[notification.type];
  const Icon = cfg.icon;

  // Slide-in animation
  useEffect(() => {
    const t = setTimeout(() => setEntering(false), 50);
    return () => clearTimeout(t);
  }, []);

  // Progress bar animation
  useEffect(() => {
    const duration = notification.duration || 8000;
    if (duration <= 0) return; // persistent notification, no progress
    const startTime = Date.now();
    const iv = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(pct);
      if (pct <= 0) clearInterval(iv);
    }, 50);
    return () => clearInterval(iv);
  }, [notification.duration, notification.createdAt]);

  const handleDismiss = () => {
    setExiting(true);
    dismissTimerRef.current = setTimeout(() => dismiss(notification.id), 300);
  };

  // Cleanup dismiss timer on unmount
  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
  }, []);

  return (
    <div
      className={`
        group relative overflow-hidden rounded-xl border shadow-lg backdrop-blur-md
        ${cfg.bg}
        ${exiting ? 'translate-x-full opacity-0' : entering ? 'translate-x-full opacity-0' : 'translate-x-0 opacity-100'}
        transition-all duration-300 ease-out
        w-80 pointer-events-auto
      `}
      role="alert"
    >
      <div className="flex items-start gap-3 p-3.5">
        <div className={`mt-0.5 ${cfg.text}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold ${cfg.text}`}>{notification.title}</p>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed line-clamp-2">{notification.message}</p>
        </div>
        <button
          onClick={handleDismiss}
          className="p-1 rounded-lg hover:bg-white/10 text-slate-500 hover:text-white transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {/* Progress bar */}
      {notification.duration && notification.duration > 0 && (
        <div className="h-0.5 bg-white/5">
          <div
            className={`h-full ${cfg.text.replace('text', 'bg')} opacity-40`}
            style={{
              width: `${progress}%`,
              transition: 'width 50ms linear',
            }}
          />
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  Toast Container — Stacked toasts in bottom-right
// ═══════════════════════════════════════════════════════════════

export default function ToastContainer() {
  const { notifications } = useNotifications();
  // Show max 5 toasts at once, newest first
  const visibleToasts = notifications.slice(0, 5);

  if (visibleToasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col-reverse gap-2 pointer-events-none">
      {visibleToasts.map(n => (
        <Toast key={n.id} notification={n} />
      ))}
    </div>
  );
}
