import { useState, useEffect } from 'react';
import { Phone, Clock, RefreshCw, Search, PhoneOff } from 'lucide-react';

interface ActiveCall {
  id: string;
  carrierId: string;
  calledNumber: string;
  callerNumber: string;
  status: 'ringing' | 'answered' | 'on-hold' | 'terminated';
  duration: number;
  startTime: string;
  direction: 'inbound' | 'outbound';
}

const MOCK_CALLS: ActiveCall[] = [
  { id: 'c1', carrierId: 'BD-Primary', calledNumber: '+8801712345678', callerNumber: '+8801987654321', status: 'answered', duration: 245, startTime: new Date(Date.now() - 245000).toISOString(), direction: 'outbound' },
  { id: 'c2', carrierId: 'SG-Backup', calledNumber: '+6591234567', callerNumber: '+8801711111111', status: 'ringing', duration: 0, startTime: new Date().toISOString(), direction: 'outbound' },
  { id: 'c3', carrierId: 'BD-Primary', calledNumber: '+8801812345678', callerNumber: '+8801612345678', status: 'on-hold', duration: 89, startTime: new Date(Date.now() - 89000).toISOString(), direction: 'inbound' },
];

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const STATUS_STYLES: Record<string, string> = {
  ringing: 'bg-amber-500/10 text-amber-300 border border-amber-500/20',
  answered: 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20',
  'on-hold': 'bg-blue-500/10 text-blue-300 border border-blue-500/20',
  terminated: 'bg-slate-500/10 text-slate-400 border border-slate-500/20',
};

export default function ClientActiveCalls() {
  const [calls, setCalls] = useState<ActiveCall[]>(MOCK_CALLS);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [serverTime, setServerTime] = useState('');
  const perPage = 50;

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  // Simulate duration updates
  useEffect(() => {
    const iv = setInterval(() => {
      setCalls(prev => prev.map(c =>
        c.status === 'answered' || c.status === 'on-hold'
          ? { ...c, duration: c.duration + 1 }
          : c
      ));
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  const filtered = calls.filter(c =>
    c.carrierId.toLowerCase().includes(search.toLowerCase()) ||
    c.calledNumber.includes(search) ||
    c.callerNumber.includes(search) ||
    c.status.includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const hangup = (id: string) => {
    setCalls(prev => prev.map(c => c.id === id ? { ...c, status: 'terminated' as const } : c));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Active Calls</h1>
          <p className="text-slate-400 mt-1">Real-time call monitoring</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Active', value: calls.filter(c => c.status !== 'terminated').length, color: 'text-emerald-400' },
          { label: 'Ringing', value: calls.filter(c => c.status === 'ringing').length, color: 'text-amber-400' },
          { label: 'On Hold', value: calls.filter(c => c.status === 'on-hold').length, color: 'text-blue-400' },
          { label: 'Today\'s Calls', value: calls.length, color: 'text-cyan-400' },
        ].map(s => (
          <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
            <p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p>
            <p className={`text-2xl font-bold font-mono mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" placeholder="Search carrier, number, or status..."
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:border-cyan-500/50 transition-all" />
        </div>
        <button onClick={() => setCalls(calls.filter(c => c.status !== 'terminated'))}
          className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-slate-300 hover:bg-white/10 transition-all">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Active Call List */}
      <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/5">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Phone className="w-4 h-4 text-cyan-400" /> Active Call List
          </h3>
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10">
                <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Carrier ID</th>
                <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Called Number</th>
                <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Caller</th>
                <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Duration</th>
                <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Direction</th>
                <th className="px-4 py-3 text-right text-[11px] text-slate-400 uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <Phone className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-500">No active calls</p>
                    <p className="text-xs text-slate-600 mt-1">Calls will appear here in real-time</p>
                  </td>
                </tr>
              ) : paged.map(call => (
                <tr key={call.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-cyan-500/10 text-cyan-300 rounded-md text-[11px] font-medium border border-cyan-500/20">
                      {call.carrierId}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-white font-mono text-xs">{call.calledNumber}</td>
                  <td className="px-4 py-3 text-slate-300 font-mono text-xs">{call.callerNumber}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_STYLES[call.status]}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${call.status === 'ringing' ? 'bg-amber-400 animate-pulse' : call.status === 'answered' ? 'bg-emerald-400' : call.status === 'on-hold' ? 'bg-blue-400' : 'bg-slate-500'}`} />
                      {call.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-emerald-400 font-mono text-xs font-medium">{formatDuration(call.duration)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] ${call.direction === 'inbound' ? 'text-blue-400' : 'text-violet-400'}`}>
                      {call.direction === 'inbound' ? '← Inbound' : '→ Outbound'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {call.status !== 'terminated' && (
                      <button onClick={() => hangup(call.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-500/10 border border-red-500/20 rounded-lg text-[11px] text-red-400 hover:bg-red-500/20 transition-all">
                        <PhoneOff className="w-3 h-3" /> Hangup
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="sm:hidden p-4 space-y-3">
          {paged.length === 0 ? (
            <div className="text-center py-8">
              <Phone className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-sm text-slate-500">No active calls</p>
            </div>
          ) : paged.map(call => (
            <div key={call.id} className="bg-white/[0.03] border border-white/5 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 bg-cyan-500/10 text-cyan-300 rounded-md text-[10px] font-medium">{call.carrierId}</span>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_STYLES[call.status]}`}>
                  {call.status}
                </span>
              </div>
              <p className="text-sm text-white font-mono">{call.calledNumber}</p>
              <p className="text-[11px] text-slate-500">From: {call.callerNumber}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-400 font-mono">{formatDuration(call.duration)}</span>
                {call.status !== 'terminated' && (
                  <button onClick={() => hangup(call.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-500/10 border border-red-500/20 rounded-lg text-[11px] text-red-400">
                    <PhoneOff className="w-3 h-3" /> Hangup
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm">
        <p className="text-slate-500 text-xs">
          Showing {paged.length > 0 ? (page - 1) * perPage + 1 : 0} to {Math.min(page * perPage, filtered.length)} of {filtered.length} entries
        </p>
        <div className="flex items-center gap-2">
          <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-slate-400 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all">
            First
          </button>
          <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-slate-400 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all">
            Previous
          </button>
          <span className="px-3 py-1.5 text-xs text-white font-mono">Page {page} of {totalPages}</span>
          <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page >= totalPages}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-slate-400 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all">
            Next
          </button>
          <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page >= totalPages}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-slate-400 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all">
            Last
          </button>
        </div>
      </div>
    </div>
  );
}
