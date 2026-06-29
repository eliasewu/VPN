import { useWebSocket } from '../contexts/WebSocketContext';
import { WifiOff, Loader } from 'lucide-react';

// ═══════════════════════════════════════════════════════════════
//  Connection Status — Sidebar WebSocket health indicator
// ═══════════════════════════════════════════════════════════════

export default function ConnectionStatus() {
  const { status, reconnectCount } = useWebSocket();

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/5">
      {status === 'connected' ? (
        <>
          <div className="relative">
            <div className="w-2 h-2 rounded-full bg-emerald-400" />
            <div className="absolute inset-0 w-2 h-2 rounded-full bg-emerald-400 animate-ping opacity-50" />
          </div>
          <span className="text-[11px] text-emerald-400 font-medium">Real-time connected</span>
        </>
      ) : status === 'connecting' ? (
        <>
          <Loader className="w-3 h-3 text-amber-400 animate-spin" />
          <span className="text-[11px] text-amber-400 font-medium">Connecting…</span>
        </>
      ) : status === 'error' ? (
        <>
          <WifiOff className="w-3 h-3 text-red-400" />
          <span className="text-[11px] text-red-400 font-medium">Connection error</span>
          {reconnectCount > 0 && (
            <span className="text-[10px] text-slate-500">retry {reconnectCount}</span>
          )}
        </>
      ) : (
        <>
          <WifiOff className="w-3 h-3 text-slate-500" />
          <span className="text-[11px] text-slate-500 font-medium">Disconnected</span>
          {reconnectCount > 0 && (
            <span className="text-[10px] text-slate-600">retry {reconnectCount}</span>
          )}
        </>
      )}
    </div>
  );
}
