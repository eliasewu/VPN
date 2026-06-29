import { useState, useEffect } from 'react';
import {
  Clock, Search, Plus, Edit2, Trash2, X, Save, Server, Wifi, WifiOff
} from 'lucide-react';

interface Registrar {
  id: string;
  name: string;
  pattern: string;
  host: string;
  port: number;
  transport: 'UDP' | 'TCP' | 'TLS';
  status: 'active' | 'inactive' | 'testing';
  activeRegistrations: number;
  maxRegistrations: number;
  lastPing: string;
}

const MOCK_REGISTRARS: Registrar[] = [
  { id: 'reg1', name: 'BD Primary Registrar', pattern: '880*', host: '180.210.187.253', port: 5060, transport: 'UDP', status: 'active', activeRegistrations: 48, maxRegistrations: 100, lastPing: '2s ago' },
  { id: 'reg2', name: 'India Registrar', pattern: '91*', host: '103.21.58.1', port: 5060, transport: 'UDP', status: 'active', activeRegistrations: 35, maxRegistrations: 100, lastPing: '5s ago' },
  { id: 'reg3', name: 'USA Registrar', pattern: '1*', host: '198.51.100.10', port: 5060, transport: 'TCP', status: 'inactive', activeRegistrations: 0, maxRegistrations: 200, lastPing: '3h ago' },
  { id: 'reg4', name: 'SG Backup Registrar', pattern: '*', host: '51.79.173.22', port: 5060, transport: 'TLS', status: 'active', activeRegistrations: 12, maxRegistrations: 50, lastPing: '8s ago' },
];

export default function ClientRegistrar() {
  const [serverTime, setServerTime] = useState('');
  const [registrars, setRegistrars] = useState<Registrar[]>(MOCK_REGISTRARS);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editRegistrar, setEditRegistrar] = useState<Registrar | null>(null);
  const perPage = 10;

  const [form, setForm] = useState({
    name: '', pattern: '', host: '', port: 5060, transport: 'UDP' as 'UDP' | 'TCP' | 'TLS', maxRegistrations: 100
  });

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const filtered = registrars.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase()) || r.host.includes(search) || r.pattern.includes(search)
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const activeCount = registrars.filter(r => r.status === 'active').length;
  const totalReg = registrars.reduce((s, r) => s + r.activeRegistrations, 0);

  const openAdd = () => {
    setEditRegistrar(null);
    setForm({ name: '', pattern: '', host: '', port: 5060, transport: 'UDP', maxRegistrations: 100 });
    setShowModal(true);
  };

  const openEdit = (r: Registrar) => {
    setEditRegistrar(r);
    setForm({ name: r.name, pattern: r.pattern, host: r.host, port: r.port, transport: r.transport, maxRegistrations: r.maxRegistrations });
    setShowModal(true);
  };

  const saveRegistrar = () => {
    if (!form.name.trim() || !form.host.trim()) return;
    if (editRegistrar) {
      setRegistrars(prev => prev.map(r => r.id === editRegistrar.id ? { ...r, name: form.name, pattern: form.pattern, host: form.host, port: form.port, transport: form.transport, maxRegistrations: form.maxRegistrations } : r));
    } else {
      setRegistrars(prev => [...prev, {
        id: `reg${Date.now()}`, name: form.name, pattern: form.pattern, host: form.host,
        port: form.port, transport: form.transport, status: 'active' as const,
        activeRegistrations: 0, maxRegistrations: form.maxRegistrations, lastPing: 'Never'
      }]);
    }
    setShowModal(false);
  };

  const deleteRegistrar = (id: string) => setRegistrars(prev => prev.filter(r => r.id !== id));

  const statusBadge = (status: string) => {
    if (status === 'active') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 border border-emerald-500/20 text-emerald-300"><Wifi className="w-3 h-3" /> Active</span>;
    if (status === 'testing') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 border border-amber-500/20 text-amber-300">Testing</span>;
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-500/10 border border-slate-500/20 text-slate-400"><WifiOff className="w-3 h-3" /> Inactive</span>;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">SIP CS Registrar List</h1>
          <p className="text-slate-400 mt-1">Manage SIP registrar servers and registration patterns</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white/5 border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">Active Registrars</p>
          <p className="text-2xl font-bold font-mono text-emerald-400">{activeCount}</p>
        </div>
        <div className="bg-white/5 border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">Total Registrations</p>
          <p className="text-2xl font-bold font-mono text-cyan-400">{totalReg}</p>
        </div>
        <div className="bg-white/5 border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">Total Registrars</p>
          <p className="text-2xl font-bold font-mono text-white">{registrars.length}</p>
        </div>
      </div>

      {/* Search & Add */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" placeholder="Search registrars..."
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:border-cyan-500/50 transition-all" />
        </div>
        <button onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
          <Plus className="w-4 h-4" /> Add New
        </button>
      </div>

      {/* Table */}
      <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Name</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Pattern</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Host</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Port</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Transport</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Registrations</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Last Ping</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-500">No registrars found</td></tr>
              ) : paged.map(r => (
                <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Server className="w-3.5 h-3.5 text-slate-500" />
                      <span className="text-white text-xs font-medium">{r.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-violet-500/10 border border-violet-500/20 text-violet-300 rounded-md text-[11px] font-mono">{r.pattern}</span>
                  </td>
                  <td className="px-4 py-3 text-white font-mono text-xs">{r.host}</td>
                  <td className="px-4 py-3 text-slate-300 font-mono text-xs">{r.port}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${r.transport === 'TLS' ? 'bg-emerald-500/10 text-emerald-300' : r.transport === 'TCP' ? 'bg-cyan-500/10 text-cyan-300' : 'bg-slate-500/10 text-slate-400'}`}>{r.transport}</span>
                  </td>
                  <td className="px-4 py-3">{statusBadge(r.status)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${r.activeRegistrations / r.maxRegistrations > 0.8 ? 'bg-red-400' : 'bg-cyan-400'}`}
                          style={{ width: `${Math.min((r.activeRegistrations / r.maxRegistrations) * 100, 100)}%` }} />
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">{r.activeRegistrations}/{r.maxRegistrations}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{r.lastPing}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => deleteRegistrar(r.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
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
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Previous</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)}
                className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${p === page ? 'bg-cyan-600 text-white' : 'bg-white/5 text-slate-400 hover:text-white'}`}>{p}</button>
            ))}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Next</button>
            <button onClick={() => setPage(totalPages)} disabled={page === totalPages}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Last</button>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editRegistrar ? 'Edit Registrar' : 'Add New Registrar'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Name</label>
                <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. BD Primary Registrar"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Pattern</label>
                <input type="text" value={form.pattern} onChange={e => setForm({ ...form, pattern: e.target.value })} placeholder="e.g. 880* or *"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Host</label>
                  <input type="text" value={form.host} onChange={e => setForm({ ...form, host: e.target.value })} placeholder="e.g. 180.210.187.253"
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
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Transport</label>
                  <div className="flex items-center gap-1">
                    {(['UDP', 'TCP', 'TLS'] as const).map(t => (
                      <button key={t} onClick={() => setForm({ ...form, transport: t })}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-mono border transition-all ${form.transport === t ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-300' : 'bg-white/5 border-white/10 text-slate-500'}`}>{t}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Max Registrations</label>
                  <input type="number" value={form.maxRegistrations} onChange={e => setForm({ ...form, maxRegistrations: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveRegistrar} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Save className="w-4 h-4" /> {editRegistrar ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setShowModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
