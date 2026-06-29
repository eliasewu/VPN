import { useState, useEffect } from 'react';
import {
  Clock, Wifi, WifiOff, Search, Plus, Edit2, Trash2, X, Save,
  Phone, Globe, Shield, Activity, Server
} from 'lucide-react';

interface SipTrunk {
  id: string;
  name: string;
  carrier: string;
  server: string;
  port: number;
  username: string;
  password: string;
  transport: 'UDP' | 'TCP' | 'TLS';
  codecs: string[];
  context: string;
  status: 'active' | 'inactive' | 'testing';
  registered: boolean;
  nat: boolean;
  qualify: boolean;
  todayMinutes: number;
  todayCalls: number;
  totalMinutes: number;
  totalCalls: number;
  lastRegistered: string;
}

const MOCK_TRUNKS: SipTrunk[] = [
  {
    id: 't1', name: 'BD IPTSP Main', carrier: 'BD Telecom', server: '180.210.187.253', port: 5080,
    username: '09648472999', password: '••••••••', transport: 'UDP',
    codecs: ['ulaw', 'alaw', 'g729', 'gsm'], context: 'iptsp-inbound',
    status: 'active', registered: true, nat: true, qualify: true,
    todayMinutes: 185, todayCalls: 48, totalMinutes: 12500, totalCalls: 4500,
    lastRegistered: '2026-06-24 10:22:15'
  },
  {
    id: 't2', name: 'India SIP Trunk', carrier: 'India Telecom', server: '103.21.58.1', port: 5060,
    username: '+914223532220', password: '••••••••', transport: 'UDP',
    codecs: ['g729', 'ulaw', 'alaw'], context: 'india-outbound',
    status: 'active', registered: true, nat: false, qualify: true,
    todayMinutes: 120, todayCalls: 35, totalMinutes: 3200, totalCalls: 890,
    lastRegistered: '2026-06-24 10:20:30'
  },
  {
    id: 't3', name: 'USA Premium Trunk', carrier: 'Global VoIP', server: '198.51.100.10', port: 5060,
    username: 'usa_trunk_001', password: '••••••••', transport: 'TCP',
    codecs: ['ulaw', 'alaw', 'g729', 'opus'], context: 'usa-outbound',
    status: 'inactive', registered: false, nat: true, qualify: false,
    todayMinutes: 0, todayCalls: 0, totalMinutes: 8900, totalCalls: 2100,
    lastRegistered: '2026-06-23 18:45:00'
  },
  {
    id: 't4', name: 'Singapore Backup', carrier: 'SG Connect', server: '51.79.173.22', port: 5060,
    username: 'sg_backup_001', password: '••••••••', transport: 'TLS',
    codecs: ['ulaw', 'alaw'], context: 'sg-outbound',
    status: 'active', registered: true, nat: true, qualify: true,
    todayMinutes: 42, todayCalls: 12, totalMinutes: 5600, totalCalls: 1400,
    lastRegistered: '2026-06-24 10:18:05'
  },
];

const CODEC_OPTIONS = ['ulaw', 'alaw', 'g729', 'gsm', 'opus', 'g723'];

export default function ClientSipTrunk() {
  const [serverTime, setServerTime] = useState('');
  const [trunks, setTrunks] = useState<SipTrunk[]>(MOCK_TRUNKS);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editTrunk, setEditTrunk] = useState<SipTrunk | null>(null);
  const perPage = 10;

  const [form, setForm] = useState({
    name: '', carrier: '', server: '', port: 5060, username: '', password: '',
    transport: 'UDP' as 'UDP' | 'TCP' | 'TLS', codecs: ['ulaw', 'alaw'] as string[],
    context: 'iptsp-inbound', nat: true, qualify: true
  });

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const filtered = trunks.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase()) || t.carrier.toLowerCase().includes(search.toLowerCase()) || t.server.includes(search) || t.username.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || (filter === 'active' && t.status === 'active') || (filter === 'inactive' && t.status !== 'active');
    return matchesSearch && matchesFilter;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const activeCount = trunks.filter(t => t.status === 'active' && t.registered).length;
  const totalMinutes = trunks.reduce((s, t) => s + t.todayMinutes, 0);
  const totalCalls = trunks.reduce((s, t) => s + t.todayCalls, 0);

  const openAdd = () => {
    setEditTrunk(null);
    setForm({ name: '', carrier: '', server: '', port: 5060, username: '', password: '', transport: 'UDP', codecs: ['ulaw', 'alaw'], context: 'iptsp-inbound', nat: true, qualify: true });
    setShowModal(true);
  };

  const openEdit = (t: SipTrunk) => {
    setEditTrunk(t);
    setForm({ name: t.name, carrier: t.carrier, server: t.server, port: t.port, username: t.username, password: '', transport: t.transport, codecs: [...t.codecs], context: t.context, nat: t.nat, qualify: t.qualify });
    setShowModal(true);
  };

  const saveTrunk = () => {
    if (!form.name.trim() || !form.server.trim() || !form.username.trim()) return;
    if (editTrunk) {
      setTrunks(prev => prev.map(t => t.id === editTrunk.id ? {
        ...t, name: form.name, carrier: form.carrier, server: form.server, port: form.port,
        username: form.username, transport: form.transport, codecs: form.codecs, context: form.context,
        nat: form.nat, qualify: form.qualify
      } : t));
    } else {
      setTrunks(prev => [...prev, {
        id: `t${Date.now()}`, name: form.name, carrier: form.carrier, server: form.server,
        port: form.port, username: form.username, password: '••••••••', transport: form.transport,
        codecs: form.codecs, context: form.context, status: 'active' as const, registered: false,
        nat: form.nat, qualify: form.qualify, todayMinutes: 0, todayCalls: 0,
        totalMinutes: 0, totalCalls: 0, lastRegistered: 'Never'
      }]);
    }
    setShowModal(false);
  };

  const deleteTrunk = (id: string) => setTrunks(prev => prev.filter(t => t.id !== id));

  const toggleCodec = (codec: string) => {
    setForm(prev => ({
      ...prev,
      codecs: prev.codecs.includes(codec) ? prev.codecs.filter(c => c !== codec) : [...prev.codecs, codec]
    }));
  };

  const statusBadge = (status: string, registered: boolean) => {
    if (status === 'active' && registered) return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 border border-emerald-500/20 text-emerald-300"><Wifi className="w-3 h-3" /> Registered</span>;
    if (status === 'active' && !registered) return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 border border-amber-500/20 text-amber-300">Registering</span>;
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-500/10 border border-slate-500/20 text-slate-400"><WifiOff className="w-3 h-3" /> Inactive</span>;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">SIP Trunk / IPTSP Registration</h1>
          <p className="text-slate-400 mt-1">Manage SIP trunk connections to carriers and IPTSP providers</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Active Trunks', value: activeCount, color: 'text-emerald-400', icon: <Server className="w-4 h-4" /> },
          { label: "Today's Minutes", value: totalMinutes.toLocaleString(), color: 'text-cyan-400', icon: <Activity className="w-4 h-4" /> },
          { label: "Today's Calls", value: totalCalls, color: 'text-violet-400', icon: <Phone className="w-4 h-4" /> },
          { label: 'Total Trunks', value: trunks.length, color: 'text-white', icon: <Globe className="w-4 h-4" /> },
        ].map(s => (
          <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2"><div className={s.color}>{s.icon}</div><p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p></div>
            <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" placeholder="Search trunks..."
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:border-cyan-500/50 transition-all" />
        </div>
        <div className="flex items-center gap-1 bg-white/5 border border-white/5 rounded-xl p-1">
          {(['all', 'active', 'inactive'] as const).map(f => (
            <button key={f} onClick={() => { setFilter(f); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${filter === f ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <button onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
          <Plus className="w-4 h-4" /> Add Trunk
        </button>
      </div>

      {/* Table */}
      <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Trunk Name</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Carrier</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Server</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Port</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Username</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Transport</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Today</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-500">No SIP trunks found</td></tr>
              ) : paged.map(t => (
                <tr key={t.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-slate-500" />
                      <span className="text-white text-xs font-medium">{t.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300 text-xs">{t.carrier}</td>
                  <td className="px-4 py-3 text-white font-mono text-xs">{t.server}</td>
                  <td className="px-4 py-3 text-slate-300 font-mono text-xs">{t.port}</td>
                  <td className="px-4 py-3 text-white font-mono text-xs">{t.username}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${t.transport === 'TLS' ? 'bg-emerald-500/10 text-emerald-300' : t.transport === 'TCP' ? 'bg-cyan-500/10 text-cyan-300' : 'bg-slate-500/10 text-slate-400'}`}>{t.transport}</span>
                  </td>
                  <td className="px-4 py-3">{statusBadge(t.status, t.registered)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="text-cyan-400">{t.todayCalls}</span>
                      <span className="text-slate-500">|</span>
                      <span className="text-slate-400">{t.todayMinutes}m</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => deleteTrunk(t.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-white/5">
          <p className="text-xs text-slate-500">Showing {Math.min((page - 1) * perPage + 1, filtered.length)} to {Math.min(page * perPage, filtered.length)} of {filtered.length} entries</p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Previous</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)} className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${p === page ? 'bg-cyan-600 text-white' : 'bg-white/5 text-slate-400 hover:text-white'}`}>{p}</button>
            ))}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Next</button>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editTrunk ? 'Edit SIP Trunk' : 'Add SIP Trunk'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Trunk Name</label>
                  <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. BD IPTSP Main"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Carrier</label>
                  <input type="text" value={form.carrier} onChange={e => setForm({ ...form, carrier: e.target.value })} placeholder="e.g. BD Telecom"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">SIP Server</label>
                  <input type="text" value={form.server} onChange={e => setForm({ ...form, server: e.target.value })} placeholder="e.g. 180.210.187.253"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Port</label>
                  <input type="number" value={form.port} onChange={e => setForm({ ...form, port: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Username</label>
                  <input type="text" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} placeholder="SIP auth username"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
                  <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={editTrunk ? 'Leave blank to keep' : ''}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Transport</label>
                  <div className="flex items-center gap-1">
                    {(['UDP', 'TCP', 'TLS'] as const).map(t => (
                      <button key={t} onClick={() => setForm({ ...form, transport: t })}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-mono border transition-all ${form.transport === t ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-300' : 'bg-white/5 border-white/10 text-slate-500'}`}>{t}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Context</label>
                  <input type="text" value={form.context} onChange={e => setForm({ ...form, context: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Codecs</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CODEC_OPTIONS.map(codec => (
                    <button key={codec} onClick={() => toggleCodec(codec)}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono border transition-all ${form.codecs.includes(codec) ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-300' : 'bg-white/5 border-white/10 text-slate-500'}`}>{codec}</button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.nat} onChange={e => setForm({ ...form, nat: e.target.checked })} className="w-4 h-4 rounded bg-white/5 border-white/20 text-cyan-500 focus:ring-cyan-500/20" />
                  <span className="text-xs text-slate-300">NAT</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.qualify} onChange={e => setForm({ ...form, qualify: e.target.checked })} className="w-4 h-4 rounded bg-white/5 border-white/20 text-cyan-500 focus:ring-cyan-500/20" />
                  <span className="text-xs text-slate-300">Qualify</span>
                </label>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveTrunk} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Save className="w-4 h-4" /> {editTrunk ? 'Update' : 'Save Trunk'}
              </button>
              <button onClick={() => setShowModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
