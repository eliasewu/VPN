import { useState, useEffect } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { Extension } from '../types';
import { Plus, Edit2, Trash2, Copy, Check, Search, X, Phone, Key, User, Network, Server, Clock, RefreshCcw, WifiOff, Users, Activity, Globe, Zap } from 'lucide-react';
import { useWebSocket } from '../contexts/WebSocketContext';

const API_BASE = window.location.port === '5173'
  ? 'http://localhost:3001'
  : `${window.location.protocol}//${window.location.hostname}:3001`;

interface KamailioSubscriber {
  id: number;
  username: string;
  domain: string;
  password: string;
  ha1?: string;
  ha1b?: string;
  email_address?: string;
  registered: boolean;
  lastSeen: string;
  ip: string;
  transport: string;
  userAgent: string;
}

export default function Extensions() {
  const { extensions, addExtension, updateExtension, deleteExtension, settings } = useData();
  const { user, activeTenantId } = useAuth();
  const tid = user?.tenantId || activeTenantId || '';

  // ──── Kamailio subscriber state ────
  const [kamSubscribers, setKamSubscribers] = useState<KamailioSubscriber[]>([]);
  const [kamTotal, setKamTotal] = useState(0);
  const [kamRegistered, setKamRegistered] = useState(0);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown] = useState(30);
  const [serverTime, setServerTime] = useState('');
  const [subscriberSearch, setSubscriberSearch] = useState('');

  const fetchSubscribers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/kamailio/subscribers`);
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      setKamSubscribers(data.subscribers || []);
      setKamTotal(data.count || 0);
      setKamRegistered(data.registered || 0);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  };

  // WebSocket for real-time updates
  const { isConnected, on } = useWebSocket();
  const [wsIndicator, setWsIndicator] = useState<'live' | 'polling'>('polling');

  // Clock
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
    const unsub = on('subscribers:update', (data: { count: number; registered: number }) => {
      if (typeof data.count === 'number') {
        setKamTotal(data.count);
        setKamRegistered(data.registered);
        setWsIndicator('live');
      }
    });
    return () => { unsubLost(); unsub(); };
  }, [isConnected, on]);

  // Initial load + auto-refresh
  useEffect(() => {
    fetchSubscribers();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchSubscribers, 30000);
    const countdownIv = setInterval(() => setCountdown(c => Math.max(0, c - 1)), 1000);
    return () => { clearInterval(interval); clearInterval(countdownIv); };
  }, [autoRefresh]);

  const handleRefresh = () => { fetchSubscribers(); setCountdown(30); };

  const filteredKamSubscribers = kamSubscribers.filter(s =>
    !subscriberSearch || s.username.toLowerCase().includes(subscriberSearch.toLowerCase()) ||
    s.domain.toLowerCase().includes(subscriberSearch.toLowerCase())
  );

  // ═══════ Modal State ═══════
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Extension | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [form, setForm] = useState({
    extension: '', name: '', password: '', email: '',
    context: 'bangladesh-inbound' as Extension['context'], nat: true, qualify: true,
    dtmfMode: 'rfc2833' as Extension['dtmfMode'], transport: 'udp' as Extension['transport'],
    status: 'active' as Extension['status'],
    g729: false, g711ulaw: true, g711alaw: true, gsm: false,
    callerid: '', maxContacts: 2,
  });

  const buildExtCodecs = (): string[] => {
    const a: string[] = [];
    if (form.g729) a.push('g729');
    if (form.g711ulaw) a.push('ulaw');
    if (form.g711alaw) a.push('alaw');
    if (form.gsm) a.push('gsm');
    return a.length ? a : ['ulaw', 'alaw'];
  };

  const filtered = extensions.filter(e =>
    e.extension.includes(searchTerm) || e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.callerid.includes(searchTerm));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const codecs = buildExtCodecs();
    const data = { ...form, codecs, callerid: form.callerid || `"${form.name}" <${form.extension}>` };
    editing ? updateExtension(editing.id, data) : addExtension({ ...data, tenantId: tid });
    closeModal();
  };

  const parseExtCodecs = (raw: string[]) => ({
    g729: raw.includes('g729'), g711ulaw: raw.includes('ulaw'),
    g711alaw: raw.includes('alaw'), gsm: raw.includes('gsm'),
  });

  const openModal = (ext?: Extension) => {
    if (ext) {
      setEditing(ext);
      const cd = parseExtCodecs(ext.codecs || []);
      setForm({ extension: ext.extension, name: ext.name, password: ext.password, email: ext.email || '',
        context: ext.context, nat: ext.nat, qualify: ext.qualify, dtmfMode: ext.dtmfMode,
        transport: ext.transport, status: ext.status, ...cd, callerid: ext.callerid, maxContacts: ext.maxContacts });
    } else {
      setEditing(null);
      setForm({ extension: '', name: '', password: '', email: '', context: 'bangladesh-inbound',
        nat: true, qualify: true, dtmfMode: 'rfc2833', transport: 'udp', status: 'active',
        g729: false, g711ulaw: true, g711alaw: true, gsm: false, callerid: '', maxContacts: 2 });
    }
    setShowModal(true);
  };

  const closeModal = () => { setShowModal(false); setEditing(null); };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text); setCopiedId(id); setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatusColor = (s: string) => s === 'active' ? 'bg-green-500/20 text-green-400 border-green-500/30' : 'bg-red-500/20 text-red-400 border-red-500/30';

  const generateExtConfig = (ext: Extension) => `[${ext.extension}](endpoint-template)
auth=auth${ext.extension}
aors=aor${ext.extension}
callerid=${ext.callerid || `"${ext.name}" <${ext.extension}>`}

[auth${ext.extension}](auth-basic)
username=${ext.extension}
password=${ext.password}

[aor${ext.extension}](aor-dynamic)
max_contacts=${ext.maxContacts}
`;

  return (
    <div className="space-y-6">
      {/* API Offline Banner */}
      {apiOnline === false && (
        <div className="flex items-center justify-between px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <div className="flex items-center gap-3">
            <WifiOff className="w-5 h-5 text-amber-400" />
            <div>
              <p className="text-sm font-medium text-amber-300">API offline — showing local extensions only</p>
              <p className="text-xs text-amber-400/60 font-mono">{API_BASE}</p>
            </div>
          </div>
          <button onClick={handleRefresh} className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-300 text-xs font-medium rounded-lg transition-colors">
            Retry
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">📞 SIP Registration</h1>
          <p className="text-blue-200">Manage SIP extensions and view real-time Kamailio subscriber registrations</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-white/10 border border-white/20 rounded-xl">
            {wsIndicator === 'live' ? (
              <><Zap className="w-3 h-3 text-emerald-400 animate-pulse" /><span className="text-[11px] text-emerald-400">Live</span></>
            ) : (
              <><div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
              <span className="text-[11px] text-slate-400">Auto-refresh {autoRefresh ? `in ${countdown}s` : 'off'}</span></>
            )}
            <button onClick={() => setAutoRefresh(!autoRefresh)} className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${autoRefresh ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/5 text-slate-500 hover:text-white'}`}>
              {autoRefresh ? 'ON' : 'OFF'}
            </button>
            <button onClick={handleRefresh} className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors" title="Refresh now">
              <RefreshCcw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-white/10 border border-white/20 rounded-xl">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span className="text-xs text-slate-300 font-mono">{serverTime}</span>
          </div>
          <button onClick={() => openModal()} className="flex items-center gap-2 px-6 py-3 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-cyan-500/30">
            <Plus className="w-5 h-5" /> Add Extension
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Local Extensions', value: `${extensions.length}`, sub: `${extensions.filter(e => e.status === 'active').length} active`, color: 'text-cyan-400', icon: <Phone className="w-4 h-4" /> },
          { label: 'Kamailio Subscribers', value: `${kamTotal}`, sub: `${kamRegistered} registered`, color: 'text-violet-400', icon: <Users className="w-4 h-4" /> },
          { label: 'Active Registrations', value: `${kamRegistered}`, sub: `of ${kamTotal} total`, color: 'text-emerald-400', icon: <Activity className="w-4 h-4" /> },
          { label: 'API Status', value: apiOnline === null ? '—' : apiOnline ? 'Online' : 'Offline', sub: apiOnline ? 'Kamailio DB connected' : 'Using local data', color: apiOnline ? 'text-emerald-400' : 'text-red-400', icon: apiOnline ? <Globe className="w-4 h-4" /> : <WifiOff className="w-4 h-4" /> },
        ].map(s => (
          <div key={s.label} className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2"><div className={s.color}>{s.icon}</div><p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p></div>
            <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
            <p className="text-[11px] text-slate-500 mt-1">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-cyan-600/20 border border-cyan-500/30 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <Phone className="w-8 h-8 text-cyan-400 flex-shrink-0" />
            <div>
              <h3 className="text-lg font-semibold text-white mb-2">Extension Management</h3>
              <p className="text-cyan-200 text-sm">
                Extensions are internal numbers used by staff to make and receive calls. Each extension has a number, password,
                and can be configured for different contexts (Bangladesh Inbound or India Outbound). Extensions register through
                the WireGuard tunnel to reach the SIP server.
              </p>
            </div>
          </div>
        </div>
        <div className="bg-emerald-600/20 border border-emerald-500/30 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <Server className="w-8 h-8 text-emerald-400 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-white mb-2">📱 SIP Phone Configuration</h3>
              <p className="text-emerald-200 text-sm mb-3">
                Configure your SIP phone/softphone with these settings to register and make calls.
              </p>
              <div className="space-y-2">
                <div className="flex justify-between items-center p-2 bg-white/5 rounded-lg">
                  <span className="text-emerald-200 text-sm">Server</span>
                  <span className="text-white font-mono text-sm">{settings?.asteriskServerIp || '51.161.45.126'}</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-white/5 rounded-lg">
                  <span className="text-emerald-200 text-sm">Port</span>
                  <span className="text-white font-mono text-sm">5060</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-white/5 rounded-lg">
                  <span className="text-emerald-200 text-sm">Transport</span>
                  <span className="text-white font-mono text-sm">UDP</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-white/5 rounded-lg">
                  <span className="text-emerald-200 text-sm">Codec Priority</span>
                  <span className="text-white font-mono text-sm">G.729 → G.711 → GSM</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-cyan-300" />
        <input type="text" placeholder="Search by extension number or name..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-500" />
      </div>

      <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-white/5">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-blue-200">Extension</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-blue-200">Name</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-blue-200">Context</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-blue-200">Codecs</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-blue-200">Status</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-blue-200">Password</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-blue-200">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-blue-300">
                  <Phone className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No extensions found</p><p className="text-sm mt-2">Click "Add Extension" to create one</p>
                </td></tr>
              ) : filtered.map(ext => (
                <tr key={ext.id} className="hover:bg-white/5 transition-colors">
                  <td className="px-6 py-4"><span className="font-mono text-white text-lg">{ext.extension}</span></td>
                  <td className="px-6 py-4"><span className="text-white">{ext.name}</span></td>
                  <td className="px-6 py-4"><span className={`px-3 py-1 rounded-full text-xs font-medium ${ext.context === 'bangladesh-inbound' ? 'bg-green-500/20 text-green-400' : 'bg-orange-500/20 text-orange-400'}`}>{ext.context}</span></td>
                  <td className="px-6 py-4"><div className="flex gap-1">{ext.codecs.map(c => <span key={c} className="px-2 py-1 bg-white/10 rounded text-xs text-blue-200 font-mono">{c}</span>)}</div></td>
                  <td className="px-6 py-4"><span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(ext.status)}`}>{ext.status}</span></td>
                  <td className="px-6 py-4"><div className="flex items-center gap-2">
                    <span className="font-mono text-blue-200">••••••</span>
                    <button onClick={() => copyToClipboard(ext.password, `p-${ext.id}`)} className="p-1 hover:bg-white/10 rounded">
                      {copiedId === `p-${ext.id}` ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-blue-300" />}
                    </button>
                  </div></td>
                  <td className="px-6 py-4"><div className="flex items-center justify-end gap-2">
                    <button onClick={() => { copyToClipboard(generateExtConfig(ext), `c-${ext.id}`); }} className="p-2 hover:bg-cyan-500/20 rounded-lg text-cyan-300" title="Copy PJSIP Config"><Copy className="w-4 h-4" /></button>
                    <button onClick={() => openModal(ext)} className="p-2 hover:bg-blue-500/20 rounded-lg text-blue-300"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => { if (confirm('Delete extension ' + ext.extension + '?')) deleteExtension(ext.id); }} className="p-2 hover:bg-red-500/20 rounded-lg text-red-300"><Trash2 className="w-4 h-4" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══════ Kamailio Subscribers Section ═══════ */}
      {apiOnline !== null && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-violet-400" /> Kamailio Registered Subscribers
              </h2>
              <p className="text-sm text-slate-400">Real-time subscriber data from the Kamailio SIP server</p>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-violet-300" />
              <input type="text" value={subscriberSearch} onChange={e => setSubscriberSearch(e.target.value)}
                placeholder="Search username or domain..."
                className="pl-9 pr-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white text-xs placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 w-64 transition-all" />
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-white/5">
                  <tr>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">Username</th>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">Domain</th>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">IP Address</th>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">Transport</th>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">User Agent</th>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">Last Seen</th>
                    <th className="px-5 py-3 text-left text-[11px] text-slate-500 uppercase tracking-wider font-medium">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredKamSubscribers.length === 0 ? (
                    <tr><td colSpan={8} className="px-5 py-12 text-center text-slate-500">
                      <Users className="w-10 h-10 mx-auto mb-3 opacity-50" />
                      <p>{kamTotal === 0 ? 'No subscribers found in Kamailio database' : 'No matching subscribers'}</p>
                      <p className="text-xs mt-1 text-slate-600">Subscribers are synced from the Kamailio SQLite database</p>
                    </td></tr>
                  ) : filteredKamSubscribers.map(sub => (
                    <tr key={sub.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-5 py-3"><span className="font-mono text-white text-sm">{sub.username}</span></td>
                      <td className="px-5 py-3"><span className="text-slate-300 font-mono text-xs">{sub.domain}</span></td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${sub.registered ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-300' : 'bg-slate-500/15 border-slate-500/25 text-slate-400'}`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${sub.registered ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                          {sub.registered ? 'Registered' : 'Unregistered'}
                        </span>
                      </td>
                      <td className="px-5 py-3"><span className="text-slate-300 font-mono text-xs">{sub.ip || '—'}</span></td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${sub.transport === 'tls' ? 'bg-violet-500/10 border-violet-500/20 text-violet-300' : sub.transport === 'tcp' ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'}`}>
                          {sub.transport?.toUpperCase() || 'UDP'}
                        </span>
                      </td>
                      <td className="px-5 py-3"><span className="text-slate-400 text-xs">{sub.userAgent || '—'}</span></td>
                      <td className="px-5 py-3"><span className="text-slate-400 text-xs">{sub.lastSeen}</span></td>
                      <td className="px-5 py-3"><span className="text-slate-500 text-xs">{sub.email_address || '—'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-t border-white/10">
              <p className="text-xs text-slate-500">
                Showing {filteredKamSubscribers.length} of {kamTotal} Kamailio subscribers
                {kamRegistered > 0 && <span className="text-emerald-400 ml-2">· {kamRegistered} currently registered</span>}
              </p>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-2xl border border-cyan-500/30 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-xl font-semibold text-white">{editing ? 'Edit Extension' : 'Add New Extension'}</h2>
              <button onClick={closeModal} className="p-2 hover:bg-white/10 rounded-lg"><X className="w-5 h-5 text-cyan-300" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2"><Key className="w-4 h-4 inline mr-1" />Extension Number</label>
                  <input type="text" value={form.extension} onChange={e => setForm({ ...form, extension: e.target.value })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    placeholder="e.g., 2001" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2"><User className="w-4 h-4 inline mr-1" />Display Name</label>
                  <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    placeholder="e.g., Office Desk 1" required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2">Password</label>
                  <input type="text" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    placeholder="Auto if empty" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2">Email (Voicemail)</label>
                  <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    placeholder="optional" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2">Context</label>
                  <select value={form.context} onChange={e => setForm({ ...form, context: e.target.value as Extension['context'] })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500">
                    <option value="bangladesh-inbound">Bangladesh Inbound</option>
                    <option value="india-outbound">India Outbound</option>
                    <option value="default">Default</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2">Status</label>
                  <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500">
                    <option value="active">Active</option><option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2"><Network className="w-4 h-4 inline mr-1" />Transport</label>
                  <select value={form.transport} onChange={e => setForm({ ...form, transport: e.target.value as 'udp' | 'tcp' | 'tls' })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500">
                    <option value="udp">UDP</option><option value="tcp">TCP</option><option value="tls">TLS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-cyan-200 mb-2">DTMF Mode</label>
                  <select value={form.dtmfMode} onChange={e => setForm({ ...form, dtmfMode: e.target.value as 'rfc2833' | 'info' | 'auto' })}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500">
                    <option value="rfc2833">RFC2833</option><option value="info">SIP INFO</option><option value="auto">Auto</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-cyan-200 mb-2">Caller ID</label>
                <input type="text" value={form.callerid} onChange={e => setForm({ ...form, callerid: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  placeholder='Auto: "Name" <Extension>' />
              </div>
              <div>
                <label className="block text-sm font-medium text-cyan-200 mb-2">Max Contacts</label>
                <input type="number" value={form.maxContacts} onChange={e => setForm({ ...form, maxContacts: parseInt(e.target.value) })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500" />
              </div>
              {/* ──── CODEC SELECTION ──── */}
              <div className="border-t border-white/10 pt-4">
                <label className="block text-sm font-medium text-cyan-200 mb-3">🎵 Codecs (Inbound & Outbound)</label>
                <div className="grid grid-cols-2 gap-2">
                  <label className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border ${form.g729 ? 'bg-green-600/20 border-green-500/40' : 'bg-white/5 border-white/10'}`}>
                    <input type="checkbox" checked={form.g729} onChange={e => setForm({...form,g729:e.target.checked})} className="w-4 h-4 rounded accent-green-500" />
                    <div><span className="text-white text-xs font-semibold">G.729</span><p className="text-green-200 text-xs">8 kbps</p></div>
                  </label>
                  <label className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border ${form.g711ulaw ? 'bg-blue-600/20 border-blue-500/40' : 'bg-white/5 border-white/10'}`}>
                    <input type="checkbox" checked={form.g711ulaw} onChange={e => setForm({...form,g711ulaw:e.target.checked})} className="w-4 h-4 rounded accent-blue-500" />
                    <div><span className="text-white text-xs font-semibold">G.711 μ-law</span><p className="text-blue-200 text-xs">64 kbps</p></div>
                  </label>
                  <label className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border ${form.g711alaw ? 'bg-blue-600/20 border-blue-500/40' : 'bg-white/5 border-white/10'}`}>
                    <input type="checkbox" checked={form.g711alaw} onChange={e => setForm({...form,g711alaw:e.target.checked})} className="w-4 h-4 rounded accent-blue-500" />
                    <div><span className="text-white text-xs font-semibold">G.711 A-law</span><p className="text-blue-200 text-xs">64 kbps</p></div>
                  </label>
                  <label className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border ${form.gsm ? 'bg-purple-600/20 border-purple-500/40' : 'bg-white/5 border-white/10'}`}>
                    <input type="checkbox" checked={form.gsm} onChange={e => setForm({...form,gsm:e.target.checked})} className="w-4 h-4 rounded accent-purple-500" />
                    <div><span className="text-white text-xs font-semibold">GSM</span><p className="text-purple-200 text-xs">13 kbps</p></div>
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center gap-3 p-4 bg-white/5 rounded-xl cursor-pointer hover:bg-white/10">
                  <input type="checkbox" checked={form.nat} onChange={e => setForm({ ...form, nat: e.target.checked })}
                    className="w-5 h-5 rounded bg-white/10 border-white/20 text-cyan-600 focus:ring-cyan-500" />
                  <span className="text-cyan-200">NAT Support</span>
                </label>
                <label className="flex items-center gap-3 p-4 bg-white/5 rounded-xl cursor-pointer hover:bg-white/10">
                  <input type="checkbox" checked={form.qualify} onChange={e => setForm({ ...form, qualify: e.target.checked })}
                    className="w-5 h-5 rounded bg-white/10 border-white/20 text-cyan-600 focus:ring-cyan-500" />
                  <span className="text-cyan-200">Qualify (Monitor)</span>
                </label>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={closeModal} className="flex-1 px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-medium rounded-xl">Cancel</button>
                <button type="submit" className="flex-1 px-6 py-3 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-xl shadow-lg shadow-cyan-500/30">{editing ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
