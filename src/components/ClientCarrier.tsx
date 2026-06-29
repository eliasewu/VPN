import { useState, useEffect } from 'react';
import {
  Phone, Clock, Network, Plus, X, Wifi, WifiOff, Settings, Zap, Edit2, Trash2, Users
} from 'lucide-react';

interface Carrier {
  id: string;
  name: string;
  hostIP: string;
  port: number;
  registrar: string;
  diaPlan: string;
  canLimit: number;
  enableNat: boolean;
  allowedCodecs: string[];
  status: 'active' | 'inactive' | 'testing';
  connected: boolean;
  todayCalls: number;
  todayMinutes: number;
  totalCalls: number;
  totalMinutes: number;
}

interface SipUser {
  id: string;
  username: string;
  password: string;
  callerID: string;
  registrar: string;
  diaPlan: string;
  canLimit: number;
  allowedCodecs: string[];
  port: number;
  enabled: boolean;
  todayCalls: number;
  totalCalls: number;
}

const MOCK_CARRIERS: Carrier[] = [
  {
    id: 'c1', name: 'Bangladesh Primary', hostIP: '103.144.158.1', port: 5060,
    registrar: 'reg.bd1.net2app.com', diaPlan: 'default', canLimit: 100,
    enableNat: true, allowedCodecs: ['g729', 'g723', 'ulaw', 'alaw'],
    status: 'active', connected: true,
    todayCalls: 48, todayMinutes: 185, totalCalls: 3200, totalMinutes: 12450
  },
  {
    id: 'c2', name: 'Singapore Backup', hostIP: '51.79.173.22', port: 5060,
    registrar: 'reg.sg.net2app.com', diaPlan: 'default', canLimit: 50,
    enableNat: false, allowedCodecs: ['ulaw', 'alaw'],
    status: 'active', connected: true,
    todayCalls: 12, todayMinutes: 42, totalCalls: 1400, totalMinutes: 5600
  },
  {
    id: 'c3', name: 'USA Premium', hostIP: '198.51.100.10', port: 5080,
    registrar: 'reg.us.net2app.com', diaPlan: 'premium', canLimit: 200,
    enableNat: true, allowedCodecs: ['g729', 'ulaw', 'alaw', 'opus'],
    status: 'inactive', connected: false,
    todayCalls: 0, todayMinutes: 0, totalCalls: 2100, totalMinutes: 8900
  },
  {
    id: 'c4', name: 'India Direct', hostIP: '203.0.113.50', port: 5060,
    registrar: 'reg.in.net2app.com', diaPlan: 'default', canLimit: 75,
    enableNat: true, allowedCodecs: ['ulaw', 'alaw', 'g729'],
    status: 'active', connected: true,
    todayCalls: 24, todayMinutes: 95, totalCalls: 1800, totalMinutes: 7200
  },
];

const MOCK_SIP_USERS: SipUser[] = [
  { id: 'u1', username: 'admin1001', password: '***', callerID: '"Admin" <1001>',
    registrar: 'reg.bd1.net2app.com', diaPlan: 'default', canLimit: 50,
    allowedCodecs: ['g729', 'ulaw', 'alaw'], port: 5060, enabled: true,
    todayCalls: 15, totalCalls: 420 },
  { id: 'u2', username: 'trunk1002', password: '***', callerID: '"Trunk" <1002>',
    registrar: 'reg.sg.net2app.com', diaPlan: 'default', canLimit: 100,
    allowedCodecs: ['g729', 'g723', 'ulaw', 'alaw'], port: 5060, enabled: true,
    todayCalls: 8, totalCalls: 210 },
  { id: 'u3', username: 'test1003', password: '***', callerID: '"Test" <1003>',
    registrar: 'reg.in.net2app.com', diaPlan: 'default', canLimit: 20,
    allowedCodecs: ['ulaw', 'alaw'], port: 5060, enabled: false,
    todayCalls: 0, totalCalls: 35 },
];

const CODEC_OPTIONS = ['g729', 'g723', 'ulaw', 'alaw', 'opus'];

type Tab = 'carrier' | 'sip-user' | 'optimization' | 'gateway';

export default function ClientCarrier() {
  const [activeTab, setActiveTab] = useState<Tab>('carrier');
  const [carriers, setCarriers] = useState<Carrier[]>(MOCK_CARRIERS);
  const [sipUsers, setSipUsers] = useState<SipUser[]>(MOCK_SIP_USERS);
  const [carrierPage, setCarrierPage] = useState(1);
  const [sipPage, setSipPage] = useState(1);
  const [serverTime, setServerTime] = useState('');
  const [showCarrierModal, setShowCarrierModal] = useState(false);
  const [showSipModal, setShowSipModal] = useState(false);
  const [editCarrier, setEditCarrier] = useState<Carrier | null>(null);
  const [editSipUser, setEditSipUser] = useState<SipUser | null>(null);
  const perPage = 10;

  // Carrier form state
  const [cForm, setCForm] = useState({
    name: '', hostIP: '', port: 5060, canLimit: 100,
    enableNat: true, allowedCodecs: ['g729'] as string[]
  });

  // SIP User form state
  const [uForm, setUForm] = useState({
    username: '', password: '', callerID: '', registrar: '',
    canLimit: 50, allowedCodecs: ['g729'] as string[], port: 5060
  });

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const carrierTotalPages = Math.max(1, Math.ceil(carriers.length / perPage));
  const carrierPaged = carriers.slice((carrierPage - 1) * perPage, carrierPage * perPage);
  const sipTotalPages = Math.max(1, Math.ceil(sipUsers.length / perPage));
  const sipPaged = sipUsers.slice((sipPage - 1) * perPage, sipPage * perPage);

  // ── Carrier Actions ──
  const openAddCarrier = () => {
    setEditCarrier(null);
    setCForm({ name: '', hostIP: '', port: 5060, canLimit: 100, enableNat: true, allowedCodecs: ['g729'] });
    setShowCarrierModal(true);
  };

  const openEditCarrier = (c: Carrier) => {
    setEditCarrier(c);
    setCForm({
      name: c.name, hostIP: c.hostIP, port: c.port,
      canLimit: c.canLimit, enableNat: c.enableNat, allowedCodecs: [...c.allowedCodecs]
    });
    setShowCarrierModal(true);
  };

  const saveCarrier = () => {
    if (!cForm.name.trim() || !cForm.hostIP.trim()) return;
    if (editCarrier) {
      setCarriers(prev => prev.map(c => c.id === editCarrier.id
        ? { ...c, name: cForm.name, hostIP: cForm.hostIP, port: cForm.port, canLimit: cForm.canLimit, enableNat: cForm.enableNat, allowedCodecs: cForm.allowedCodecs }
        : c));
    } else {
      setCarriers(prev => [...prev, {
        id: `c${Date.now()}`, name: cForm.name, hostIP: cForm.hostIP, port: cForm.port,
        registrar: `${cForm.name.toLowerCase().replace(/\s+/g, '-')}.net2app.com`,
        diaPlan: 'default', canLimit: cForm.canLimit, enableNat: cForm.enableNat,
        allowedCodecs: cForm.allowedCodecs, status: 'active', connected: false,
        todayCalls: 0, todayMinutes: 0, totalCalls: 0, totalMinutes: 0
      }]);
    }
    setShowCarrierModal(false);
  };

  const deleteCarrier = (id: string) => setCarriers(prev => prev.filter(c => c.id !== id));

  const toggleCarrierCodec = (codec: string) => {
    setCForm(prev => ({
      ...prev,
      allowedCodecs: prev.allowedCodecs.includes(codec)
        ? prev.allowedCodecs.filter(c => c !== codec)
        : [...prev.allowedCodecs, codec]
    }));
  };

  // ── SIP User Actions ──
  const openAddSip = () => {
    setEditSipUser(null);
    setUForm({ username: '', password: '', callerID: '', registrar: '', canLimit: 50, allowedCodecs: ['g729'], port: 5060 });
    setShowSipModal(true);
  };

  const openEditSip = (u: SipUser) => {
    setEditSipUser(u);
    setUForm({
      username: u.username, password: '', callerID: u.callerID,
      registrar: u.registrar, canLimit: u.canLimit, allowedCodecs: [...u.allowedCodecs], port: u.port
    });
    setShowSipModal(true);
  };

  const saveSipUser = () => {
    if (!uForm.username.trim()) return;
    if (editSipUser) {
      setSipUsers(prev => prev.map(u => u.id === editSipUser.id
        ? { ...u, username: uForm.username, callerID: uForm.callerID, registrar: uForm.registrar,
            canLimit: uForm.canLimit, allowedCodecs: uForm.allowedCodecs, port: uForm.port }
        : u));
    } else {
      setSipUsers(prev => [...prev, {
        id: `u${Date.now()}`, username: uForm.username, password: '***',
        callerID: uForm.callerID || `"${uForm.username}" <${Math.floor(1000 + Math.random() * 9000)}>`,
        registrar: uForm.registrar || 'reg.bd1.net2app.com', diaPlan: 'default',
        canLimit: uForm.canLimit, allowedCodecs: uForm.allowedCodecs, port: uForm.port,
        enabled: true, todayCalls: 0, totalCalls: 0
      }]);
    }
    setShowSipModal(false);
  };

  const deleteSipUser = (id: string) => setSipUsers(prev => prev.filter(u => u.id !== id));

  const toggleSipCodec = (codec: string) => {
    setUForm(prev => ({
      ...prev,
      allowedCodecs: prev.allowedCodecs.includes(codec)
        ? prev.allowedCodecs.filter(c => c !== codec)
        : [...prev.allowedCodecs, codec]
    }));
  };

  const tabs: { key: Tab; label: string; icon: typeof Phone }[] = [
    { key: 'carrier', label: 'Carrier', icon: Phone },
    { key: 'sip-user', label: 'SIP User', icon: Users },
    { key: 'optimization', label: 'Optimization', icon: Zap },
    { key: 'gateway', label: 'Gateway', icon: Network },
  ];

  const renderPagination = (page: number, setPage: (p: number | ((prev: number) => number)) => void, totalPages: number, total: number, perPage: number) => (
    <div className="flex items-center justify-between px-4 py-3 border-t border-white/5">
      <p className="text-xs text-slate-500">
        Showing {Math.min((page - 1) * perPage + 1, total)} to {Math.min(page * perPage, total)} of {total} entries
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
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Carrier Management</h1>
          <p className="text-slate-400 mt-1">Manage SIP carriers, users, optimization, and gateways</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-white/5 border border-white/5 rounded-xl p-1">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === t.key
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}>
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ═══════ Carrier Tab ═══════ */}
      {activeTab === 'carrier' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Carrier List</h2>
            <button onClick={openAddCarrier}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
              <Plus className="w-4 h-4" /> Add New
            </button>
          </div>

          <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Registrar</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Dia Wan</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Host IP</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Port</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Quick Stat</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {carrierPaged.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">No data available in table</td></tr>
                  ) : carrierPaged.map(c => (
                    <tr key={c.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {c.connected ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-red-400" />}
                          <span className="text-white font-mono text-xs">{c.registrar}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300 text-xs">{c.diaPlan}</td>
                      <td className="px-4 py-3 text-white font-mono text-xs">{c.hostIP}</td>
                      <td className="px-4 py-3 text-slate-300 font-mono text-xs">{c.port}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 text-[11px]">
                          <span className="text-cyan-400">{c.todayCalls} calls</span>
                          <span className="text-slate-500">|</span>
                          <span className="text-slate-400">{c.todayMinutes} min</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEditCarrier(c)}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => deleteCarrier(c.id)}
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
            {renderPagination(carrierPage, setCarrierPage, carrierTotalPages, carriers.length, perPage)}
          </div>
        </div>
      )}

      {/* ═══════ SIP User Tab ═══════ */}
      {activeTab === 'sip-user' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">SIP User List</h2>
            <button onClick={openAddSip}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
              <Plus className="w-4 h-4" /> Add New
            </button>
          </div>

          <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Username</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Registrar</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Dia Wan</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Quick Stat</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {sipPaged.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-12 text-center text-slate-500">No data available in table</td></tr>
                  ) : sipPaged.map(u => (
                    <tr key={u.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${u.enabled ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                          <span className="text-white font-mono text-xs">{u.username}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-white font-mono text-xs">{u.registrar}</td>
                      <td className="px-4 py-3 text-slate-300 text-xs">{u.diaPlan}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 text-[11px]">
                          <span className="text-cyan-400">{u.todayCalls} calls</span>
                          <span className="text-slate-500">|</span>
                          <span className="text-slate-400">{u.totalCalls.toLocaleString()} total</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEditSip(u)}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => deleteSipUser(u.id)}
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
            {renderPagination(sipPage, setSipPage, sipTotalPages, sipUsers.length, perPage)}
          </div>

          {/* Manage Portal Form */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Settings className="w-4 h-4 text-cyan-400" /> Manage Portal
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Username</label>
                <input type="text" value={uForm.username} onChange={e => setUForm({ ...uForm, username: e.target.value })}
                  placeholder="Letters, numbers"
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Call</label>
                <input type="text" value={uForm.callerID} onChange={e => setUForm({ ...uForm, callerID: e.target.value })}
                  placeholder='e.g. "User" <1001>'
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Allowed Codecs</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CODEC_OPTIONS.map(codec => (
                    <button key={codec} onClick={() => toggleSipCodec(codec)}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono border transition-all ${
                        uForm.allowedCodecs.includes(codec)
                          ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-300'
                          : 'bg-white/5 border-white/10 text-slate-500'
                      }`}>
                      {codec}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-5">
              <button onClick={saveSipUser}
                className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                Save Now
              </button>
              {editSipUser && (
                <button onClick={() => { setEditSipUser(null); setUForm({ username: '', password: '', callerID: '', registrar: '', canLimit: 50, allowedCodecs: ['g729'], port: 5060 }); }}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════ Optimization Tab ═══════ */}
      {activeTab === 'optimization' && (
        <div className="bg-white/5 border border-white/5 rounded-2xl p-6 space-y-5">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400" /> Carrier Optimization
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Load Balancing', desc: 'Distribute calls across carriers by weight', enabled: true },
              { label: 'Failover Routing', desc: 'Auto-switch on carrier failure', enabled: true },
              { label: 'Least Cost Routing', desc: 'Route via cheapest carrier for destination', enabled: false },
            ].map(opt => (
              <div key={opt.label} className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-white">{opt.label}</h3>
                  <div className={`w-10 h-5 rounded-full flex items-center cursor-pointer transition-colors ${opt.enabled ? 'bg-cyan-600 justify-end' : 'bg-white/10 justify-start'}`}>
                    <div className="w-4 h-4 rounded-full bg-white mx-0.5" />
                  </div>
                </div>
                <p className="text-xs text-slate-500">{opt.desc}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500">Optimization settings apply to all active carriers. Changes take effect within 60 seconds.</p>
        </div>
      )}

      {/* ═══════ Gateway Tab ═══════ */}
      {activeTab === 'gateway' && (
        <div className="bg-white/5 border border-white/5 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Network className="w-5 h-5 text-violet-400" /> Gateway Configuration
            </h2>
            <button className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium rounded-xl transition-colors">
              <Plus className="w-4 h-4" /> Add Gateway
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Gateway Name</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">IP Address</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">SIP Port</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Transport</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500 text-xs">
                  No gateways configured. Click "Add Gateway" to create one.
                </td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════ Carrier Modal ═══════ */}
      {showCarrierModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editCarrier ? 'Edit Carrier' : 'Add New Carrier'}</h3>
              <button onClick={() => setShowCarrierModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Name <span className="text-slate-600">— Letters, numbers</span></label>
                <input type="text" value={cForm.name} onChange={e => setCForm({ ...cForm, name: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Host IP</label>
                  <input type="text" value={cForm.hostIP} onChange={e => setCForm({ ...cForm, hostIP: e.target.value })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Port</label>
                  <input type="number" value={cForm.port} onChange={e => setCForm({ ...cForm, port: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Can Limit</label>
                  <input type="number" value={cForm.canLimit} onChange={e => setCForm({ ...cForm, canLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Enable NAT</label>
                  <button onClick={() => setCForm({ ...cForm, enableNat: !cForm.enableNat })}
                    className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                      cForm.enableNat ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-white/5 border-white/10 text-slate-400'
                    }`}>
                    {cForm.enableNat ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Allowed Codecs</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CODEC_OPTIONS.map(codec => (
                    <button key={codec} onClick={() => toggleCarrierCodec(codec)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all ${
                        cForm.allowedCodecs.includes(codec) ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-300' : 'bg-white/5 border-white/10 text-slate-500'
                      }`}>
                      {codec}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveCarrier}
                className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                {editCarrier ? 'Update' : 'Save Now'}
              </button>
              <button onClick={() => setShowCarrierModal(false)}
                className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════ SIP User Modal ═══════ */}
      {showSipModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editSipUser ? 'Edit SIP User' : 'Add New SIP User'}</h3>
              <button onClick={() => setShowSipModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Username <span className="text-slate-600">— Letters, numbers</span></label>
                <input type="text" value={uForm.username} onChange={e => setUForm({ ...uForm, username: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
                <input type="password" value={uForm.password} onChange={e => setUForm({ ...uForm, password: e.target.value })}
                  placeholder={editSipUser ? 'Leave blank to keep current' : ''}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Caller ID</label>
                  <input type="text" value={uForm.callerID} onChange={e => setUForm({ ...uForm, callerID: e.target.value })}
                    placeholder='e.g. "User" <1001>'
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Port</label>
                  <input type="number" value={uForm.port} onChange={e => setUForm({ ...uForm, port: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Can Limit</label>
                  <input type="number" value={uForm.canLimit} onChange={e => setUForm({ ...uForm, canLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Registrar</label>
                  <input type="text" value={uForm.registrar} onChange={e => setUForm({ ...uForm, registrar: e.target.value })}
                    placeholder="Auto-assigned if empty"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Allowed Codecs</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CODEC_OPTIONS.map(codec => (
                    <button key={codec} onClick={() => toggleSipCodec(codec)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all ${
                        uForm.allowedCodecs.includes(codec) ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-300' : 'bg-white/5 border-white/10 text-slate-500'
                      }`}>
                      {codec}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveSipUser}
                className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                {editSipUser ? 'Update' : 'Save Now'}
              </button>
              <button onClick={() => setShowSipModal(false)}
                className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
