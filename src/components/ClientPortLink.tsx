import { useState, useEffect } from 'react';
import {
  Clock, Link2, Plus, Trash2, Edit2, X, Save, RefreshCcw,
  CheckCircle, AlertTriangle, Lock, Unlock, ArrowRightLeft, WifiOff, Zap
} from 'lucide-react';
import { useWebSocket } from '../contexts/WebSocketContext';

// ═══════ Types ═══════

interface PortLink {
  id: string;
  name: string;
  localPort: number;
  remotePort: number;
  protocol: 'tcp' | 'udp' | 'both';
  remoteHost: string;
  status: 'active' | 'inactive' | 'error';
  createdAt: string;
  description: string;
  encrypted: boolean;
  bandwidth: { used: number; max: number };
}

// ═══════ Mock Data ═══════

const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? `http://127.0.0.1:${window.location.port === '5173' ? '3001' : window.location.port}`
  : `https://${window.location.hostname}:3001`;

const MOCK_PORT_LINKS: PortLink[] = [
  { id: 'p1', name: 'SIP Primary', localPort: 5060, remotePort: 5060, protocol: 'tcp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-01-15', description: 'Primary SIP signaling tunnel', encrypted: true, bandwidth: { used: 24, max: 100 } },
  { id: 'p2', name: 'RTP Media', localPort: 10000, remotePort: 10000, protocol: 'udp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-01-15', description: 'RTP media stream forwarding', encrypted: false, bandwidth: { used: 68, max: 200 } },
  { id: 'p3', name: 'BD IPTSP Signaling', localPort: 5080, remotePort: 5080, protocol: 'udp', remoteHost: '180.210.187.253', status: 'active', createdAt: '2025-03-10', description: 'Bangladesh IPTSP carrier signaling', encrypted: false, bandwidth: { used: 12, max: 50 } },
  { id: 'p4', name: 'Admin API', localPort: 3001, remotePort: 3001, protocol: 'tcp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-06-20', description: 'REST API management access', encrypted: true, bandwidth: { used: 3, max: 10 } },
  { id: 'p5', name: 'WebRTC STUN', localPort: 3478, remotePort: 3478, protocol: 'both', remoteHost: '103.21.244.10', status: 'active', createdAt: '2025-09-01', description: 'STUN/TURN server for WebRTC', encrypted: true, bandwidth: { used: 8, max: 30 } },
  { id: 'p6', name: 'Backup SIP', localPort: 5061, remotePort: 5061, protocol: 'tcp', remoteHost: '198.51.100.55', status: 'error', createdAt: '2025-09-01', description: 'Backup SIP signaling (USA)', encrypted: true, bandwidth: { used: 0, max: 100 } },
  { id: 'p7', name: 'Monitoring', localPort: 9090, remotePort: 9090, protocol: 'tcp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-11-05', description: 'Prometheus metrics endpoint', encrypted: false, bandwidth: { used: 1, max: 5 } },
  { id: 'p8', name: 'India Direct RTP', localPort: 10100, remotePort: 10100, protocol: 'udp', remoteHost: '45.77.180.10', status: 'inactive', createdAt: '2025-12-10', description: 'India direct media relay', encrypted: false, bandwidth: { used: 0, max: 75 } },
];

// ═══════ Component ═══════

export default function ClientPortLink() {
  const [serverTime, setServerTime] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown] = useState(30);
  const [links, setLinks] = useState<PortLink[]>(MOCK_PORT_LINKS);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive' | 'error'>('all');
  const [page, setPage] = useState(1);
  const perPage = 10;

  const [showModal, setShowModal] = useState(false);
  const [editLink, setEditLink] = useState<PortLink | null>(null);
  const [form, setForm] = useState<{ name: string; localPort: number; remotePort: number; protocol: 'tcp' | 'udp' | 'both'; remoteHost: string; description: string; encrypted: boolean }>({ name: '', localPort: 5060, remotePort: 5060, protocol: 'tcp', remoteHost: '', description: '', encrypted: false });

  // WebSocket for real-time updates
  const { isConnected, on } = useWebSocket();
  const [wsIndicator, setWsIndicator] = useState<'live' | 'polling' | 'offline'>('polling');

  // ═══════ Clock & Auto-refresh ═══════
  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  // WebSocket real-time subscriptions
  useEffect(() => {
    if (isConnected) setWsIndicator('live');
    else setWsIndicator('polling');

    const unsubLost = on('connection:lost', () => setWsIndicator('polling'));
    const unsub = on('portlinks:update', (data: { portLinks: any[] }) => {
      if (data.portLinks) {
        setLinks(prev => prev.map(l => {
          const ws = data.portLinks.find((w: any) => w.id === l.id);
          return ws ? { ...l, ...ws } : l;
        }));
        setWsIndicator('live');
      }
    });
    return () => { unsubLost(); unsub(); };
  }, [isConnected, on]);

  // ── Fetch port links from API (fallback to mock fluctuation) ──
  const fetchLinks = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/port-links`);
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setLinks(data.portLinks);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
      setLinks(prev => prev.map(l => {
        if (l.status === 'error') return l;
        const delta = Math.floor((Math.random() - 0.5) * 4);
        return { ...l, bandwidth: { ...l.bandwidth, used: Math.max(0, Math.min(l.bandwidth.max, l.bandwidth.used + delta)) } };
      }));
    }
    setCountdown(30);
  };

  // ── Initial load + auto-refresh ──
  useEffect(() => { fetchLinks(); }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchLinks, 30000);
    const countdownIv = setInterval(() => setCountdown(c => Math.max(0, c - 1)), 1000);
    return () => { clearInterval(interval); clearInterval(countdownIv); };
  }, [autoRefresh]);

  // ═══════ Derived Data ═══════
  const activeLinks = links.filter(l => l.status === 'active').length;
  const totalBandwidth = links.reduce((s, l) => s + l.bandwidth.used, 0);
  const maxBandwidth = links.reduce((s, l) => s + l.bandwidth.max, 0);
  const encryptedLinks = links.filter(l => l.encrypted).length;

  const filteredLinks = links.filter(l => {
    const matchSearch = !search || l.name.toLowerCase().includes(search.toLowerCase()) || l.remoteHost.includes(search) || l.description.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'all' || l.status === filter;
    return matchSearch && matchFilter;
  });
  const totalPages = Math.max(1, Math.ceil(filteredLinks.length / perPage));
  const pagedLinks = filteredLinks.slice((page - 1) * perPage, page * perPage);

  // ═══════ Actions ═══════
  const openAdd = () => { setEditLink(null); setForm({ name: '', localPort: 5060, remotePort: 5060, protocol: 'tcp' as 'tcp' | 'udp' | 'both', remoteHost: '', description: '', encrypted: false }); setShowModal(true); };
  const openEdit = (l: PortLink) => { setEditLink(l); setForm({ name: l.name, localPort: l.localPort, remotePort: l.remotePort, protocol: l.protocol, remoteHost: l.remoteHost, description: l.description, encrypted: l.encrypted }); setShowModal(true); };
  const save = () => {
    if (!form.name.trim() || !form.remoteHost.trim()) return;
    const now = new Date().toISOString().split('T')[0];
    if (editLink) {
      setLinks(prev => prev.map(l => l.id === editLink.id ? { ...l, name: form.name, localPort: form.localPort, remotePort: form.remotePort, protocol: form.protocol, remoteHost: form.remoteHost, description: form.description, encrypted: form.encrypted } : l));
    } else {
      setLinks(prev => [...prev, { id: `p${Date.now()}`, ...form, status: 'active' as const, createdAt: now, bandwidth: { used: 0, max: 50 } }]);
    }
    setShowModal(false);
  };
  const deleteLink = (id: string) => setLinks(prev => prev.filter(l => l.id !== id));
  const toggleStatus = (id: string) => setLinks(prev => prev.map(l => l.id === id ? { ...l, status: l.status === 'active' ? 'inactive' : 'active' } : l));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Permanent Port Links</h1>
          <p className="text-slate-400 mt-1">Manage permanent port forwarding and tunnel configurations</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl">
            {wsIndicator === 'live' ? (
              <><Zap className="w-3 h-3 text-emerald-400 animate-pulse" /><span className="text-[11px] text-emerald-400">Live</span></>
            ) : (
              <><div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
              <span className="text-[11px] text-slate-400">Auto-refresh {autoRefresh ? `in ${countdown}s` : 'off'}</span></>
            )}
            <button onClick={() => setAutoRefresh(!autoRefresh)} className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${autoRefresh ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/5 text-slate-500 hover:text-white'}`}>
              {autoRefresh ? 'ON' : 'OFF'}
            </button>
            <button onClick={fetchLinks} className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors" title="Refresh now">
              <RefreshCcw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span className="text-xs text-slate-300 font-mono">{serverTime}</span>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Active Links', value: `${activeLinks}/${links.length}`, color: 'text-cyan-400', icon: <Link2 className="w-4 h-4" /> },
          { label: 'Bandwidth', value: `${totalBandwidth}/${maxBandwidth} Mbps`, color: 'text-violet-400', icon: <ArrowRightLeft className="w-4 h-4" /> },
          { label: 'Encrypted', value: `${encryptedLinks}`, color: 'text-emerald-400', icon: <Lock className="w-4 h-4" /> },
          { label: 'Error Links', value: `${links.filter(l => l.status === 'error').length}`, color: links.some(l => l.status === 'error') ? 'text-red-400' : 'text-emerald-400', icon: <AlertTriangle className="w-4 h-4" /> },
        ].map(s => (
          <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2"><div className={s.color}>{s.icon}</div><p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p></div>
            <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* API Offline Banner */}
      {apiOnline === false && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-amber-300 font-medium">API offline — using cached data</p>
            <p className="text-[11px] text-amber-400/60">Backend unreachable. Showing simulated metrics until connection is restored.</p>
          </div>
          <button onClick={fetchLinks} className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-medium rounded-lg transition-colors">
            Retry
          </button>
        </div>
      )}

      {/* Search, Filter & Add */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['all', 'active', 'inactive', 'error'] as const).map(f => (
            <button key={f} onClick={() => { setFilter(f); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-white/5 text-slate-400 hover:text-white border border-transparent'
              }`}>
              {f.charAt(0).toUpperCase() + f.slice(1)} ({f === 'all' ? links.length : links.filter(l => l.status === f).length})
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name, host, description..."
            className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 w-64 transition-all" />
          <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
            <Plus className="w-4 h-4" /> Add New
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Name</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Local Port</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Remote Port</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Remote Host</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Protocol</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Bandwidth</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {pagedLinks.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">No data available in table</td></tr>
              ) : pagedLinks.map(l => (
                <tr key={l.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {l.encrypted ? <Lock className="w-3 h-3 text-emerald-400" /> : <Unlock className="w-3 h-3 text-slate-600" />}
                      <div>
                        <span className="text-white text-xs font-medium">{l.name}</span>
                        <p className="text-[10px] text-slate-500">{l.description}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 rounded-md text-[11px] font-mono">{l.localPort}</span></td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 bg-violet-500/10 border border-violet-500/20 text-violet-300 rounded-md text-[11px] font-mono">{l.remotePort}</span></td>
                  <td className="px-4 py-3 text-slate-300 font-mono text-xs">{l.remoteHost}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${l.protocol === 'tcp' ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300' : l.protocol === 'udp' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-violet-500/10 border-violet-500/20 text-violet-300'}`}>
                      {l.protocol.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                      l.status === 'active' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : l.status === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-300' : 'bg-slate-500/10 border-slate-500/20 text-slate-400'
                    }`}>
                      {l.status === 'active' ? <CheckCircle className="w-3 h-3" /> : l.status === 'error' ? <AlertTriangle className="w-3 h-3" /> : null}
                      {l.status.charAt(0).toUpperCase() + l.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${l.bandwidth.used / l.bandwidth.max > 0.8 ? 'bg-red-400' : l.bandwidth.used / l.bandwidth.max > 0.5 ? 'bg-amber-400' : 'bg-cyan-400'}`} style={{ width: `${(l.bandwidth.used / l.bandwidth.max) * 100}%` }} />
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">{l.bandwidth.used}/{l.bandwidth.max}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => toggleStatus(l.id)} className={`p-1.5 rounded-lg transition-colors ${l.status === 'active' ? 'hover:bg-amber-500/10 text-slate-400 hover:text-amber-400' : 'hover:bg-emerald-500/10 text-slate-400 hover:text-emerald-400'}`} title={l.status === 'active' ? 'Deactivate' : 'Activate'}>
                        {l.status === 'active' ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={() => openEdit(l)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => deleteLink(l.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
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
            Showing {Math.min((page - 1) * perPage + 1, filteredLinks.length)} to {Math.min(page * perPage, filteredLinks.length)} of {filteredLinks.length} entries
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(1)} disabled={page === 1} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">First</button>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Previous</button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const start = Math.max(1, Math.min(page - 2, totalPages - 4));
              const pg = start + i;
              if (pg > totalPages) return null;
              return (
                <button key={pg} onClick={() => setPage(pg)}
                  className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${page === pg ? 'bg-cyan-600 text-white' : 'bg-white/5 text-slate-400 hover:text-white'}`}>
                  {pg}
                </button>
              );
            })}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Next</button>
            <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Last</button>
          </div>
        </div>
      </div>

      {/* ═══════ Add/Edit Modal ═══════ */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editLink ? 'Edit Port Link' : 'Add Port Link'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Name</label>
                <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. SIP Primary"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Description</label>
                <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Brief description"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Local Port</label>
                  <input type="number" value={form.localPort} onChange={e => setForm({ ...form, localPort: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Remote Port</label>
                  <input type="number" value={form.remotePort} onChange={e => setForm({ ...form, remotePort: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Remote Host</label>
                <input type="text" value={form.remoteHost} onChange={e => setForm({ ...form, remoteHost: e.target.value })} placeholder="e.g. 51.161.45.126"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Protocol</label>
                  <select value={form.protocol} onChange={e => setForm({ ...form, protocol: e.target.value as 'tcp' | 'udp' | 'both' })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all">
                    <option value="tcp" className="bg-slate-900">TCP</option>
                    <option value="udp" className="bg-slate-900">UDP</option>
                    <option value="both" className="bg-slate-900">Both</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <div className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 w-full">
                    <span className="text-sm text-white">Encrypted</span>
                    <button onClick={() => setForm({ ...form, encrypted: !form.encrypted })}
                      className={`w-10 h-5 rounded-full flex items-center transition-colors ${form.encrypted ? 'bg-cyan-600 justify-end' : 'bg-white/10 justify-start'}`}>
                      <div className="w-4 h-4 rounded-full bg-white mx-0.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={save} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Save className="w-4 h-4" /> {editLink ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setShowModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
