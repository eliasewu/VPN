import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  Shield, Server, MessageSquare,
  User, DollarSign, CheckCircle2, Loader, Plus,
  MinusCircle, PlusCircle, Clock, Globe, Tag
} from 'lucide-react';

// ── Accent Colors ──
const ACCENT = {
  emerald: { bg: 'bg-emerald-600', bg10: 'bg-emerald-600/10', bdr30: 'border-emerald-500/30', text: 'text-emerald-400' },
  violet:  { bg: 'bg-violet-600',  bg10: 'bg-violet-600/10',  bdr30: 'border-violet-500/30',  text: 'text-violet-400' },
  cyan:    { bg: 'bg-cyan-600',    bg10: 'bg-cyan-600/10',    bdr30: 'border-cyan-500/30',    text: 'text-cyan-400' },
  amber:   { bg: 'bg-amber-600',   bg10: 'bg-amber-600/10',   bdr30: 'border-amber-500/30',   text: 'text-amber-400' },
} as const;

interface ServiceDef {
  id: string; name: string; tagline: string; icon: React.ReactNode;
  accent: keyof typeof ACCENT; priceLabel: string;
}

const SERVICES: ServiceDef[] = [
  { id: 'vpn',  name: 'VPN',         tagline: 'Secure encrypted tunnel',     icon: <Shield className="w-5 h-5" />,       accent: 'emerald', priceLabel: '$1.50/port/mo' },
  { id: 'vos',  name: 'VOS3000',     tagline: 'VoIP softswitch rental',      icon: <Server className="w-5 h-5" />,       accent: 'violet',  priceLabel: 'From $25/mo' },
  { id: 'sms',  name: 'Net2app Blast', tagline: 'Bulk SMS blast rental',      icon: <MessageSquare className="w-5 h-5" />, accent: 'cyan',   priceLabel: 'From $150/mo' },
  { id: 'pro',  name: 'Netapp Pro',  tagline: 'Premium SMS pro rental',     icon: <MessageSquare className="w-5 h-5" />, accent: 'amber',  priceLabel: 'From $199/mo' },
];

const REGIONS = [
  { id: 'ca', name: 'Canada',    flag: '\uD83C\uDDE8\uD83C\uDDE6', price: 0.05 },
  { id: 'sg', name: 'Singapore', flag: '\uD83C\uDDF8\uD83C\uDDEC', price: 0.04 },
  { id: 'us', name: 'USA',       flag: '\uD83C\uDDFA\uD83C\uDDF8', price: 0.06 },
  { id: 'de', name: 'Germany',   flag: '\uD83C\uDDE9\uD83C\uDDEA', price: 0.05 },
  { id: 'in', name: 'India',     flag: '\uD83C\uDDEE\uD83C\uDDF3', price: 0.03 },
  { id: 'nl', name: 'Netherlands', flag: '\uD83C\uDDF3\uD83C\uDDF1', price: 0.04 },
];

const VPN_PORTS = [
  { v: 16,  price: 24 }, { v: 32,  price: 48 },
  { v: 64,  price: 96 }, { v: 128, price: 192 },
  { v: 256, price: 384 },
];

const VOS_CC = [
  { v: 500,  price: 25 }, { v: 1000, price: 50 },
  { v: 5000, price: 99 }, { v: 10000, price: 179 },
];

const DEFAULT_SMS_CC = [
  { v: '5M',  price: 150 }, { v: '15M', price: 299 },
  { v: 'Unlimited', price: 400 },
];

const DEFAULT_PRO_CC = [
  { v: '5M',  price: 199 }, { v: '15M', price: 350 },
  { v: 'Unlimited', price: 450 },
];

const PUBLIC_TENANT_PROMOS_API = (tenantId: string) =>
  import.meta.env.DEV ? `http://127.0.0.1:3002/api/tenant-promotions/${tenantId}` : `/api/tenant-promotions/${tenantId}`;

const ORDERS_API = 'http://127.0.0.1:3002/api/orders';
const AUTH_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/auth' : '/api/auth';
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? `http://127.0.0.1:${window.location.port === '5173' ? '3001' : window.location.port}`
  : `https://${window.location.hostname}:3001`;

async function apiPost(url: string, body: Record<string, unknown>, token: string) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch { return null; }
}

export default function CreateServer() {
  const { user, addDeposit, token: authToken } = useAuth();
  const navigate = useNavigate();

  const [sel, setSel] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'placing' | 'placed'>('idle');
  const [done, setDone] = useState(false);
  const [serverTime, setServerTime] = useState(new Date().toUTCString().replace('GMT', 'UTC'));
  const [tenantPromos, setTenantPromos] = useState<any[]>([]);
  const [customPricingActive, setCustomPricingActive] = useState(false);

  // ── Build dynamic pricing arrays from tenant promotions ──
  const buildPricingFromPromos = (defaults: typeof DEFAULT_SMS_CC, service: 'blast' | 'pro') => {
    const tenantPromoMap = new Map(tenantPromos.filter(p => p.service === service).map(p => [p.volume, p.price]));
    return defaults.map(d => ({
      ...d,
      price: tenantPromoMap.get(d.v) ?? d.price,
      isCustom: tenantPromoMap.has(d.v),
    }));
  };
  const SMS_CC = buildPricingFromPromos(DEFAULT_SMS_CC, 'blast');
  const PRO_CC = buildPricingFromPromos(DEFAULT_PRO_CC, 'pro');
  const [availableIps, setAvailableIps] = useState<{ id: string; ip: string; label: string; type: string; portSip: number; portWg: number; status: string; maxTenants: number; currentTenants: number; region: string }[]>([]);
  const [selectedIp, setSelectedIp] = useState<string | null>(null);
  const [ipRequestStatus, setIpRequestStatus] = useState<'idle' | 'requesting' | 'requested'>('idle');

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  // Fetch available IPs on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/server-ips/available`)
      .then(res => res.json())
      .then(data => setAvailableIps(data.serverIps || []))
      .catch(() => {
        // Fallback mock data if API unavailable
        setAvailableIps([
          { id: 'ip1', ip: '51.161.45.126', label: 'OVH Main Server (France)', type: 'primary', portSip: 5080, portWg: 51820, status: 'active', maxTenants: 20, currentTenants: 3, region: 'Europe' },
          { id: 'ip2', ip: '103.51.128.9', label: 'BD Relay VPS (Bangladesh)', type: 'secondary', portSip: 5080, portWg: 51820, status: 'active', maxTenants: 10, currentTenants: 1, region: 'Asia' },
          { id: 'ip3', ip: '100.64.216.4', label: 'India SBC (Mumbai)', type: 'secondary', portSip: 5060, portWg: 51820, status: 'active', maxTenants: 15, currentTenants: 0, region: 'Asia' },
          { id: 'ip4', ip: '45.77.180.10', label: 'Singapore Edge', type: 'secondary', portSip: 5060, portWg: 51821, status: 'active', maxTenants: 10, currentTenants: 0, region: 'Asia' },
          { id: 'ip5', ip: '198.51.100.55', label: 'USA Backup (New York)', type: 'secondary', portSip: 5061, portWg: 51822, status: 'idle', maxTenants: 8, currentTenants: 0, region: 'North America' },
        ]);
      });
  }, []);

  const requestIp = async (ip: string) => {
    if (!user) return;
    setIpRequestStatus('requesting');
    try {
      const res = await fetch(`${API_BASE}/api/server-ips/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip, userEmail: user.email }),
      });
      const data = await res.json();
      if (data.requested) {
        setIpRequestStatus('requested');
        setSelectedIp(ip);
      }
    } catch {
      // Fallback: simulate request
      setIpRequestStatus('requested');
      setSelectedIp(ip);
    }
  };

  // Config
  const [region, setRegion] = useState('sg');
  const [vpnPorts, setVpnPorts] = useState(16);
  const [vpnInstall, setVpnInstall] = useState(false);
  const [vosCC, setVosCC] = useState(500);
  const [vosInstall, setVosInstall] = useState(false);
  const [smsCC, setSmsCC] = useState('5M');
  const [smsInstall, setSmsInstall] = useState(false);
  const [proCC, setProCC] = useState('5M');
  const [proInstall, setProInstall] = useState(false);
  const [codec, setCodec] = useState('all');
  const [protocol, setProtocol] = useState('smpp');

  const svc = SERVICES.find(s => s.id === sel);
  const ac = svc ? ACCENT[svc.accent] : null;
  const regionData = REGIONS.find(r => r.id === region);

  // ── Fetch tenant-specific promotions ──
  useEffect(() => {
    if (!user?.tenantId) return;
    fetch(PUBLIC_TENANT_PROMOS_API(user.tenantId))
      .then(r => r.json())
      .then(data => {
        if (data.success && data.promotions.length > 0) {
          setTenantPromos(data.promotions);
          setCustomPricingActive(true);
        }
      })
      .catch(() => {});
  }, [user?.tenantId]);

  // Pricing
  let monthly = 0;
  if (sel === 'vpn') monthly = VPN_PORTS.find(p => p.v === vpnPorts)?.price || 0;
  else if (sel === 'vos') monthly = VOS_CC.find(p => p.v === vosCC)?.price || 0;
  else if (sel === 'sms') monthly = SMS_CC.find(p => p.v === smsCC)?.price || 0;
  else if (sel === 'pro') monthly = PRO_CC.find(p => p.v === proCC)?.price || 0;
  const setupFee = (sel === 'vpn' && vpnInstall ? 49 : 0) + (sel === 'vos' && vosInstall ? 50 : 0) + (sel === 'sms' && smsInstall ? 0 : 0) + (sel === 'pro' && proInstall ? 0 : 0);


  const hourlyRate = regionData?.price || 0.04;

  const place = async () => {
    if (!user || !svc) return;
    setStatus('placing');

    const cfg: Record<string, string | number> = { region, codec };
    if (sel === 'vpn') { cfg.ports = vpnPorts; cfg.installation = vpnInstall ? 'true' : 'false'; }
    else if (sel === 'vos') { cfg.cc = vosCC; cfg.installation = vosInstall ? 'true' : 'false'; }
    else if (sel === 'sms') { cfg.plan = smsCC; cfg.protocol = protocol; cfg.installation = smsInstall ? 'true' : 'false'; }
    else if (sel === 'pro') { cfg.plan = proCC; cfg.protocol = protocol; cfg.installation = proInstall ? 'true' : 'false'; }
    if (selectedIp) cfg.ip = selectedIp;

    if (authToken) {
      const result = await apiPost(ORDERS_API, {
        serviceId: svc.id, serviceName: svc.name, config: cfg,
        monthlyPrice: monthly, setupPrice: setupFee, userEmail: user.email,
      }, authToken);
      if (result && result.success) {
        if (result.balance !== undefined) {
          addDeposit(user.id, 0);
          const updatedUser = { ...user, balance: result.balance };
          if (user.lockedBonus !== undefined) updatedUser.lockedBonus = user.lockedBonus;
          localStorage.setItem('vpnnet_session', JSON.stringify({ user: updatedUser, token: authToken }));
        }
        setStatus('placed');
        // Send confirmation email (fire and forget)
        if (result.order?.id && authToken) {
          fetch(`${AUTH_API}/orders/${result.order.id}/confirm-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          }).catch(() => {});
        }
        setTimeout(() => setDone(true), 500);
        return;
      }
      if (result && result.error) {
        setStatus('idle');
        alert(result.message || 'Failed to place order.');
        return;
      }
    }

    // Fallback
    if (monthly > 0 && (user.balance || 0) >= monthly) addDeposit(user.id, -monthly);
    const order = {
      id: `SRV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`,
      serviceId: svc.id, serviceName: svc.name, config: cfg,
      monthlyPrice: monthly, setupPrice: 0, status: 'active',
      date: new Date().toISOString().split('T')[0], userEmail: user.email,
    };
    const ex = JSON.parse(localStorage.getItem('net2app_service_orders') || '[]');
    ex.unshift(order);
    localStorage.setItem('net2app_service_orders', JSON.stringify(ex));
    setStatus('placed');
    setTimeout(() => setDone(true), 800);
  };

  const resetAll = () => { setSel(null); setStatus('idle'); setSelectedIp(null); setIpRequestStatus('idle'); };

  // ── Done Screen ──
  if (done) return (
    <div className="space-y-8">
      <div className="max-w-lg mx-auto">
        <div className="bg-white/5 border border-white/5 rounded-2xl p-8 text-center space-y-5">
          <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Service Created!</h2>
            <p className="text-sm text-slate-400 mt-1">Order received for {svc?.name}.</p>
            <p className="text-xs text-cyan-400 mt-2">Your server will be configured and delivered within 24 hours.</p>
          </div>
          <div className="bg-white/5 rounded-xl p-4 text-left space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Service</span>
              <span className="text-white font-medium">{svc?.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Region</span>
              <span className="text-white font-medium">{regionData?.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Monthly</span>
              <span className="text-emerald-400 font-bold font-mono">${monthly.toFixed(2)}/mo</span>
            </div>
            {setupFee > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Setup Fee</span>
                <span className="text-amber-400 font-bold font-mono">${setupFee.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Status</span>
              <span className="text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" /> Active
              </span>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={() => { setDone(false); navigate('/portal'); }}
              className="flex-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 rounded-xl text-sm font-medium text-white transition-all">
              Go to Dashboard
            </button>
            <button onClick={() => { setDone(false); resetAll(); }}
              className="flex-1 px-4 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-sm font-medium text-slate-300 transition-all">
              Create Another
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Main UI ──
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Create New Server</h1>
          <p className="text-slate-400 mt-1">Choose a service and configure your server</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">{serverTime}</span>
        </div>
      </div>

        {/* ── Account + Balance ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center gap-4 bg-white/5 border border-white/5 rounded-2xl p-4">
            <div className="w-12 h-12 rounded-lg bg-yellow-600/20 flex items-center justify-center">
              <User className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 uppercase tracking-wider">Account</p>
              <p className="text-white font-semibold">{user?.email?.split('@')[0] || '\u2014'}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 bg-white/5 border border-white/5 rounded-2xl p-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-600/20 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 uppercase tracking-wider">Balance</p>
              <p className="text-2xl font-bold text-emerald-400">${user?.balance?.toFixed(2) || '0.00'}</p>
              <p className="text-xs text-slate-500">USD \u2014 Pay As You Go</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* ── Service Cards ── */}
            <div>
              <h2 className="text-sm font-semibold text-white mb-3">Select Service</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {SERVICES.map(s => {
                  const isSel = sel === s.id;
                  const a = ACCENT[s.accent];
                  return (
                    <button key={s.id} onClick={() => { setSel(s.id); setVpnInstall(false); setVosInstall(false); setSmsInstall(false); setProInstall(false); }}
                      className={`p-6 rounded-xl text-center transition-all border ${isSel ? `${a.bg10} ${a.bdr30}` : 'bg-white/[0.03] border-white/5 hover:bg-white/10 hover:border-white/10'}`}>
                      <div className={`w-12 h-12 rounded-xl ${a.bg}/20 flex items-center justify-center mx-auto mb-3`}>
                        <div className={a.text}>{s.icon}</div>
                      </div>
                      <p className="text-sm font-semibold text-white">{s.name}</p>
                      <p className="text-xs text-slate-400 mt-1">{s.tagline}</p>
                      <p className="text-xs text-slate-500 mt-2 font-mono">{s.priceLabel}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── VPN Config ── */}
            {sel === 'vpn' && (
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-white">VPN Configuration</h3>

                {/* Total Port */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Total Port</label>
                  <div className="flex items-center gap-4">
                    <button onClick={() => setVpnPorts(Math.max(16, vpnPorts - 16))}
                      className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-all">
                      <MinusCircle className="w-5 h-5 text-slate-400" />
                    </button>
                    <div className="flex-1 text-center">
                      <span className="text-2xl font-bold text-white">{vpnPorts}</span>
                      <span className="text-sm text-slate-400 ml-2">ports</span>
                    </div>
                    <button onClick={() => setVpnPorts(Math.min(256, vpnPorts + 16))}
                      className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-all">
                      <PlusCircle className="w-5 h-5 text-slate-400" />
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 text-center mt-2">Port has to be between 16 and 256</p>
                  <div className="grid grid-cols-5 gap-2 mt-4">
                    {VPN_PORTS.map(p => (
                      <button key={p.v} onClick={() => setVpnPorts(p.v)}
                        className={`px-3 py-2 rounded-lg text-xs transition-all border ${vpnPorts === p.v ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        {p.v}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Region */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Choose Your Cloud Region</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {REGIONS.map(r => (
                      <button key={r.id} onClick={() => setRegion(r.id)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${region === r.id ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        <span className="mr-2">{r.flag}</span> {r.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Call Filters */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Call Filters</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {['all', 'g711', 'g729', 'opus'].map(c => (
                      <button key={c} onClick={() => setCodec(c)}
                        className={`px-3 py-2 rounded-lg text-sm transition-all border ${codec === c ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        {c === 'all' ? 'All Codecs' : c.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Installation */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">VPN Installation</label>
                  <button onClick={() => { const next = !vpnInstall; setVpnInstall(next); if (!next) setVpnPorts(16); }}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm transition-all border ${vpnInstall ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${vpnInstall ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                      Professional Setup & Configuration
                    </span>
                    <span className="font-mono font-semibold">$49 one-time</span>
                  </button>
                  {vpnInstall && (
                    <p className="text-[11px] text-emerald-400/70 mt-2 ml-4">+ Includes full server setup, VPN tunnel config, and 30-day support</p>
                  )}
                </div>
              </div>
            )}

            {/* ── VOS3000 Config ── */}
            {sel === 'vos' && (
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-white">VOS3000 Configuration</h3>

                {/* CC */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Concurrent Calls (CC)</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {VOS_CC.map(p => (
                      <button key={p.v} onClick={() => setVosCC(p.v)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${vosCC === p.v ? 'bg-violet-600/10 border-violet-500/30 text-violet-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        <div className="font-semibold">{p.v.toLocaleString()} CC</div>
                        <div className="text-[10px] text-slate-500">${p.price}/mo</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Region */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Choose Your Cloud Region</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {REGIONS.map(r => (
                      <button key={r.id} onClick={() => setRegion(r.id)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${region === r.id ? 'bg-violet-600/10 border-violet-500/30 text-violet-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        <span className="mr-2">{r.flag}</span> {r.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Installation */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">VOS3000 Installation</label>
                  <button onClick={() => { const next = !vosInstall; setVosInstall(next); setVosCC(next ? 5000 : 500); }}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm transition-all border ${vosInstall ? 'bg-violet-600/10 border-violet-500/30 text-violet-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${vosInstall ? 'bg-violet-400' : 'bg-slate-600'}`} />
                      Installation + 5000 CC Included
                    </span>
                    <span className="font-mono font-semibold">$50 one-time</span>
                  </button>
                  {vosInstall && (
                    <p className="text-[11px] text-violet-400/70 mt-2 ml-4">+ VOS3000 setup, 5,000 CC included, trunk config, and 30-day support</p>
                  )}
                </div>
              </div>
            )}

            {/* ── SMS Config ── */}
            {sel === 'sms' && (
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-white">SMS Server Configuration</h3>

                {/* Volume */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">SMS Volume</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SMS_CC.map(p => (
                      <button key={p.v} onClick={() => setSmsCC(p.v)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${smsCC === p.v ? 'bg-cyan-600/10 border-cyan-500/30 text-cyan-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        <div className="font-semibold">{p.v}</div>
                        <div className="text-[10px] text-slate-500">${p.price}/mo</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Protocol */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Protocol</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['smpp', 'http'].map(p => (
                      <button key={p} onClick={() => setProtocol(p)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${protocol === p ? 'bg-cyan-600/10 border-cyan-500/30 text-cyan-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        {p.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Region */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Choose Your Cloud Region</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {REGIONS.map(r => (
                      <button key={r.id} onClick={() => setRegion(r.id)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${region === r.id ? 'bg-cyan-600/10 border-cyan-500/30 text-cyan-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        <span className="mr-2">{r.flag}</span> {r.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Installation */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Net2app Blast Installation</label>
                  <div className="w-full px-4 py-3 rounded-lg text-sm text-emerald-300 bg-emerald-600/10 border border-emerald-500/30">
                    ✓ No setup fee — included with subscription
                  </div>
                </div>
              </div>
            )}

            {/* ── Netapp Pro Config ── */}
            {sel === 'pro' && (
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-white">Netapp Pro Configuration</h3>

                {/* Volume */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">SMS Volume</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PRO_CC.map(p => (
                      <button key={p.v} onClick={() => setProCC(p.v)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${proCC === p.v ? 'bg-amber-600/10 border-amber-500/30 text-amber-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        <div className="font-semibold">{p.v}</div>
                        <div className="text-[10px] text-slate-500">${p.price}/mo</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Protocol */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Protocol</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['smpp', 'http'].map(p => (
                      <button key={p} onClick={() => setProtocol(p)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${protocol === p ? 'bg-amber-600/10 border-amber-500/30 text-amber-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        {p.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Region */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Choose Your Cloud Region</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {REGIONS.map(r => (
                      <button key={r.id} onClick={() => setRegion(r.id)}
                        className={`px-4 py-3 rounded-lg text-sm transition-all border ${region === r.id ? 'bg-amber-600/10 border-amber-500/30 text-amber-200' : 'bg-white/[0.03] border-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}>
                        <span className="mr-2">{r.flag}</span> {r.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Installation */}
                <div className="bg-white/5 border border-white/5 rounded-xl p-5">
                  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Netapp Pro Installation</label>
                  <div className="w-full px-4 py-3 rounded-lg text-sm text-emerald-300 bg-emerald-600/10 border border-emerald-500/30">
                    ✓ No setup fee — included with subscription
                  </div>
                </div>
              </div>
            )}

            {/* ── Available IPs Section ── */}
            <div className="bg-white/5 border border-white/5 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-cyan-400" /> Available Server IPs
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1">Select an IP for your server or request a new assignment</p>
                </div>
                {selectedIp && ipRequestStatus === 'requested' && (
                  <span className="px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] rounded-full">Request Submitted</span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {availableIps.map(ip => {
                  const slotsLeft = ip.maxTenants - ip.currentTenants;
                  const isFull = slotsLeft <= 0;
                  const isSelected = selectedIp === ip.ip;
                  return (
                    <div key={ip.id}
                      className={`p-4 rounded-xl border transition-all ${
                        isSelected ? 'bg-cyan-600/10 border-cyan-500/30' : isFull ? 'bg-white/[0.02] border-white/5 opacity-60' : 'bg-white/[0.03] border-white/5 hover:border-white/10'
                      }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-sm text-white font-semibold">{ip.ip}</span>
                        <span className={`px-2 py-0.5 text-[10px] rounded-full border ${
                          ip.status === 'active' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-slate-500/10 border-slate-500/20 text-slate-400'
                        }`}>{ip.status}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mb-2">{ip.label}</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 mb-3">
                        <span>SIP: {ip.portSip}</span>
                        <span>WG: {ip.portWg}</span>
                        <span>{ip.region}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <div className="w-12 h-1 bg-white/10 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${isFull ? 'bg-red-400' : slotsLeft < 3 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${(ip.currentTenants / ip.maxTenants) * 100}%` }} />
                          </div>
                          <span className="text-[10px] text-slate-500">{ip.currentTenants}/{ip.maxTenants}</span>
                        </div>
                        {!isFull && !isSelected && (
                          <button onClick={() => requestIp(ip.ip)} disabled={ipRequestStatus === 'requesting'}
                            className="px-3 py-1 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/30 text-cyan-300 text-[11px] rounded-lg transition-colors disabled:opacity-50">
                            {ipRequestStatus === 'requesting' ? 'Requesting...' : 'Select'}
                          </button>
                        )}
                        {isSelected && (
                          <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Selected
                          </span>
                        )}
                        {isFull && (
                          <span className="text-[11px] text-slate-500">Full</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Place Order Button ── */}
            {sel && (
              <button onClick={place} disabled={status === 'placing'}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 rounded-xl font-medium text-white transition-all shadow-lg shadow-emerald-500/25 disabled:opacity-60 disabled:cursor-not-allowed">
                {status === 'placing' ? <><Loader className="w-5 h-5 animate-spin" /> Placing Order...</>
                : status === 'placed' ? <><CheckCircle2 className="w-5 h-5" /> Order Placed!</>
                : <><Plus className="w-5 h-5" /> Place Order \u2014 {setupFee > 0 ? `$${monthly.toFixed(2)}/mo + $${setupFee.toFixed(2)} setup` : `$${monthly.toFixed(2)}/mo`}</>}
              </button>
            )}
          </div>

          {/* ── Sidebar Summary ── */}
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-white/5 border border-white/5 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <User className="w-4 h-4 text-cyan-400" /> Account
              </h3>
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b border-white/5">
                    <td className="py-2 text-slate-400">Email</td>
                    <td className="py-2 text-white text-right">{user?.email || '\u2014'}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-400">Balance</td>
                    <td className={`py-2 text-right font-mono ${(user?.balance || 0) >= monthly ? 'text-emerald-400' : 'text-red-400'}`}>
                      ${(user?.balance || 0).toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="bg-white/5 border border-white/5 rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-400" /> Order Summary
              </h3>
              {sel ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-white/[0.03] rounded-xl">
                    <div className={`w-8 h-8 rounded-lg ${ac?.bg}/20 flex items-center justify-center`}>
                      <div className="text-white [&>svg]:w-4 [&>svg]:h-4">{svc!.icon}</div>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{svc!.name}</p>
                      <p className="text-[10px] text-slate-500">{svc!.tagline}</p>
                    </div>
                  </div>

                  <table className="w-full text-sm">
                    <tbody>
                      <tr className="border-b border-white/5">
                        <td className="py-1.5 text-xs text-slate-500">Region</td>
                        <td className="py-1.5 text-xs text-white text-right">{regionData?.name}</td>
                      </tr>
                      {sel === 'vpn' && (
                        <tr className="border-b border-white/5">
                          <td className="py-1.5 text-xs text-slate-500">Ports</td>
                          <td className="py-1.5 text-xs text-white text-right">{vpnPorts}</td>
                        </tr>
                      )}
                      {sel === 'vos' && (
                        <tr className="border-b border-white/5">
                          <td className="py-1.5 text-xs text-slate-500">Concurrent Calls</td>
                          <td className="py-1.5 text-xs text-white text-right">{vosCC.toLocaleString()}</td>
                        </tr>
                      )}
                      {sel === 'sms' && (
                        <>
                          <tr className="border-b border-white/5">
                            <td className="py-1.5 text-xs text-slate-500">Volume</td>
                            <td className="py-1.5 text-xs text-white text-right">
                              {smsCC}
                              {customPricingActive && SMS_CC.find(t => t.v === smsCC)?.isCustom && (
                                <span className="ml-1.5 text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">Custom</span>
                              )}
                            </td>
                          </tr>
                          <tr className="border-b border-white/5">
                            <td className="py-1.5 text-xs text-slate-500">Protocol</td>
                            <td className="py-1.5 text-xs text-white text-right">{protocol.toUpperCase()}</td>
                          </tr>
                        </>
                      )}
                      {sel === 'pro' && (
                        <>
                          <tr className="border-b border-white/5">
                            <td className="py-1.5 text-xs text-slate-500">Volume</td>
                            <td className="py-1.5 text-xs text-white text-right">
                              {proCC}
                              {customPricingActive && PRO_CC.find(t => t.v === proCC)?.isCustom && (
                                <span className="ml-1.5 text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">Custom</span>
                              )}
                            </td>
                          </tr>
                          <tr className="border-b border-white/5">
                            <td className="py-1.5 text-xs text-slate-500">Protocol</td>
                            <td className="py-1.5 text-xs text-white text-right">{protocol.toUpperCase()}</td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>

                  <div className="border-t border-white/5 pt-3 space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Hourly</span>
                      <span className="text-emerald-400 font-bold font-mono">${hourlyRate.toFixed(2)}/hr</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Monthly</span>
                      <span className="text-emerald-400 font-bold font-mono">${monthly.toFixed(2)}/mo</span>
                    </div>
                    {setupFee > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Setup Fee</span>
                        <span className="text-amber-400 font-bold font-mono">${setupFee.toFixed(2)} (one-time)</span>
                      </div>
                    )}
                    {customPricingActive && (
                    <div className="p-2 bg-amber-600/10 border border-amber-500/20 rounded-lg">
                      <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
                        <Tag className="w-3 h-3" /> Custom pricing applied from tenant promotions
                      </p>
                    </div>
                  )}

                  {monthly > 0 && (
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">Yearly</span>
                        <span className="text-slate-400 font-mono">${(monthly * 12).toFixed(2)}/yr</span>
                      </div>
                    )}
                  </div>

                  {(user?.balance || 0) < monthly && monthly > 0 && (
                    <div className="p-2.5 bg-amber-600/10 border border-amber-500/20 rounded-lg">
                      <p className="text-[11px] text-amber-300">{'\u26A0\uFE0F'} Low balance.</p>
                    </div>
                  )}

                  <button onClick={place} disabled={status === 'placing'}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 rounded-lg text-sm font-medium text-white transition-all disabled:opacity-50">
                    {status === 'placing' ? 'Placing...' : 'Place Order'}
                  </button>
                </div>
              ) : (
                <div className="text-center py-6">
                  <p className="text-xs text-slate-500">Select a service to configure.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
  );
}
