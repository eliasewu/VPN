import { useState, useEffect } from 'react';
import {
  Clock, Search, RefreshCcw, Trash2, Edit2, Phone, Globe
} from 'lucide-react';

interface SipRegistration {
  id: string;
  extension: string;
  username: string;
  callerID: string;
  host: string;
  port: number;
  transport: 'UDP' | 'TCP' | 'TLS';
  userAgent: string;
  expiry: number;
  registered: boolean;
  registeredAt: string;
  lastPing: string;
}

const MOCK_REGISTRATIONS: SipRegistration[] = [
  { id: 's1', extension: '1001', username: 'admin1001', callerID: '"Admin" <1001>', host: '192.168.1.100', port: 5060, transport: 'UDP', userAgent: 'Grandstream GXP2170', expiry: 3600, registered: true, registeredAt: '2026-06-24 10:15:23', lastPing: '2s ago' },
  { id: 's2', extension: '1002', username: 'trunk1002', callerID: '"Trunk" <1002>', host: '10.0.0.50', port: 5060, transport: 'TCP', userAgent: 'Yealink T54W', expiry: 120, registered: true, registeredAt: '2026-06-24 10:20:45', lastPing: '5s ago' },
  { id: 's3', extension: '1003', username: 'test1003', callerID: '"Test" <1003>', host: '172.16.0.25', port: 5061, transport: 'TLS', userAgent: 'Ozia Phone v3.2', expiry: 3600, registered: false, registeredAt: '2026-06-23 18:30:12', lastPing: '3h ago' },
  { id: 's4', extension: '2001', username: 'softphone2001', callerID: '"Soft" <2001>', host: '192.168.5.200', port: 4060, transport: 'UDP', userAgent: 'Ozia Phone v3.2', expiry: 300, registered: true, registeredAt: '2026-06-24 10:22:10', lastPing: '1s ago' },
  { id: 's5', extension: '3001', username: 'gateway3001', callerID: '"Gateway" <3001>', host: '10.10.10.1', port: 5060, transport: 'UDP', userAgent: 'Ozia Gateway v2.1', expiry: 60, registered: true, registeredAt: '2026-06-24 09:45:00', lastPing: '10s ago' },
];

export default function ClientSipRegistration() {
  const [serverTime, setServerTime] = useState('');
  const [registrations, setRegistrations] = useState<SipRegistration[]>(MOCK_REGISTRATIONS);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'registered' | 'unregistered'>('all');
  const [page, setPage] = useState(1);
  const perPage = 10;

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const filtered = registrations.filter(r => {
    const matchesSearch = r.extension.includes(search) || r.username.toLowerCase().includes(search.toLowerCase()) || r.host.includes(search) || r.userAgent.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || (filter === 'registered' && r.registered) || (filter === 'unregistered' && !r.registered);
    return matchesSearch && matchesFilter;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const registeredCount = registrations.filter(r => r.registered).length;
  const unregisteredCount = registrations.filter(r => !r.registered).length;

  const deleteRegistration = (id: string) => setRegistrations(prev => prev.filter(r => r.id !== id));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">SIP Registration</h1>
          <p className="text-slate-400 mt-1">Active SIP endpoint registrations and status</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Registrations', value: registrations.length, color: 'text-white' },
          { label: 'Registered', value: registeredCount, color: 'text-emerald-400' },
          { label: 'Unregistered', value: unregisteredCount, color: unregisteredCount > 0 ? 'text-amber-400' : 'text-slate-500' },
        ].map(s => (
          <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
            <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">{s.label}</p>
            <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" placeholder="Search by extension, username, IP..."
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:border-cyan-500/50 transition-all" />
        </div>
        <div className="flex items-center gap-1 bg-white/5 border border-white/5 rounded-xl p-1">
          {(['all', 'registered', 'unregistered'] as const).map(f => (
            <button key={f} onClick={() => { setFilter(f); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <button onClick={() => setRegistrations(MOCK_REGISTRATIONS)}
          className="p-2.5 bg-white/5 border border-white/5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-all" title="Refresh">
          <RefreshCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Table */}
      <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Extension</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Username</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Caller ID</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Host</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Transport</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">User Agent</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Expiry</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Last Ping</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-500">No registrations found</td></tr>
              ) : paged.map(r => (
                <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      <span className="text-white font-mono text-xs font-medium">{r.extension}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-white font-mono text-xs">{r.username}</td>
                  <td className="px-4 py-3 text-slate-300 text-xs">{r.callerID}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Globe className="w-3 h-3 text-slate-500" />
                      <span className="text-white font-mono text-xs">{r.host}:{r.port}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${
                      r.transport === 'TLS' ? 'bg-emerald-500/10 text-emerald-300' :
                      r.transport === 'TCP' ? 'bg-cyan-500/10 text-cyan-300' :
                      'bg-slate-500/10 text-slate-400'
                    }`}>{r.transport}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs max-w-[140px] truncate" title={r.userAgent}>{r.userAgent}</td>
                  <td className="px-4 py-3 text-white font-mono text-xs">{r.expiry}s</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${r.registered ? 'bg-emerald-400' : 'bg-red-400'}`} />
                      <span className={`text-[11px] font-medium ${r.registered ? 'text-emerald-400' : 'text-red-400'}`}>
                        {r.registered ? 'Registered' : 'Unregistered'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{r.lastPing}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => deleteRegistration(r.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-white/5">
          <p className="text-xs text-slate-500">
            Showing {Math.min((page - 1) * perPage + 1, filtered.length)} to {Math.min(page * perPage, filtered.length)} of {filtered.length} entries
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(1)} disabled={page === 1}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">First</button>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Previous</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)}
                className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                  p === page ? 'bg-cyan-600 text-white' : 'bg-white/5 text-slate-400 hover:text-white'
                }`}>{p}</button>
            ))}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Next</button>
            <button onClick={() => setPage(totalPages)} disabled={page === totalPages}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Last</button>
          </div>
        </div>
      </div>
    </div>
  );
}
