import { useState, useEffect } from 'react';
import {
  Clock, Zap, TrendingUp, Shield, AlertTriangle, Activity,
  Plus, Trash2, Edit2, X, Save, RotateCcw, Network, Wifi, WifiOff
} from 'lucide-react';

interface RoutingRule {
  id: string;
  name: string;
  pattern: string;
  carrier: string;
  priority: number;
  enabled: boolean;
  callsRouted: number;
  successRate: number;
}

interface CarrierHealth {
  id: string;
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  latency: number;
  jitter: number;
  packetLoss: number;
  asr: number;
  acd: number;
  channels: { used: number; total: number };
}

interface GatewayClient {
  id: string;
  mac: string;
  anydeskId: string;
  password: string;
  tunnelPort: number;
  disabled: boolean;
  connected: boolean;
}

const MOCK_RULES: RoutingRule[] = [
  { id: 'r1', name: 'Bangladesh Local', pattern: '880*', carrier: 'Bangladesh Primary', priority: 1, enabled: true, callsRouted: 1240, successRate: 98.2 },
  { id: 'r2', name: 'Singapore Backup', pattern: '880*', carrier: 'Singapore Backup', priority: 2, enabled: true, callsRouted: 320, successRate: 97.5 },
  { id: 'r3', name: 'India Direct', pattern: '91*', carrier: 'India Direct', priority: 1, enabled: true, callsRouted: 890, successRate: 99.1 },
  { id: 'r4', name: 'USA Premium', pattern: '1*', carrier: 'USA Premium', priority: 1, enabled: false, callsRouted: 0, successRate: 0 },
  { id: 'r5', name: 'International Default', pattern: '*', carrier: 'Singapore Backup', priority: 10, enabled: true, callsRouted: 450, successRate: 96.8 },
];

const MOCK_HEALTH: CarrierHealth[] = [
  { id: 'h1', name: 'Bangladesh Primary', status: 'healthy', latency: 12, jitter: 2, packetLoss: 0.1, asr: 98.2, acd: 185, channels: { used: 48, total: 100 } },
  { id: 'h2', name: 'Singapore Backup', status: 'healthy', latency: 28, jitter: 5, packetLoss: 0.3, asr: 97.5, acd: 142, channels: { used: 12, total: 50 } },
  { id: 'h3', name: 'USA Premium', status: 'down', latency: 0, jitter: 0, packetLoss: 100, asr: 0, acd: 0, channels: { used: 0, total: 200 } },
  { id: 'h4', name: 'India Direct', status: 'healthy', latency: 45, jitter: 8, packetLoss: 0.2, asr: 99.1, acd: 95, channels: { used: 24, total: 75 } },
];

const MOCK_GW_CLIENTS: GatewayClient[] = [
  { id: 'g1', mac: 'AA:BB:CC:DD:EE:01', anydeskId: '123 456 789', password: '••••••', tunnelPort: 51820, disabled: false, connected: true },
  { id: 'g2', mac: 'AA:BB:CC:DD:EE:02', anydeskId: '987 654 321', password: '••••••', tunnelPort: 51821, disabled: false, connected: true },
  { id: 'g3', mac: 'AA:BB:CC:DD:EE:03', anydeskId: '456 789 012', password: '••••••', tunnelPort: 51822, disabled: true, connected: false },
];

const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? `http://127.0.0.1:${window.location.port === '5173' ? '3001' : window.location.port}`
  : `https://${window.location.hostname}:3001`;

type Tab = 'routing' | 'health' | 'gateway';

export default function ClientOptimization() {
  const [serverTime, setServerTime] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('routing');
  const [rules, setRules] = useState<RoutingRule[]>(MOCK_RULES);
  const [health, setHealth] = useState<CarrierHealth[]>(MOCK_HEALTH);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [countdown, setCountdown] = useState(30);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [gwClients, setGwClients] = useState<GatewayClient[]>(MOCK_GW_CLIENTS);
  const [gwPage, setGwPage] = useState(1);
  const perPage = 10;

  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editRule, setEditRule] = useState<RoutingRule | null>(null);
  const [showGwModal, setShowGwModal] = useState(false);
  const [editGw, setEditGw] = useState<GatewayClient | null>(null);

  const [loadBalancing, setLoadBalancing] = useState(true);
  const [failoverRouting, setFailoverRouting] = useState(true);
  const [leastCostRouting, setLeastCostRouting] = useState(false);
  const [qualityBased, setQualityBased] = useState(true);

  const [ruleForm, setRuleForm] = useState({ name: '', pattern: '', carrier: 'Bangladesh Primary', priority: 1 });
  const [gwForm, setGwForm] = useState({ mac: '', anydeskId: '', password: '', tunnelPort: 51820, disabled: false });

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  // ── Fetch carrier health from API (fallback to mock) ──
  const fetchHealth = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/optimization/carriers`);
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setHealth(data.carriers);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
      // API unavailable — apply mock fluctuation as fallback
      setHealth(prev => prev.map(h => {
        if (h.status === 'down') {
          const comeBack = Math.random() < 0.1;
          return comeBack ? { ...h, status: 'degraded' as const, latency: Math.floor(Math.random() * 100 + 30), jitter: Math.floor(Math.random() * 15 + 3), packetLoss: parseFloat((Math.random() * 2).toFixed(1)), asr: parseFloat((90 + Math.random() * 8).toFixed(1)), acd: Math.floor(60 + Math.random() * 140), channels: { used: Math.floor(Math.random() * 5), total: h.channels.total } } : h;
        }
        const latencyDrift = (Math.random() - 0.5) * 6;
        const newLatency = Math.max(5, Math.round(h.latency + latencyDrift));
        const jitterDrift = (Math.random() - 0.5) * 2;
        const newJitter = Math.max(0, Math.round(h.jitter + jitterDrift));
        const newPacketLoss = Math.max(0, parseFloat((h.packetLoss + (Math.random() - 0.5) * 0.1).toFixed(1)));
        const channelDelta = Math.floor((Math.random() - 0.5) * 6);
        const newChannels = { used: Math.max(0, Math.min(h.channels.total, h.channels.used + channelDelta)), total: h.channels.total };
        const newStatus: 'healthy' | 'degraded' = newPacketLoss > 2 || newLatency > 80 ? 'degraded' : 'healthy';
        return { ...h, latency: newLatency, jitter: newJitter, packetLoss: newPacketLoss, channels: newChannels, status: newStatus };
      }));
    }
    setLastRefresh(new Date());
    setCountdown(30);
  };

  // ── Fetch routing rules from API (fallback to mock) ──
  const fetchRules = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/optimization/rules`);
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setRules(data.rules);
      setApiOnline(true);
    } catch {
      // API unavailable — keep current rules as-is
      setApiOnline(false);
    }
  };

  // ── Initial data load + auto-refresh every 30 seconds ──
  useEffect(() => {
    fetchHealth();
    fetchRules();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const healthInterval = setInterval(fetchHealth, 30000);
    const rulesInterval = setInterval(fetchRules, 60000);
    const countdownInterval = setInterval(() => setCountdown(c => Math.max(0, c - 1)), 1000);
    return () => { clearInterval(healthInterval); clearInterval(rulesInterval); clearInterval(countdownInterval); };
  }, [autoRefresh]);

  const totalCallsRouted = rules.reduce((s, r) => s + r.callsRouted, 0);
  const avgSuccessRate = rules.filter(r => r.callsRouted > 0).reduce((s, r) => s + r.successRate, 0) / rules.filter(r => r.callsRouted > 0).length || 0;
  const healthyCarriers = health.filter(h => h.status === 'healthy').length;
  const avgLatency = health.filter(h => h.status === 'healthy').reduce((s, h) => s + h.latency, 0) / healthyCarriers || 0;

  const gwTotalPages = Math.max(1, Math.ceil(gwClients.length / perPage));
  const gwPaged = gwClients.slice((gwPage - 1) * perPage, gwPage * perPage);

  // ── Rule Actions ──
  const openAddRule = () => { setEditRule(null); setRuleForm({ name: '', pattern: '', carrier: 'Bangladesh Primary', priority: 1 }); setShowRuleModal(true); };
  const openEditRule = (r: RoutingRule) => { setEditRule(r); setRuleForm({ name: r.name, pattern: r.pattern, carrier: r.carrier, priority: r.priority }); setShowRuleModal(true); };
  const saveRule = () => {
    if (!ruleForm.name.trim() || !ruleForm.pattern.trim()) return;
    if (editRule) {
      setRules(prev => prev.map(r => r.id === editRule.id ? { ...r, name: ruleForm.name, pattern: ruleForm.pattern, carrier: ruleForm.carrier, priority: ruleForm.priority } : r));
    } else {
      setRules(prev => [...prev, { id: `r${Date.now()}`, name: ruleForm.name, pattern: ruleForm.pattern, carrier: ruleForm.carrier, priority: ruleForm.priority, enabled: true, callsRouted: 0, successRate: 0 }]);
    }
    setShowRuleModal(false);
  };
  const deleteRule = (id: string) => setRules(prev => prev.filter(r => r.id !== id));
  const toggleRule = (id: string) => setRules(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));

  // ── Gateway Client Actions ──
  const openAddGw = () => { setEditGw(null); setGwForm({ mac: '', anydeskId: '', password: '', tunnelPort: 51820 + gwClients.length, disabled: false }); setShowGwModal(true); };
  const openEditGw = (c: GatewayClient) => { setEditGw(c); setGwForm({ mac: c.mac, anydeskId: c.anydeskId, password: '', tunnelPort: c.tunnelPort, disabled: c.disabled }); setShowGwModal(true); };
  const saveGwClient = () => {
    if (!gwForm.mac.trim() || !gwForm.anydeskId.trim()) return;
    if (editGw) {
      setGwClients(prev => prev.map(c => c.id === editGw.id ? { ...c, mac: gwForm.mac, anydeskId: gwForm.anydeskId, tunnelPort: gwForm.tunnelPort, disabled: gwForm.disabled } : c));
    } else {
      setGwClients(prev => [...prev, { id: `g${Date.now()}`, mac: gwForm.mac, anydeskId: gwForm.anydeskId, password: '••••••', tunnelPort: gwForm.tunnelPort, disabled: gwForm.disabled, connected: false }]);
    }
    setShowGwModal(false);
  };
  const deleteGwClient = (id: string) => setGwClients(prev => prev.filter(c => c.id !== id));
  const toggleGwDisabled = (id: string) => setGwClients(prev => prev.map(c => c.id === id ? { ...c, disabled: !c.disabled } : c));

  const carriers = ['Bangladesh Primary', 'Singapore Backup', 'USA Premium', 'India Direct'];

  const tabs: { key: Tab; label: string; icon: typeof Zap }[] = [
    { key: 'routing', label: 'Routing', icon: Zap },
    { key: 'health', label: 'Health', icon: Activity },
    { key: 'gateway', label: 'Gateway', icon: Network },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Optimization</h1>
          <p className="text-slate-400 mt-1">Carrier routing, health metrics, and gateway clients</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl">
            <div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
            <span className="text-[11px] text-slate-400">Auto-refresh {autoRefresh ? `in ${countdown}s` : 'off'}</span>
            <span className="text-[10px] text-slate-600">Updated {lastRefresh.toLocaleTimeString()}</span>
            <button onClick={() => setAutoRefresh(!autoRefresh)} className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${autoRefresh ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25' : 'bg-white/5 text-slate-500 hover:text-white'}`}>
              {autoRefresh ? 'ON' : 'OFF'}
            </button>
            <button onClick={fetchHealth} className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors" title="Refresh now">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
          </div>
        </div>
      </div>

      {/* API Offline Banner */}
      {apiOnline === false && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-amber-300 font-medium">API offline — using cached data</p>
            <p className="text-[11px] text-amber-400/60">Backend unreachable at {API_BASE}. Showing simulated metrics until connection is restored.</p>
          </div>
          <button onClick={() => { fetchHealth(); fetchRules(); }} className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-medium rounded-lg transition-colors">
            Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-white/5 border border-white/5 rounded-xl p-1">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === t.key ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}>
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* ═══════ Routing Tab ═══════ */}
      {activeTab === 'routing' && (
        <div className="space-y-5">
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Calls Routed', value: totalCallsRouted.toLocaleString(), color: 'text-cyan-400', icon: <TrendingUp className="w-4 h-4" /> },
              { label: 'Avg Success Rate', value: `${avgSuccessRate.toFixed(1)}%`, color: 'text-emerald-400', icon: <Activity className="w-4 h-4" /> },
              { label: 'Healthy Carriers', value: `${healthyCarriers}/${health.length}`, color: healthyCarriers === health.length ? 'text-emerald-400' : 'text-amber-400', icon: <Shield className="w-4 h-4" /> },
              { label: 'Avg Latency', value: `${avgLatency.toFixed(0)}ms`, color: avgLatency < 50 ? 'text-emerald-400' : 'text-amber-400', icon: <Zap className="w-4 h-4" /> },
            ].map(s => (
              <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2"><div className={s.color}>{s.icon}</div><p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p></div>
                <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Optimization Settings */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Zap className="w-4 h-4 text-amber-400" /> Optimization Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Load Balancing', desc: 'Distribute calls by weight', on: loadBalancing, toggle: () => setLoadBalancing(!loadBalancing) },
                { label: 'Failover Routing', desc: 'Auto-switch on failure', on: failoverRouting, toggle: () => setFailoverRouting(!failoverRouting) },
                { label: 'Least Cost Routing', desc: 'Cheapest carrier first', on: leastCostRouting, toggle: () => setLeastCostRouting(!leastCostRouting) },
                { label: 'Quality-Based Routing', desc: 'Route via best ASR/ACD', on: qualityBased, toggle: () => setQualityBased(!qualityBased) },
              ].map(s => (
                <div key={s.label} className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-medium text-white">{s.label}</h3>
                    <button onClick={s.toggle} className={`w-10 h-5 rounded-full flex items-center transition-colors ${s.on ? 'bg-cyan-600 justify-end' : 'bg-white/10 justify-start'}`}>
                      <div className="w-4 h-4 rounded-full bg-white mx-0.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Routing Rules */}
          <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2"><RotateCcw className="w-4 h-4 text-violet-400" /> Routing Rules</h2>
              <button onClick={openAddRule} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Plus className="w-4 h-4" /> Add Rule
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Rule Name</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Pattern</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Carrier</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Priority</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Calls Routed</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Success Rate</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.length === 0 ? (
                    <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">No routing rules configured</td></tr>
                  ) : rules.map(r => (
                    <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 text-white text-xs font-medium">{r.name}</td>
                      <td className="px-4 py-3"><span className="px-2 py-0.5 bg-violet-500/10 border border-violet-500/20 text-violet-300 rounded-md text-[11px] font-mono">{r.pattern}</span></td>
                      <td className="px-4 py-3 text-slate-300 text-xs">{r.carrier}</td>
                      <td className="px-4 py-3 text-white font-mono text-xs">{r.priority}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggleRule(r.id)} className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${r.enabled ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-slate-500/10 border-slate-500/20 text-slate-400'}`}>
                          {r.enabled ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-white font-mono text-xs">{r.callsRouted.toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <span className={`font-mono text-xs ${r.successRate >= 98 ? 'text-emerald-400' : r.successRate >= 95 ? 'text-amber-400' : r.successRate === 0 ? 'text-slate-500' : 'text-red-400'}`}>
                          {r.callsRouted > 0 ? `${r.successRate}%` : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEditRule(r)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteRule(r.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════ Health Tab ═══════ */}
      {activeTab === 'health' && (
        <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Activity className="w-4 h-4 text-cyan-400" /> Carrier Health</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Carrier</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Latency</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Jitter</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Packet Loss</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">ASR</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">ACD</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Channels</th>
                </tr>
              </thead>
              <tbody>
                {health.map(h => (
                  <tr key={h.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 text-white font-mono text-xs">{h.name}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        h.status === 'healthy' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : h.status === 'degraded' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-red-500/10 border-red-500/20 text-red-400'
                      }`}>
                        {h.status === 'down' && <AlertTriangle className="w-3 h-3" />}
                        {h.status.charAt(0).toUpperCase() + h.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-white font-mono text-xs">{h.status === 'down' ? '—' : `${h.latency}ms`}</td>
                    <td className="px-4 py-3 text-white font-mono text-xs">{h.status === 'down' ? '—' : `${h.jitter}ms`}</td>
                    <td className="px-4 py-3">
                      <span className={`font-mono text-xs ${h.packetLoss > 1 ? 'text-red-400' : h.packetLoss > 0.5 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {h.status === 'down' ? '—' : `${h.packetLoss}%`}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-white font-mono text-xs">{h.status === 'down' ? '—' : `${h.asr}%`}</td>
                    <td className="px-4 py-3 text-white font-mono text-xs">{h.status === 'down' ? '—' : `${h.acd}s`}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${h.channels.used / h.channels.total > 0.8 ? 'bg-red-400' : 'bg-cyan-400'}`} style={{ width: `${(h.channels.used / h.channels.total) * 100}%` }} />
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono">{h.channels.used}/{h.channels.total}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════ Gateway Tab ═══════ */}
      {activeTab === 'gateway' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Optimization Client List</h2>
            <button onClick={openAddGw} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
              <Plus className="w-4 h-4" /> Add New
            </button>
          </div>

          <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">MAC</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Anydesk ID</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Password</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Tunnel Port</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Disabled</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {gwPaged.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No data available in table</td></tr>
                  ) : gwPaged.map(c => (
                    <tr key={c.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {c.connected ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-slate-600" />}
                          <span className="text-white font-mono text-xs">{c.mac}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-white font-mono text-xs">{c.anydeskId}</td>
                      <td className="px-4 py-3 text-slate-500 font-mono text-xs">{c.password}</td>
                      <td className="px-4 py-3 text-slate-300 font-mono text-xs">{c.tunnelPort}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${c.connected ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-slate-500/10 border-slate-500/20 text-slate-400'}`}>
                          {c.connected ? 'Connected' : 'Disconnected'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggleGwDisabled(c.id)} className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${c.disabled ? 'bg-amber-500/10 border-amber-500/20 text-amber-300' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'}`}>
                          {c.disabled ? 'Disabled' : 'Enabled'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEditGw(c)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteGwClient(c.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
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
                Showing {Math.min((gwPage - 1) * perPage + 1, gwClients.length)} to {Math.min(gwPage * perPage, gwClients.length)} of {gwClients.length} entries
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => setGwPage(p => Math.max(1, p - 1))} disabled={gwPage === 1} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Previous</button>
                <button onClick={() => setGwPage(p => Math.min(gwTotalPages, p + 1))} disabled={gwPage === gwTotalPages} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Next</button>
                <button onClick={() => setGwPage(gwTotalPages)} disabled={gwPage === gwTotalPages} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Last</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════ Add/Edit Gateway Client Modal ═══════ */}
      {showGwModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editGw ? 'Edit Client' : 'Add New Client'}</h3>
              <button onClick={() => setShowGwModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">MAC Address</label>
                <input type="text" value={gwForm.mac} onChange={e => setGwForm({ ...gwForm, mac: e.target.value })} placeholder="AA:BB:CC:DD:EE:FF"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Anydesk ID</label>
                <input type="text" value={gwForm.anydeskId} onChange={e => setGwForm({ ...gwForm, anydeskId: e.target.value })} placeholder="Letters, numbers"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
                <input type="password" value={gwForm.password} onChange={e => setGwForm({ ...gwForm, password: e.target.value })} placeholder={editGw ? 'Leave blank to keep current' : 'Letters, numbers'}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Tunnel Port</label>
                  <input type="number" value={gwForm.tunnelPort} onChange={e => setGwForm({ ...gwForm, tunnelPort: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Disabled</label>
                  <button onClick={() => setGwForm({ ...gwForm, disabled: !gwForm.disabled })}
                    className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium border transition-all ${gwForm.disabled ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-white/5 border-white/10 text-slate-400'}`}>
                    {gwForm.disabled ? 'Disabled' : 'Enabled'}
                  </button>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveGwClient} className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                {editGw ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setShowGwModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════ Add/Edit Rule Modal ═══════ */}
      {showRuleModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editRule ? 'Edit Routing Rule' : 'Add Routing Rule'}</h3>
              <button onClick={() => setShowRuleModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Rule Name</label>
                <input type="text" value={ruleForm.name} onChange={e => setRuleForm({ ...ruleForm, name: e.target.value })} placeholder="e.g. Bangladesh Local"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Dial Pattern</label>
                <input type="text" value={ruleForm.pattern} onChange={e => setRuleForm({ ...ruleForm, pattern: e.target.value })} placeholder="e.g. 880* or 91* or *"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Carrier</label>
                <select value={ruleForm.carrier} onChange={e => setRuleForm({ ...ruleForm, carrier: e.target.value })}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all">
                  {carriers.map(c => <option key={c} value={c} className="bg-slate-900">{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Priority (lower = higher)</label>
                <input type="number" value={ruleForm.priority} onChange={e => setRuleForm({ ...ruleForm, priority: Number(e.target.value) })} min={1} max={100}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveRule} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Save className="w-4 h-4" /> {editRule ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setShowRuleModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
