import { useState, useEffect } from 'react';
import {
  Shield, Phone, Clock, Globe, Server,
  Save, Check, RefreshCw, RotateCw, Plus, Trash2,
  Wifi, Zap, AlertTriangle, X
} from 'lucide-react';

interface Gateway {
  id: string;
  name: string;
  host: string;
  port: number;
  protocol: 'UDP' | 'TCP' | 'TLS';
  transport: string;
  status: 'active' | 'inactive';
  maxChannels: number;
  priority: number;
}

const DEFAULT_GATEWAYS: Gateway[] = [
  { id: 'gw1', name: 'Bangladesh Primary', host: '103.144.158.1', port: 5060, protocol: 'UDP', transport: 'SIP/UDP', status: 'active', maxChannels: 30, priority: 1 },
  { id: 'gw2', name: 'Singapore Backup', host: '51.79.173.22', port: 5060, protocol: 'TCP', transport: 'SIP/TCP', status: 'active', maxChannels: 50, priority: 2 },
];

export default function ClientSipSettings() {
  const [saved, setSaved] = useState(false);
  const [serverTime, setServerTime] = useState('');
  const [showAddGw, setShowAddGw] = useState(false);
  const [gateways, setGateways] = useState<Gateway[]>(() => {
    try { return JSON.parse(localStorage.getItem('sip_gateways') || 'null') || DEFAULT_GATEWAYS; }
    catch { return DEFAULT_GATEWAYS; }
  });

  // SIP Settings
  const [sipPort, setSipPort] = useState(() => parseInt(localStorage.getItem('sip_port') || '5060'));
  const [sipFirewall, setSipFirewall] = useState(() => localStorage.getItem('sip_firewall') !== 'false');
  const [retryDial, setRetryDial] = useState(() => parseInt(localStorage.getItem('sip_retry') || '3'));
  const [earlyRing, setEarlyRing] = useState(() => localStorage.getItem('sip_early_ring') !== 'false');
  const [probing, setProbing] = useState(() => localStorage.getItem('sip_probing') !== 'false');
  const [dialTimeout, setDialTimeout] = useState(() => parseInt(localStorage.getItem('sip_timeout') || '30'));
  const [routeToSipUser, setRouteToSipUser] = useState(() => localStorage.getItem('sip_route') !== 'false');
  const [codecPriority, setCodecPriority] = useState(() => localStorage.getItem('sip_codec') || 'g711');
  const [registrationExpiry, setRegistrationExpiry] = useState(() => parseInt(localStorage.getItem('sip_reg_expiry') || '3600'));

  // New gateway form
  const [newGw, setNewGw] = useState({ name: '', host: '', port: 5060, protocol: 'UDP' as 'UDP' | 'TCP' | 'TLS', maxChannels: 30 });

  useEffect(() => {
    const tick = () => {
      setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const handleSave = () => {
    localStorage.setItem('sip_gateways', JSON.stringify(gateways));
    localStorage.setItem('sip_port', String(sipPort));
    localStorage.setItem('sip_firewall', String(sipFirewall));
    localStorage.setItem('sip_retry', String(retryDial));
    localStorage.setItem('sip_early_ring', String(earlyRing));
    localStorage.setItem('sip_probing', String(probing));
    localStorage.setItem('sip_timeout', String(dialTimeout));
    localStorage.setItem('sip_route', String(routeToSipUser));
    localStorage.setItem('sip_codec', codecPriority);
    localStorage.setItem('sip_reg_expiry', String(registrationExpiry));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const addGateway = () => {
    if (!newGw.name || !newGw.host) return;
    const gw: Gateway = {
      id: `gw-${Date.now()}`,
      name: newGw.name,
      host: newGw.host,
      port: newGw.port,
      protocol: newGw.protocol,
      transport: `SIP/${newGw.protocol}`,
      status: 'active',
      maxChannels: newGw.maxChannels,
      priority: gateways.length + 1,
    };
    setGateways([...gateways, gw]);
    setNewGw({ name: '', host: '', port: 5060, protocol: 'UDP', maxChannels: 30 });
    setShowAddGw(false);
  };

  const removeGateway = (id: string) => {
    if (!confirm('Remove this gateway?')) return;
    setGateways(gateways.filter(g => g.id !== id));
  };

  const toggleGateway = (id: string) => {
    setGateways(gateways.map(g => g.id === id ? { ...g, status: g.status === 'active' ? 'inactive' : 'active' } : g));
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">SIP Settings</h1>
          <p className="text-slate-400 mt-1">Configure your SIP trunk, gateways, and call settings</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">{serverTime}</span>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: <Save className="w-4 h-4" />, label: 'Save Settings', cls: 'bg-cyan-600/10 border-cyan-500/20 text-cyan-400 hover:bg-cyan-600/20', action: handleSave },
          { icon: <RefreshCw className="w-4 h-4" />, label: 'Reload', cls: 'bg-emerald-600/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-600/20', action: () => { handleSave(); } },
          { icon: <RotateCw className="w-4 h-4" />, label: 'Restart Server', cls: 'bg-amber-600/10 border-amber-500/20 text-amber-400 hover:bg-amber-600/20', action: () => { alert('Server restart requested. It may take a few minutes.'); } },
          { icon: <AlertTriangle className="w-4 h-4" />, label: 'Debug Console', cls: 'bg-red-600/10 border-red-500/20 text-red-400 hover:bg-red-600/20', action: () => { alert('Debug console coming soon.'); } },
        ].map(btn => (
          <button key={btn.label} onClick={btn.action}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 border rounded-xl text-sm transition-all ${btn.cls}`}>
            {btn.icon}
            {btn.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Settings */}
        <div className="lg:col-span-2 space-y-6">
          {/* SIP Port & Protocol */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
              <Globe className="w-5 h-5 text-cyan-400" /> SIP Port Configuration
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-sm text-slate-300 mb-1.5 block">SIP Port</label>
                <input type="number" value={sipPort} onChange={e => setSipPort(parseInt(e.target.value) || 5060)}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                <p className="text-[10px] text-slate-500 mt-1">Default: 5060</p>
              </div>
              <div>
                <label className="text-sm text-slate-300 mb-1.5 block">Registration Expiry</label>
                <input type="number" value={registrationExpiry} onChange={e => setRegistrationExpiry(parseInt(e.target.value) || 3600)}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                <p className="text-[10px] text-slate-500 mt-1">Seconds (default: 3600)</p>
              </div>
              <div>
                <label className="text-sm text-slate-300 mb-1.5 block">Codec Priority</label>
                <select value={codecPriority} onChange={e => setCodecPriority(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
                  <option value="g711" className="bg-slate-900">G.711 (Best Quality)</option>
                  <option value="g729" className="bg-slate-900">G.729 (Low Bandwidth)</option>
                  <option value="opus" className="bg-slate-900">Opus (Universal)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Firewall & SIP Settings */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
              <Shield className="w-5 h-5 text-cyan-400" /> SIP Firewall & Security
            </h3>
            <div className="space-y-4">
              {[
                { label: 'SIP Firewall', desc: 'Block unauthorized SIP requests', value: sipFirewall, set: setSipFirewall },
                { label: 'Route to SIP User', desc: 'Forward calls to registered SIP endpoints', value: routeToSipUser, set: setRouteToSipUser },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/5 rounded-xl">
                  <div>
                    <p className="text-sm font-medium text-white">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                  <button onClick={() => item.set(!item.value)}
                    className={`relative w-11 h-6 rounded-full transition-colors ${item.value ? 'bg-cyan-500' : 'bg-slate-700'}`}>
                    <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${item.value ? 'left-[22px]' : 'left-[2px]'}`} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Dial Settings */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
              <Phone className="w-5 h-5 text-cyan-400" /> Dial Settings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-slate-300 mb-1.5 block">Retry Dial Attempts</label>
                <div className="flex items-center gap-3">
                  <input type="range" min={0} max={10} value={retryDial} onChange={e => setRetryDial(parseInt(e.target.value))}
                    className="flex-1 accent-cyan-500" />
                  <span className="text-lg font-bold text-white font-mono w-8 text-right">{retryDial}</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">Number of retry attempts on failed calls</p>
              </div>
              <div>
                <label className="text-sm text-slate-300 mb-1.5 block">Dial Timeout (seconds)</label>
                <div className="flex items-center gap-3">
                  <input type="range" min={5} max={120} step={5} value={dialTimeout} onChange={e => setDialTimeout(parseInt(e.target.value))}
                    className="flex-1 accent-cyan-500" />
                  <span className="text-lg font-bold text-white font-mono w-12 text-right">{dialTimeout}s</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">How long to wait before hanging up</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              {[
                { label: 'Early Ring', desc: 'Ring before call is fully established', value: earlyRing, set: setEarlyRing },
                { label: 'SIP Probing', desc: 'Health-check gateways periodically', value: probing, set: setProbing },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/5 rounded-xl">
                  <div>
                    <p className="text-sm font-medium text-white">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                  <button onClick={() => item.set(!item.value)}
                    className={`relative w-11 h-6 rounded-full transition-colors ${item.value ? 'bg-cyan-500' : 'bg-slate-700'}`}>
                    <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${item.value ? 'left-[22px]' : 'left-[2px]'}`} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Gateway List */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <Server className="w-5 h-5 text-cyan-400" /> Gateway List
              </h3>
              <button onClick={() => setShowAddGw(true)}
                className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded-xl text-sm font-medium text-white transition-all">
                <Plus className="w-4 h-4" /> Add New
              </button>
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="px-3 py-2.5 text-left text-[11px] text-slate-400 uppercase tracking-wider">Name</th>
                    <th className="px-3 py-2.5 text-left text-[11px] text-slate-400 uppercase tracking-wider">Host</th>
                    <th className="px-3 py-2.5 text-left text-[11px] text-slate-400 uppercase tracking-wider">Port</th>
                    <th className="px-3 py-2.5 text-left text-[11px] text-slate-400 uppercase tracking-wider">Protocol</th>
                    <th className="px-3 py-2.5 text-left text-[11px] text-slate-400 uppercase tracking-wider">Channels</th>
                    <th className="px-3 py-2.5 text-left text-[11px] text-slate-400 uppercase tracking-wider">Status</th>
                    <th className="px-3 py-2.5 text-right text-[11px] text-slate-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {gateways.map(gw => (
                    <tr key={gw.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-3 py-3 text-white font-medium">{gw.name}</td>
                      <td className="px-3 py-3 text-slate-300 font-mono text-xs">{gw.host}</td>
                      <td className="px-3 py-3 text-slate-300 font-mono text-xs">{gw.port}</td>
                      <td className="px-3 py-3">
                        <span className="px-2 py-0.5 bg-white/5 rounded-md text-[11px] text-slate-300">{gw.protocol}</span>
                      </td>
                      <td className="px-3 py-3 text-slate-300 text-xs">{gw.maxChannels}</td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${gw.status === 'active' ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20' : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${gw.status === 'active' ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                          {gw.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => toggleGateway(gw.id)}
                            className={`px-2 py-1 rounded-lg text-[11px] transition-all ${gw.status === 'active' ? 'text-amber-400 hover:bg-amber-500/10' : 'text-emerald-400 hover:bg-emerald-500/10'}`}>
                            {gw.status === 'active' ? 'Disable' : 'Enable'}
                          </button>
                          <button onClick={() => removeGateway(gw.id)}
                            className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-all">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="sm:hidden space-y-3">
              {gateways.map(gw => (
                <div key={gw.id} className="bg-white/[0.03] border border-white/5 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-white">{gw.name}</p>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${gw.status === 'active' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-slate-500/10 text-slate-400'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${gw.status === 'active' ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                      {gw.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-mono">{gw.host}:{gw.port} ({gw.protocol})</p>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">{gw.maxChannels} channels</span>
                    <div className="flex gap-1">
                      <button onClick={() => toggleGateway(gw.id)}
                        className="px-2 py-1 rounded-lg text-[11px] text-cyan-400 hover:bg-cyan-500/10">
                        {gw.status === 'active' ? 'Disable' : 'Enable'}
                      </button>
                      <button onClick={() => removeGateway(gw.id)}
                        className="p-1 text-red-400 hover:bg-red-500/10 rounded-lg">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {gateways.length === 0 && (
              <div className="text-center py-8">
                <Server className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No gateways configured</p>
                <p className="text-xs text-slate-600 mt-1">Click "Add New" to add a SIP gateway</p>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Connection Status */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Wifi className="w-4 h-4 text-cyan-400" /> Connection Status
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">SIP Status</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                  <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                  Registered
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Active Gateways</span>
                <span className="text-xs text-white font-mono">{gateways.filter(g => g.status === 'active').length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Total Channels</span>
                <span className="text-xs text-white font-mono">{gateways.reduce((sum, g) => sum + g.maxChannels, 0)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Firewall</span>
                <span className={`text-xs ${sipFirewall ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {sipFirewall ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Summary */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" /> Settings Summary
            </h3>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'SIP Port', value: `${sipPort}` },
                { label: 'Codec', value: codecPriority.toUpperCase() },
                { label: 'Retry Dial', value: `${retryDial}x` },
                { label: 'Dial Timeout', value: `${dialTimeout}s` },
                { label: 'Early Ring', value: earlyRing ? 'On' : 'Off' },
                { label: 'Probing', value: probing ? 'On' : 'Off' },
                { label: 'Route to SIP', value: routeToSipUser ? 'On' : 'Off' },
                { label: 'Reg. Expiry', value: `${registrationExpiry}s` },
              ].map(item => (
                <div key={item.label} className="flex justify-between">
                  <span className="text-slate-400">{item.label}</span>
                  <span className="text-white font-mono">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Save Button */}
          <button onClick={handleSave}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-cyan-600 hover:bg-cyan-700 rounded-xl font-medium text-white transition-all shadow-lg shadow-cyan-500/25">
            {saved ? <><Check className="w-5 h-5" /> Saved!</> : <><Save className="w-5 h-5" /> Save All Settings</>}
          </button>
        </div>
      </div>

      {/* Add Gateway Modal */}
      {showAddGw && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-2xl border border-white/10 w-full max-w-lg">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-lg font-bold text-white">Add Gateway</h2>
              <button onClick={() => setShowAddGw(false)} className="p-2 hover:bg-white/10 rounded-lg transition-all">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-sm text-slate-300 mb-1.5 block">Gateway Name</label>
                <input type="text" value={newGw.name} onChange={e => setNewGw({ ...newGw, name: e.target.value })}
                  placeholder="e.g. Bangladesh Primary"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-slate-300 mb-1.5 block">Host / IP</label>
                  <input type="text" value={newGw.host} onChange={e => setNewGw({ ...newGw, host: e.target.value })}
                    placeholder="103.144.158.1"
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="text-sm text-slate-300 mb-1.5 block">Port</label>
                  <input type="number" value={newGw.port} onChange={e => setNewGw({ ...newGw, port: parseInt(e.target.value) || 5060 })}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-slate-300 mb-1.5 block">Protocol</label>
                  <select value={newGw.protocol} onChange={e => setNewGw({ ...newGw, protocol: e.target.value as 'UDP' | 'TCP' | 'TLS' })}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
                    <option value="UDP" className="bg-slate-900">UDP</option>
                    <option value="TCP" className="bg-slate-900">TCP</option>
                    <option value="TLS" className="bg-slate-900">TLS</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm text-slate-300 mb-1.5 block">Max Channels</label>
                  <input type="number" value={newGw.maxChannels} onChange={e => setNewGw({ ...newGw, maxChannels: parseInt(e.target.value) || 30 })}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button onClick={() => setShowAddGw(false)}
                  className="flex-1 px-6 py-2.5 bg-white/10 hover:bg-white/15 text-slate-300 rounded-xl transition-all">
                  Cancel
                </button>
                <button onClick={addGateway}
                  className="flex-1 px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-xl transition-all">
                  Add Gateway
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
