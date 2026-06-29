import { useState, useEffect } from 'react';
import {
  Clock, Search, Plus, Edit2, Trash2, X, Save, Phone, ArrowRight,
  Hash, Mic, Radio, VoicemailIcon
} from 'lucide-react';

interface DialPlanRule {
  id: string;
  name: string;
  pattern: string;
  context: string;
  destination: string;
  destinationType: 'extension' | 'carrier' | 'trunk' | 'voicemail' | 'conference';
  priority: number;
  enabled: boolean;
  stripDigits: number;
  prependDigits: string;
  callsToday: number;
}

const MOCK_RULES: DialPlanRule[] = [
  { id: 'dp1', name: 'Internal Extensions', pattern: '_XXXX', context: 'default', destination: 'Extension Range 1000-9999', destinationType: 'extension', priority: 1, enabled: true, stripDigits: 0, prependDigits: '', callsToday: 245 },
  { id: 'dp2', name: 'Bangladesh Mobile', pattern: '_8801[3-9]XXXXXXXX', context: 'iptsp-inbound', destination: 'BD IPTSP Main', destinationType: 'carrier', priority: 10, enabled: true, stripDigits: 0, prependDigits: '', callsToday: 185 },
  { id: 'dp3', name: 'India Mobile', pattern: '_91[6-9]XXXXXXXXX', context: 'india-outbound', destination: 'India SIP Trunk', destinationType: 'trunk', priority: 11, enabled: true, stripDigits: 0, prependDigits: '', callsToday: 120 },
  { id: 'dp4', name: 'USA Numbers', pattern: '_1NXXNXXXXXX', context: 'usa-outbound', destination: 'USA Premium Trunk', destinationType: 'trunk', priority: 12, enabled: true, stripDigits: 0, prependDigits: '', callsToday: 45 },
  { id: 'dp5', name: 'Voicemail Fallback', pattern: '_X.', context: 'default', destination: 'Voicemail Box', destinationType: 'voicemail', priority: 100, enabled: true, stripDigits: 0, prependDigits: '', callsToday: 12 },
  { id: 'dp6', name: 'Conference Room', pattern: '_900X', context: 'default', destination: 'Conference Bridge', destinationType: 'conference', priority: 5, enabled: true, stripDigits: 1, prependDigits: '', callsToday: 8 },
];

const DEST_TYPES = ['extension', 'carrier', 'trunk', 'voicemail', 'conference'] as const;

export default function ClientDialPlan() {
  const [serverTime, setServerTime] = useState('');
  const [rules, setRules] = useState<DialPlanRule[]>(MOCK_RULES);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editRule, setEditRule] = useState<DialPlanRule | null>(null);
  const perPage = 10;

  const [form, setForm] = useState({
    name: '', pattern: '', context: 'default', destination: '', destinationType: 'carrier' as DialPlanRule['destinationType'],
    priority: 10, stripDigits: 0, prependDigits: ''
  });

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const filtered = rules.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase()) || r.pattern.includes(search) || r.destination.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const enabledCount = rules.filter(r => r.enabled).length;
  const totalCalls = rules.reduce((s, r) => s + r.callsToday, 0);

  const openAdd = () => {
    setEditRule(null);
    setForm({ name: '', pattern: '', context: 'default', destination: '', destinationType: 'carrier', priority: 10, stripDigits: 0, prependDigits: '' });
    setShowModal(true);
  };

  const openEdit = (r: DialPlanRule) => {
    setEditRule(r);
    setForm({ name: r.name, pattern: r.pattern, context: r.context, destination: r.destination, destinationType: r.destinationType, priority: r.priority, stripDigits: r.stripDigits, prependDigits: r.prependDigits });
    setShowModal(true);
  };

  const saveRule = () => {
    if (!form.name.trim() || !form.pattern.trim()) return;
    if (editRule) {
      setRules(prev => prev.map(r => r.id === editRule.id ? { ...r, name: form.name, pattern: form.pattern, context: form.context, destination: form.destination, destinationType: form.destinationType, priority: form.priority, stripDigits: form.stripDigits, prependDigits: form.prependDigits } : r));
    } else {
      setRules(prev => [...prev, {
        id: `dp${Date.now()}`, name: form.name, pattern: form.pattern, context: form.context,
        destination: form.destination, destinationType: form.destinationType, priority: form.priority,
        enabled: true, stripDigits: form.stripDigits, prependDigits: form.prependDigits, callsToday: 0
      }]);
    }
    setShowModal(false);
  };

  const deleteRule = (id: string) => setRules(prev => prev.filter(r => r.id !== id));
  const toggleRule = (id: string) => setRules(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));

  const destTypeIcon = (type: string) => {
    switch (type) {
      case 'extension': return <Hash className="w-3.5 h-3.5" />;
      case 'carrier': return <Radio className="w-3.5 h-3.5" />;
      case 'trunk': return <Phone className="w-3.5 h-3.5" />;
      case 'voicemail': return <VoicemailIcon className="w-3.5 h-3.5" />;
      case 'conference': return <Mic className="w-3.5 h-3.5" />;
      default: return <ArrowRight className="w-3.5 h-3.5" />;
    }
  };

  const destTypeColor = (type: string) => {
    switch (type) {
      case 'extension': return 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20';
      case 'carrier': return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
      case 'trunk': return 'bg-violet-500/10 text-violet-300 border-violet-500/20';
      case 'voicemail': return 'bg-amber-500/10 text-amber-300 border-amber-500/20';
      case 'conference': return 'bg-pink-500/10 text-pink-300 border-pink-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dial Plan</h1>
          <p className="text-slate-400 mt-1">Configure call routing patterns and destinations</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Active Rules', value: enabledCount, color: 'text-emerald-400' },
          { label: "Today's Calls", value: totalCalls.toLocaleString(), color: 'text-cyan-400' },
          { label: 'Total Rules', value: rules.length, color: 'text-white' },
        ].map(s => (
          <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
            <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">{s.label}</p>
            <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Add */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" placeholder="Search dial plans..."
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 text-sm focus:outline-none focus:border-cyan-500/50 transition-all" />
        </div>
        <button onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
          <Plus className="w-4 h-4" /> Add Rule
        </button>
      </div>

      {/* Table */}
      <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Priority</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Name</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Pattern</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Context</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Destination</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Type</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Transform</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Calls</th>
                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-500">No dial plan rules found</td></tr>
              ) : paged.map(r => (
                <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3 text-white font-mono text-xs font-medium">{r.priority}</td>
                  <td className="px-4 py-3 text-white text-xs font-medium">{r.name}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-violet-500/10 border border-violet-500/20 text-violet-300 rounded-md text-[11px] font-mono">{r.pattern}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-300 text-xs font-mono">{r.context}</td>
                  <td className="px-4 py-3 text-white text-xs">{r.destination}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${destTypeColor(r.destinationType)}`}>
                      {destTypeIcon(r.destinationType)}
                      {r.destinationType}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      {r.stripDigits > 0 && <span className="px-1.5 py-0.5 bg-red-500/10 text-red-300 rounded text-[10px]">-{r.stripDigits}</span>}
                      {r.prependDigits && <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-300 rounded text-[10px]">+{r.prependDigits}</span>}
                      {!r.stripDigits && !r.prependDigits && <span className="text-slate-600">—</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggleRule(r.id)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${r.enabled ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-slate-500/10 border-slate-500/20 text-slate-400'}`}>
                      {r.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-white font-mono text-xs">{r.callsToday}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => deleteRule(r.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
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
              <h3 className="text-lg font-semibold text-white">{editRule ? 'Edit Dial Plan' : 'Add Dial Plan Rule'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Rule Name</label>
                  <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Bangladesh Mobile"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Priority</label>
                  <input type="number" value={form.priority} onChange={e => setForm({ ...form, priority: Number(e.target.value) })} min={1} max={999}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Dial Pattern</label>
                <input type="text" value={form.pattern} onChange={e => setForm({ ...form, pattern: e.target.value })} placeholder="e.g. _8801[3-9]XXXXXXXX or _XXXX or _X."
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                <p className="text-[10px] text-slate-600 mt-1">Use _ for exact match, X for any digit, N for 2-9, Z for 1-9, . for one or more digits</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Context</label>
                  <select value={form.context} onChange={e => setForm({ ...form, context: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
                    <option value="default" className="bg-slate-900">default</option>
                    <option value="iptsp-inbound" className="bg-slate-900">iptsp-inbound</option>
                    <option value="india-outbound" className="bg-slate-900">india-outbound</option>
                    <option value="usa-outbound" className="bg-slate-900">usa-outbound</option>
                    <option value="internal" className="bg-slate-900">internal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Destination Type</label>
                  <select value={form.destinationType} onChange={e => setForm({ ...form, destinationType: e.target.value as DialPlanRule['destinationType'] })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
                    {DEST_TYPES.map(t => <option key={t} value={t} className="bg-slate-900">{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Destination</label>
                <input type="text" value={form.destination} onChange={e => setForm({ ...form, destination: e.target.value })} placeholder="e.g. BD IPTSP Main or Extension Range"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Strip Digits</label>
                  <input type="number" value={form.stripDigits} onChange={e => setForm({ ...form, stripDigits: Number(e.target.value) })} min={0} max={20}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Prepend Digits</label>
                  <input type="text" value={form.prependDigits} onChange={e => setForm({ ...form, prependDigits: e.target.value })} placeholder="e.g. 0091"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveRule} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Save className="w-4 h-4" /> {editRule ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setShowModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
