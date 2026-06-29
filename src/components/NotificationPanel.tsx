import { useEffect, useRef } from 'react';
import { Bell, X, Check, Trash2, CheckCircle, AlertTriangle, Info, AlertOctagon, Wifi } from 'lucide-react';
import { AppNotification, useNotifications } from '../contexts/NotificationContext';

// ═══════════════════════════════════════════════════════════════
//  Notification Panel — Bell icon + dropdown list
// ═══════════════════════════════════════════════════════════════

const TYPE_ICON = {
  success: { icon: CheckCircle, color: 'text-emerald-400' },
  warning: { icon: AlertTriangle, color: 'text-amber-400' },
  error:   { icon: AlertOctagon, color: 'text-red-400' },
  info:    { icon: Info, color: 'text-cyan-400' },
};

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

function NotifItem({ n }: { n: AppNotification }) {
  const { dismiss } = useNotifications();
  const cfg = TYPE_ICON[n.type];
  const Icon = cfg.icon;

  return (
    <div className={`flex items-start gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors ${!n.read ? 'bg-white/[0.02]' : ''}`}>
      <div className={`mt-0.5 ${cfg.color}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-white truncate">{n.title}</p>
          {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />}
        </div>
        <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{n.message}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] text-slate-600">{timeAgo(n.createdAt)}</span>
          {n.category && (
            <span className="text-[10px] text-slate-600 px-1.5 py-0.5 bg-white/5 rounded-md">{n.category}</span>
          )}
        </div>
      </div>
      <button
        onClick={() => dismiss(n.id)}
        className="p-1 rounded hover:bg-white/10 text-slate-600 hover:text-white transition-colors shrink-0"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

export default function NotificationPanel() {
  const { panelOpen, closePanel, notifications, unreadCount, markAllRead, clearAll } = useNotifications();
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!panelOpen) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) closePanel();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [panelOpen, closePanel]);

  return (
    <div ref={panelRef} className="relative">
      {/* Content */}
      {panelOpen && (
        <div className="absolute right-0 top-full mt-2 w-96 max-h-[70vh] bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50 flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-white">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 bg-cyan-500/20 text-cyan-300 text-[10px] font-bold rounded-full">{unreadCount}</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors" title="Mark all read">
                  <Check className="w-3.5 h-3.5" />
                </button>
              )}
              {notifications.length > 0 && (
                <button onClick={clearAll} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-red-400 transition-colors" title="Clear all">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <Bell className="w-8 h-8 text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No notifications</p>
                <p className="text-xs text-slate-600 mt-1">Real-time alerts will appear here</p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {notifications.map(n => (
                  <NotifItem key={n.id} n={n} />
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-4 py-2.5 border-t border-white/5 flex items-center justify-between">
              <span className="text-[11px] text-slate-600">{notifications.length} notification{notifications.length !== 1 ? 's' : ''}</span>
              <div className="flex items-center gap-1.5">
                <Wifi className="w-3 h-3 text-slate-600" />
                <span className="text-[11px] text-slate-600">Live updates active</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
