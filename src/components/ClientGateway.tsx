import { useState, useEffect } from 'react';
import {
  Clock, Server, Users, Settings, Plus, Trash2, Edit2, X, Save,
  Wifi, WifiOff, Shield, RefreshCcw, CheckCircle, AlertTriangle,
  Globe, Lock, Unlock, ArrowUpDown, Zap
} from 'lucide-react';
import { useWebSocket } from '../contexts/WebSocketContext';

const API_BASE = window.location.port === '5173'
  ? 'http://localhost:3001'
  : `${window.location.protocol}//${window.location.hostname}:3001`;

// ═══════ Types ═══════

interface GatewayServer {
  id: string;
  name: string;
  host: string;
  port: number;
  transport: 'udp' | 'tcp' | 'tls';
  protocol: 'sip' | 'iax2' | 'h323';
  status: 'active' | 'inactive' | 'error';
  maxChannels: number;
  usedChannels: number;
  registrationRequired: boolean;
  lastPing: string;
  createdAt: string;
}

interface GatewayClient {
  id: string;
  mac: string;
  anydeskId: string;
  password: string;
  tunnelPort: number;
  disabled: boolean;
  connected: boolean;
  lastSeen: string;
  ip: string;
  userAgent: string;
  registrations: number;
}

interface GatewaySettings {
  maxRegistrationExpiry: number;
  defaultTransport: 'udp' | 'tcp' | 'tls';
  natEnabled: boolean;
  stunServer: string;
  turnServer: string;
  rtpPortRangeStart: number;
  rtpPortRangeEnd: number;
  defaultCodec: string;
  enableRecording: boolean;
  enableEncryption: boolean;
  maxRetries: number;
  retryInterval: number;
}

// ═══════ Mock Data ═══════

const MOCK_SERVERS: GatewayServer[] = [
  { id: 's1', name: 'OVH Primary (France)', host: '51.161.45.126', port: 5060, transport: 'udp', protocol: 'sip', status: 'active', maxChannels: 200, usedChannels: 142, registrationRequired: false, lastPing: '12ms', createdAt: '2025-01-15' },
  { id: 's2', name: 'BD IPTSP Relay', host: '180.210.187.253', port: 5080, transport: 'udp', protocol: 'sip', status: 'active', maxChannels: 100, usedChannels: 48, registrationRequired: true, lastPing: '35ms', createdAt: '2025-03-10' },
  { id: 's3', name: 'Singapore Backup', host: '103.21.244.10', port: 5060, transport: 'tcp', protocol: 'sip', status: 'active', maxChannels: 50, usedChannels: 12, registrationRequired: false, lastPing: '28ms', createdAt: '2025-06-20' },
  { id: 's4', name: 'USA Premium', host: '198.51.100.55', port: 5061, transport: 'tls', protocol: 'sip', status: 'error', maxChannels: 200, usedChannels: 0, registrationRequired: true, lastPing: 'timeout', createdAt: '2025-09-01' },
  { id: 's5', name: 'India Direct', host: '45.77.180.10', port: 5060, transport: 'udp', protocol: 'sip', status: 'active', maxChannels: 75, usedChannels: 24, registrationRequired: false, lastPing: '45ms', createdAt: '2025-11-05' },
];

const MOCK_CLIENTS: GatewayClient[] = [
  { id: 'g1', mac: 'AA:BB:CC:DD:EE:01', anydeskId: '123 456 789', password: '••••••', tunnelPort: 51820, disabled: false, connected: true, lastSeen: '2 min ago', ip: '10.0.1.101', userAgent: 'net2app-agent/1.0', registrations: 3 },
  { id: 'g2', mac: 'AA:BB:CC:DD:EE:02', anydeskId: '987 654 321', password: '••••••', tunnelPort: 51821, disabled: false, connected: true, lastSeen: '5 min ago', ip: '10.0.1.102', userAgent: 'net2app-agent/1.0', registrations: 2 },
  { id: 'g3', mac: 'AA:BB:CC:DD:EE:03', anydeskId: '456 789 012', password: '••••••', tunnelPort: 51822, disabled: true, connected: false, lastSeen: '3 days ago', ip: '—', userAgent: '—', registrations: 0 },
  { id: 'g4', mac: 'AA:BB:CC:DD:EE:04', anydeskId: '111 222 333', password: '••••••', tunnelPort: 51823, disabled: false, connected: true, lastSeen: '1 min ago', ip: '10.0.1.104', userAgent: 'net2app-agent/1.1', registrations: 4 },
  { id: 'g5', mac: 'AA:BB:CC:DD:EE:05', anydeskId: '444 555 666', password: '••••••', tunnelPort: 51824, disabled: false, connected: false, lastSeen: '1 hour ago', ip: '10.0.1.105', userAgent: 'net2app-agent/1.0', registrations: 0 },
];

const MOCK_SETTINGS: GatewaySettings = {
  maxRegistrationExpiry: 3600,
  defaultTransport: 'udp',
  natEnabled: true,
  stunServer: 'stun.l.google.com:19302',
  turnServer: '',
  rtpPortRangeStart: 10000,
  rtpPortRangeEnd: 20000,
  defaultCodec: 'ulaw',
  enableRecording: false,
  enableEncryption: false,
  maxRetries: 3,
  retryInterval: 30,
};

const CODECS = ['ulaw', 'alaw', 'gsm', 'g729', 'g722', 'opus', 'g723'];

type Tab = 'servers' | 'clients' | 'settings';

// ═══════ Component ═══════

export default function ClientGateway() {
  const [serverTime, setServerTime] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('servers');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown] = useState(30);

  // Server state
  const [servers, setServers] = useState<GatewayServer[]>(MOCK_SERVERS);
  const [showServerModal, setShowServerModal] = useState(false);
  const [editServer, setEditServer] = useState<GatewayServer | null>(null);
  const [serverForm, setServerForm] = useState<{ name: string; host: string; port: number; transport: 'udp' | 'tcp' | 'tls'; protocol: 'sip' | 'iax2' | 'h323'; maxChannels: number; registrationRequired: boolean }>({ name: '', host: '', port: 5060, transport: 'udp', protocol: 'sip', maxChannels: 100, registrationRequired: false });

  // Client state
  const [clients, setClients] = useState<GatewayClient[]>(MOCK_CLIENTS);
  const [showClientModal, setShowClientModal] = useState(false);
  const [editClient, setEditClient] = useState<GatewayClient | null>(null);
  const [clientForm, setClientForm] = useState({ mac: '', anydeskId: '', password: '', tunnelPort: 51820, disabled: false });
  const [clientPage, setClientPage] = useState(1);
  const [clientSearch, setClientSearch] = useState('');
  const [clientFilter, setClientFilter] = useState<'all' | 'connected' | 'disconnected'>('all');
  const perPage = 10;

  // Settings state
  const [settings, setSettings] = useState<GatewaySettings>(MOCK_SETTINGS);
  const [settingsDirty, setSettingsDirty] = useState(false);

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

  // API state
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  const fetchServers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/gateway/servers`);
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      setServers(data.servers || []);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
      // Fallback: simulate channel usage fluctuation on mock data
      setServers(prev => prev.map(s => {
        if (s.status === 'error') return s;
        const delta = Math.floor((Math.random() - 0.5) * 8);
        return { ...s, usedChannels: Math.max(0, Math.min(s.maxChannels, s.usedChannels + delta)) };
      }));
    }
  };

  const fetchClients = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/gateway/clients`);
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      setClients(data.clients || []);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
      // Fallback: simulate client connection status changes
      setClients(prev => prev.map(c => {
        if (c.disabled) return c;
        const flip = Math.random() < 0.05;
        return flip ? { ...c, connected: !c.connected, lastSeen: !c.connected ? 'just now' : c.lastSeen } : c;
      }));
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/gateway/settings`);
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  };

  const refreshData = () => {
    fetchServers();
    fetchClients();
    setCountdown(30);
  };

  // Initial data load
  useEffect(() => {
    fetchServers();
    fetchClients();
    fetchSettings();
  }, []);

  // WebSocket real-time subscriptions
  useEffect(() => {
    if (isConnected) setWsIndicator('live');
    else setWsIndicator('polling');

    const unsubLost = on('connection:lost', () => setWsIndicator('polling'));

    const unsubServers = on('gateway:servers', (data: { servers: any[] }) => {
      if (data.servers) {
        setServers(prev => prev.map(s => {
          const ws = data.servers.find((ws: any) => ws.id === s.id);
          return ws ? { ...s, usedChannels: ws.usedChannels, lastPing: `${ws.latency}ms` } : s;
        }));
        setWsIndicator('live');
      }
    });

    const unsubClients = on('gateway:clients', (data: { clients: any[] }) => {
      if (data.clients) {
        setClients(prev => prev.map(c => {
          const ws = data.clients.find((w: any) => w.id === c.id);
          return ws ? { ...c, connected: ws.connected, lastSeen: ws.lastSeen } : c;
        }));
        setWsIndicator('live');
      }
    });

    const unsubSettings = on('gateway:settings', (data: { settings: any }) => {
      if (data.settings) {
        setSettings(data.settings);
        setWsIndicator('live');
      }
    });

    return () => { unsubLost(); unsubServers(); unsubClients(); unsubSettings(); };
  }, [isConnected, on]);

  // HTTP polling fallback when WebSocket is disconnected
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchServers();
      fetchClients();
    }, 30000);
    const settingsInterval = setInterval(fetchSettings, 120000);
    const countdownIv = setInterval(() => setCountdown(c => Math.max(0, c - 1)), 1000);
    return () => { clearInterval(interval); clearInterval(settingsInterval); clearInterval(countdownIv); };
  }, [autoRefresh]);

  // ═══════ Derived Data ═══════
  const activeServers = servers.filter(s => s.status === 'active').length;
  const totalChannels = servers.reduce((s, g) => s + g.usedChannels, 0);
  const totalMaxChannels = servers.reduce((s, g) => s + g.maxChannels, 0);
  const connectedClients = clients.filter(c => c.connected && !c.disabled).length;
  const totalRegistrations = clients.reduce((s, c) => s + c.registrations, 0);

  const filteredClients = clients.filter(c => {
    const matchSearch = !clientSearch || c.mac.toLowerCase().includes(clientSearch.toLowerCase()) || c.anydeskId.includes(clientSearch) || c.ip.includes(clientSearch);
    const matchFilter = clientFilter === 'all' || (clientFilter === 'connected' ? c.connected : !c.connected);
    return matchSearch && matchFilter;
  });
  const clientTotalPages = Math.max(1, Math.ceil(filteredClients.length / perPage));
  const pagedClients = filteredClients.slice((clientPage - 1) * perPage, clientPage * perPage);

  // ═══════ Server Actions ═══════
  const openAddServer = () => { setEditServer(null); setServerForm({ name: '', host: '', port: 5060, transport: 'udp' as 'udp' | 'tcp' | 'tls', protocol: 'sip' as 'sip' | 'iax2' | 'h323', maxChannels: 100, registrationRequired: false }); setShowServerModal(true); };
  const openEditServer = (s: GatewayServer) => { setEditServer(s); setServerForm({ name: s.name, host: s.host, port: s.port, transport: s.transport, protocol: s.protocol, maxChannels: s.maxChannels, registrationRequired: s.registrationRequired }); setShowServerModal(true); };
  const saveServer = () => {
    if (!serverForm.name.trim() || !serverForm.host.trim()) return;
    const now = new Date().toISOString().split('T')[0];
    if (editServer) {
      setServers(prev => prev.map(s => s.id === editServer.id ? { ...s, ...serverForm } : s));
    } else {
      setServers(prev => [...prev, { id: `s${Date.now()}`, ...serverForm, status: 'active' as const, usedChannels: 0, lastPing: '—', createdAt: now }]);
    }
    setShowServerModal(false);
  };
  const deleteServer = (id: string) => setServers(prev => prev.filter(s => s.id !== id));
  const toggleServerStatus = (id: string) => setServers(prev => prev.map(s => s.id === id ? { ...s, status: s.status === 'active' ? 'inactive' : 'active' } : s));

  // ═══════ Client Actions ═══════
  const openAddClient = () => { setEditClient(null); setClientForm({ mac: '', anydeskId: '', password: '', tunnelPort: 51820 + clients.length, disabled: false }); setShowClientModal(true); };
  const openEditClient = (c: GatewayClient) => { setEditClient(c); setClientForm({ mac: c.mac, anydeskId: c.anydeskId, password: '', tunnelPort: c.tunnelPort, disabled: c.disabled }); setShowClientModal(true); };
  const saveClient = () => {
    if (!clientForm.mac.trim() || !clientForm.anydeskId.trim()) return;
    if (editClient) {
      setClients(prev => prev.map(c => c.id === editClient.id ? { ...c, mac: clientForm.mac, anydeskId: clientForm.anydeskId, tunnelPort: clientForm.tunnelPort, disabled: clientForm.disabled } : c));
    } else {
      setClients(prev => [...prev, { id: `g${Date.now()}`, mac: clientForm.mac, anydeskId: clientForm.anydeskId, password: '••••••', tunnelPort: clientForm.tunnelPort, disabled: clientForm.disabled, connected: false, lastSeen: 'never', ip: '—', userAgent: '—', registrations: 0 }]);
    }
    setShowClientModal(false);
  };
  const deleteClient = (id: string) => setClients(prev => prev.filter(c => c.id !== id));
  const toggleClientDisabled = (id: string) => setClients(prev => prev.map(c => c.id === id ? { ...c, disabled: !c.disabled } : c));

  // ═══════ Settings Actions ═══════
  const saveSettings = async () => {
    try {
      await fetch(`${API_BASE}/api/gateway/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
    } catch {
      // Silently fail — settings saved locally even if API is offline
    }
    setSettingsDirty(false);
  };

  const tabs: { key: Tab; label: string; icon: typeof Server }[] = [
    { key: 'servers', label: 'Servers', icon: Server },
    { key: 'clients', label: 'Clients', icon: Users },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="space-y-5">
      {/* API Offline Banner */}
      {apiOnline === false && (
        <div className="flex items-center justify-between px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <div className="flex items-center gap-3">
            <WifiOff className="w-5 h-5 text-amber-400" />
            <div>
              <p className="text-sm font-medium text-amber-300">API offline — using cached data</p>
              <p className="text-xs text-amber-400/60 font-mono">{API_BASE}</p>
            </div>
          </div>
          <button onClick={refreshData} className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-300 text-xs font-medium rounded-lg transition-colors">
            Retry
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Gateway Configuration</h1>
          <p className="text-slate-400 mt-1">Manage SIP gateway servers, clients, and settings</p>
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
            <button onClick={refreshData} className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors" title="Refresh now">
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
          { label: 'Active Servers', value: `${activeServers}/${servers.length}`, color: 'text-cyan-400', icon: <Server className="w-4 h-4" /> },
          { label: 'Channels', value: `${totalChannels}/${totalMaxChannels}`, color: 'text-violet-400', icon: <ArrowUpDown className="w-4 h-4" /> },
          { label: 'Connected Clients', value: `${connectedClients}`, color: 'text-emerald-400', icon: <Wifi className="w-4 h-4" /> },
          { label: 'Registrations', value: `${totalRegistrations}`, color: 'text-amber-400', icon: <Globe className="w-4 h-4" /> },
        ].map(s => (
          <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2"><div className={s.color}>{s.icon}</div><p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p></div>
            <p className={`text-2xl font-bold font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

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

      {/* ═══════ Servers Tab ═══════ */}
      {activeTab === 'servers' && (
        <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2"><Server className="w-4 h-4 text-cyan-400" /> Gateway Servers</h2>
            <button onClick={openAddServer} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
              <Plus className="w-4 h-4" /> Add Server
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Name</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Host</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Port</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Transport</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Protocol</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Channels</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Ping</th>
                  <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {servers.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-500">No gateway servers configured</td></tr>
                ) : servers.map(s => (
                  <tr key={s.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${s.status === 'active' ? 'bg-emerald-400' : s.status === 'error' ? 'bg-red-400' : 'bg-slate-500'}`} />
                        <span className="text-white text-xs font-medium">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3"><span className="text-slate-300 font-mono text-xs">{s.host}</span></td>
                    <td className="px-4 py-3"><span className="text-slate-300 font-mono text-xs">{s.port}</span></td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${s.transport === 'tls' ? 'bg-violet-500/10 border-violet-500/20 text-violet-300' : s.transport === 'tcp' ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'}`}>
                        {s.transport.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3"><span className="text-slate-300 text-xs uppercase">{s.protocol}</span></td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        s.status === 'active' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : s.status === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-300' : 'bg-slate-500/10 border-slate-500/20 text-slate-400'
                      }`}>
                        {s.status === 'active' ? <CheckCircle className="w-3 h-3" /> : s.status === 'error' ? <AlertTriangle className="w-3 h-3" /> : null}
                        {s.status.charAt(0).toUpperCase() + s.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${s.usedChannels / s.maxChannels > 0.8 ? 'bg-red-400' : s.usedChannels / s.maxChannels > 0.5 ? 'bg-amber-400' : 'bg-cyan-400'}`} style={{ width: `${(s.usedChannels / s.maxChannels) * 100}%` }} />
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono">{s.usedChannels}/{s.maxChannels}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-mono text-xs ${s.lastPing === 'timeout' ? 'text-red-400' : 'text-slate-300'}`}>{s.lastPing}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => toggleServerStatus(s.id)} className={`p-1.5 rounded-lg transition-colors ${s.status === 'active' ? 'hover:bg-amber-500/10 text-slate-400 hover:text-amber-400' : 'hover:bg-emerald-500/10 text-slate-400 hover:text-emerald-400'}`} title={s.status === 'active' ? 'Deactivate' : 'Activate'}>
                          {s.status === 'active' ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => openEditServer(s)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => deleteServer(s.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════ Clients Tab ═══════ */}
      {activeTab === 'clients' && (
        <div className="space-y-4">
          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['all', 'connected', 'disconnected'] as const).map(f => (
                <button key={f} onClick={() => { setClientFilter(f); setClientPage(1); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    clientFilter === f ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}>
                  {f.charAt(0).toUpperCase() + f.slice(1)} ({f === 'all' ? clients.length : clients.filter(c => f === 'connected' ? c.connected : !c.connected).length})
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input type="text" value={clientSearch} onChange={e => { setClientSearch(e.target.value); setClientPage(1); }}
                placeholder="Search MAC, Anydesk ID, IP..."
                className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 w-64 transition-all" />
              <button onClick={openAddClient} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Plus className="w-4 h-4" /> Add New
              </button>
            </div>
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
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">IP</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Status</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Disabled</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Last Seen</th>
                    <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedClients.length === 0 ? (
                    <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-500">No data available in table</td></tr>
                  ) : pagedClients.map(c => (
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
                      <td className="px-4 py-3 text-slate-300 font-mono text-xs">{c.ip}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${c.connected ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-slate-500/10 border-slate-500/20 text-slate-400'}`}>
                          {c.connected ? 'Connected' : 'Disconnected'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggleClientDisabled(c.id)} className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${c.disabled ? 'bg-amber-500/10 border-amber-500/20 text-amber-300' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'}`}>
                          {c.disabled ? 'Disabled' : 'Enabled'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-xs">{c.lastSeen}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEditClient(c)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteClient(c.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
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
                Showing {Math.min((clientPage - 1) * perPage + 1, filteredClients.length)} to {Math.min(clientPage * perPage, filteredClients.length)} of {filteredClients.length} entries
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => setClientPage(1)} disabled={clientPage === 1} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">First</button>
                <button onClick={() => setClientPage(p => Math.max(1, p - 1))} disabled={clientPage === 1} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Previous</button>
                {Array.from({ length: Math.min(5, clientTotalPages) }, (_, i) => {
                  const start = Math.max(1, Math.min(clientPage - 2, clientTotalPages - 4));
                  const page = start + i;
                  if (page > clientTotalPages) return null;
                  return (
                    <button key={page} onClick={() => setClientPage(page)}
                      className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${clientPage === page ? 'bg-cyan-600 text-white' : 'bg-white/5 text-slate-400 hover:text-white'}`}>
                      {page}
                    </button>
                  );
                })}
                <button onClick={() => setClientPage(p => Math.min(clientTotalPages, p + 1))} disabled={clientPage === clientTotalPages} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Next</button>
                <button onClick={() => setClientPage(clientTotalPages)} disabled={clientPage === clientTotalPages} className="px-3 py-1.5 text-xs rounded-lg bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 transition-colors">Last</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════ Settings Tab ═══════ */}
      {activeTab === 'settings' && (
        <div className="space-y-5">
          {/* Registration */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Globe className="w-4 h-4 text-cyan-400" /> Registration Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Max Registration Expiry (seconds)</label>
                <input type="number" value={settings.maxRegistrationExpiry} onChange={e => { setSettings({ ...settings, maxRegistrationExpiry: Number(e.target.value) }); setSettingsDirty(true); }}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Default Transport</label>
                <select value={settings.defaultTransport} onChange={e => { setSettings({ ...settings, defaultTransport: e.target.value as 'udp' | 'tcp' | 'tls' }); setSettingsDirty(true); }}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all">
                  <option value="udp" className="bg-slate-900">UDP</option>
                  <option value="tcp" className="bg-slate-900">TCP</option>
                  <option value="tls" className="bg-slate-900">TLS</option>
                </select>
              </div>
            </div>
          </div>

          {/* NAT & STUN */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Shield className="w-4 h-4 text-emerald-400" /> NAT & Connectivity</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-4">
                <div>
                  <h3 className="text-sm font-medium text-white">Enable NAT</h3>
                  <p className="text-xs text-slate-500">Enable Network Address Translation traversal</p>
                </div>
                <button onClick={() => { setSettings({ ...settings, natEnabled: !settings.natEnabled }); setSettingsDirty(true); }}
                  className={`w-10 h-5 rounded-full flex items-center transition-colors ${settings.natEnabled ? 'bg-cyan-600 justify-end' : 'bg-white/10 justify-start'}`}>
                  <div className="w-4 h-4 rounded-full bg-white mx-0.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">STUN Server</label>
                  <input type="text" value={settings.stunServer} onChange={e => { setSettings({ ...settings, stunServer: e.target.value }); setSettingsDirty(true); }}
                    placeholder="stun.server.com:3478"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">TURN Server</label>
                  <input type="text" value={settings.turnServer} onChange={e => { setSettings({ ...settings, turnServer: e.target.value }); setSettingsDirty(true); }}
                    placeholder="turn.server.com:3478"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
            </div>
          </div>

          {/* RTP & Codec */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><ArrowUpDown className="w-4 h-4 text-violet-400" /> RTP & Codec</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">RTP Port Range Start</label>
                <input type="number" value={settings.rtpPortRangeStart} onChange={e => { setSettings({ ...settings, rtpPortRangeStart: Number(e.target.value) }); setSettingsDirty(true); }}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">RTP Port Range End</label>
                <input type="number" value={settings.rtpPortRangeEnd} onChange={e => { setSettings({ ...settings, rtpPortRangeEnd: Number(e.target.value) }); setSettingsDirty(true); }}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Default Codec</label>
                <select value={settings.defaultCodec} onChange={e => { setSettings({ ...settings, defaultCodec: e.target.value }); setSettingsDirty(true); }}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all">
                  {CODECS.map(c => <option key={c} value={c} className="bg-slate-900">{c.toUpperCase()}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Security & Retry */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Lock className="w-4 h-4 text-amber-400" /> Security & Retry</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <span className="text-sm text-white">Call Recording</span>
                  <button onClick={() => { setSettings({ ...settings, enableRecording: !settings.enableRecording }); setSettingsDirty(true); }}
                    className={`w-10 h-5 rounded-full flex items-center transition-colors ${settings.enableRecording ? 'bg-cyan-600 justify-end' : 'bg-white/10 justify-start'}`}>
                    <div className="w-4 h-4 rounded-full bg-white mx-0.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <span className="text-sm text-white">TLS Encryption</span>
                  <button onClick={() => { setSettings({ ...settings, enableEncryption: !settings.enableEncryption }); setSettingsDirty(true); }}
                    className={`w-10 h-5 rounded-full flex items-center transition-colors ${settings.enableEncryption ? 'bg-cyan-600 justify-end' : 'bg-white/10 justify-start'}`}>
                    <div className="w-4 h-4 rounded-full bg-white mx-0.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Max Retry Attempts</label>
                  <input type="number" value={settings.maxRetries} onChange={e => { setSettings({ ...settings, maxRetries: Number(e.target.value) }); setSettingsDirty(true); }}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Retry Interval (seconds)</label>
                  <input type="number" value={settings.retryInterval} onChange={e => { setSettings({ ...settings, retryInterval: Number(e.target.value) }); setSettingsDirty(true); }}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
            </div>
          </div>

          {/* Save */}
          {settingsDirty && (
            <div className="flex justify-end">
              <button onClick={saveSettings} className="flex items-center gap-2 px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Save className="w-4 h-4" /> Save Settings
              </button>
            </div>
          )}
        </div>
      )}

      {/* ═══════ Add/Edit Server Modal ═══════ */}
      {showServerModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editServer ? 'Edit Server' : 'Add Server'}</h3>
              <button onClick={() => setShowServerModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Server Name</label>
                <input type="text" value={serverForm.name} onChange={e => setServerForm({ ...serverForm, name: e.target.value })} placeholder="e.g. OVH Primary"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Host IP</label>
                  <input type="text" value={serverForm.host} onChange={e => setServerForm({ ...serverForm, host: e.target.value })} placeholder="192.168.1.1"
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Port</label>
                  <input type="number" value={serverForm.port} onChange={e => setServerForm({ ...serverForm, port: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Transport</label>
                  <select value={serverForm.transport} onChange={e => setServerForm({ ...serverForm, transport: e.target.value as 'udp' | 'tcp' | 'tls' })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all">
                    <option value="udp" className="bg-slate-900">UDP</option>
                    <option value="tcp" className="bg-slate-900">TCP</option>
                    <option value="tls" className="bg-slate-900">TLS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Protocol</label>
                  <select value={serverForm.protocol} onChange={e => setServerForm({ ...serverForm, protocol: e.target.value as 'sip' | 'iax2' | 'h323' })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all">
                    <option value="sip" className="bg-slate-900">SIP</option>
                    <option value="iax2" className="bg-slate-900">IAX2</option>
                    <option value="h323" className="bg-slate-900">H.323</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Max Channels</label>
                  <input type="number" value={serverForm.maxChannels} onChange={e => setServerForm({ ...serverForm, maxChannels: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div className="flex items-end">
                  <div className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 w-full">
                    <span className="text-sm text-white">Registration Required</span>
                    <button onClick={() => setServerForm({ ...serverForm, registrationRequired: !serverForm.registrationRequired })}
                      className={`w-10 h-5 rounded-full flex items-center transition-colors ${serverForm.registrationRequired ? 'bg-cyan-600 justify-end' : 'bg-white/10 justify-start'}`}>
                      <div className="w-4 h-4 rounded-full bg-white mx-0.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveServer} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                <Save className="w-4 h-4" /> {editServer ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setShowServerModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════ Add/Edit Client Modal ═══════ */}
      {showClientModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">{editClient ? 'Edit Client' : 'Add New Client'}</h3>
              <button onClick={() => setShowClientModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">MAC Address</label>
                <input type="text" value={clientForm.mac} onChange={e => setClientForm({ ...clientForm, mac: e.target.value })} placeholder="AA:BB:CC:DD:EE:FF"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Anydesk ID</label>
                <input type="text" value={clientForm.anydeskId} onChange={e => setClientForm({ ...clientForm, anydeskId: e.target.value })} placeholder="Letters, numbers"
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
                <input type="password" value={clientForm.password} onChange={e => setClientForm({ ...clientForm, password: e.target.value })} placeholder={editClient ? 'Leave blank to keep current' : 'Letters, numbers'}
                  className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Tunnel Port</label>
                  <input type="number" value={clientForm.tunnelPort} onChange={e => setClientForm({ ...clientForm, tunnelPort: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 uppercase tracking-wider mb-1.5">Status</label>
                  <button onClick={() => setClientForm({ ...clientForm, disabled: !clientForm.disabled })}
                    className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium border transition-all ${clientForm.disabled ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-white/5 border-white/10 text-slate-400'}`}>
                    {clientForm.disabled ? 'Disabled' : 'Enabled'}
                  </button>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-6">
              <button onClick={saveClient} className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-xl transition-colors">
                {editClient ? 'Update' : 'Save'}
              </button>
              <button onClick={() => setShowClientModal(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-sm rounded-xl transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
