import { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard, Phone, Server, Shield, Activity, Settings,
  Building2, PhoneCall, DollarSign, Radio, Globe, MessageSquare,
  Monitor, Download, CreditCard, FileText, QrCode, Wifi, BarChart3,
  Network, Zap, Link2, PlusCircle, User, ExternalLink, Home,
  ShieldCheck, LogIn, Mail, KeyRound, Code, Cpu, WifiOff, Search, X, Copy, Check, Tag
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════
//  Site Map — Complete route reference with descriptions
// ═══════════════════════════════════════════════════════════════

interface RouteEntry {
  path: string;
  label: string;
  description: string;
  icon: typeof Home;
  color: string;
}

interface ApiEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'WS';
  path: string;
  description: string;
  params?: string;
}

interface ApiSection {
  title: string;
  description: string;
  baseUrl: string;
  endpoints: ApiEndpoint[];
}

interface RouteSection {
  title: string;
  description: string;
  badge: string;
  badgeColor: string;
  routes: RouteEntry[];
}

const sections: RouteSection[] = [
  {
    title: 'Public Pages',
    description: 'Landing page, authentication, and legal pages accessible to everyone.',
    badge: 'Public',
    badgeColor: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300',
    routes: [
      { path: '/', label: 'Landing Page', description: 'Main marketing page with product overview and features', icon: Home, color: 'text-emerald-400' },
      { path: '/login', label: 'Login', description: 'User authentication — email/password and Google OAuth', icon: LogIn, color: 'text-cyan-400' },
      { path: '/register', label: 'Register', description: 'New account registration with $10 sign-up bonus', icon: User, color: 'text-cyan-400' },
      { path: '/verify-email', label: 'Email Verification', description: 'Email address verification after registration', icon: Mail, color: 'text-violet-400' },
      { path: '/forgot-password', label: 'Forgot Password', description: 'Password recovery via email', icon: KeyRound, color: 'text-amber-400' },
      { path: '/reset-password', label: 'Reset Password', description: 'Set a new password after email verification', icon: Shield, color: 'text-amber-400' },
      { path: '/terms', label: 'Terms of Service', description: 'Legal terms and conditions of service', icon: FileText, color: 'text-slate-400' },
      { path: '/privacy', label: 'Privacy Policy', description: 'Data privacy and cookie policy', icon: ShieldCheck, color: 'text-slate-400' },
      { path: '/contact', label: 'Contact Page', description: 'Support contact form and company information', icon: Phone, color: 'text-slate-400' },
    ],
  },
  {
    title: 'Admin Panel',
    description: 'Full system administration — manage tenants, infrastructure, carriers, and platform settings.',
    badge: 'Admin',
    badgeColor: 'bg-blue-500/10 border-blue-500/20 text-blue-300',
    routes: [
      { path: '/admin', label: 'Dashboard', description: 'System overview with live metrics, call stats, revenue, and tenant health', icon: LayoutDashboard, color: 'text-blue-400' },
      { path: '/admin/tenants', label: 'Tenants', description: 'Manage customer accounts, billing, channel limits, and VPN access', icon: Building2, color: 'text-blue-400' },
      { path: '/admin/ips', label: 'IP Pool', description: 'Server IP address management — assign, track, and monitor IPs', icon: Server, color: 'text-cyan-400' },
      { path: '/admin/devices', label: 'Devices', description: 'Registered device management — status, MAC, WireGuard IP, revoke', icon: Monitor, color: 'text-cyan-400' },
      { path: '/admin/bangladesh', label: 'BD SIP Numbers', description: 'Bangladesh SIP number provisioning and management', icon: Phone, color: 'text-emerald-400' },
      { path: '/admin/extensions', label: 'Extensions', description: 'SIP extension management and Kamailio subscriber sync', icon: PhoneCall, color: 'text-emerald-400' },
      { path: '/admin/carriers', label: 'Carriers', description: 'SIP trunk carrier configuration, credentials, and health monitoring', icon: Server, color: 'text-violet-400' },
      { path: '/admin/billing', label: 'Billing & Rates', description: 'Per-port monthly pricing, carrier rates, and billing management', icon: DollarSign, color: 'text-amber-400' },
      { path: '/admin/calls', label: 'Call Records', description: 'CDR — call detail records, duration, cost, and status', icon: Activity, color: 'text-amber-400' },
      { path: '/admin/wireguard', label: 'WireGuard', description: 'VPN tunnel configuration — OVH server, BD relay, India client', icon: Shield, color: 'text-red-400' },
      { path: '/admin/ports', label: 'Port Scanner', description: 'Port availability scanner for SIP, RTP, and management ports', icon: Radio, color: 'text-cyan-400' },
      { path: '/admin/ovh', label: 'OVH Relay', description: 'OVH server configuration, port forwarding, and relay status', icon: Globe, color: 'text-emerald-400' },
      { path: '/admin/sms', label: 'SMS Platform', description: 'Multi-channel SMS management — SMS, WhatsApp, Telegram, RCS', icon: MessageSquare, color: 'text-violet-400' },
      { path: '/admin/kyc', label: 'KYC Verification', description: 'Know Your Customer document review and approval workflow', icon: ShieldCheck, color: 'text-amber-400' },
      { path: '/admin/promotions', label: 'Promotions', description: 'Volume tier pricing promotions for SMS blast and pro services', icon: Tag, color: 'text-amber-400' },
      { path: '/admin/settings', label: 'Settings', description: 'System-wide configuration — email, sessions, defaults', icon: Settings, color: 'text-slate-400' },
    ],
  },
  {
    title: 'Client Portal',
    description: 'Customer-facing portal for managing servers, billing, SIP configuration, and monitoring.',
    badge: 'Client',
    badgeColor: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300',
    routes: [
      { path: '/portal', label: 'Dashboard', description: 'Client overview — balance, active services, usage stats', icon: LayoutDashboard, color: 'text-cyan-400' },
      { path: '/portal/create-server', label: 'Create Server', description: 'Order a new server — select IP, services, and billing', icon: PlusCircle, color: 'text-emerald-400' },
      { path: '/portal/billing', label: 'Billing', description: 'Balance management, deposit history, and payment methods', icon: CreditCard, color: 'text-amber-400' },
      { path: '/portal/rates', label: 'Rates', description: 'Service pricing — VPN, IPTSP, SIP Trunk per-port rates', icon: FileText, color: 'text-amber-400' },
      { path: '/portal/downloads', label: 'Downloads', description: 'ISO images, Raspberry Pi firmware, router firmware', icon: Download, color: 'text-emerald-400' },
      { path: '/portal/sms', label: 'SMS', description: 'Client SMS portal — send, receive, and track messages', icon: MessageSquare, color: 'text-violet-400' },
      { path: '/portal/orders', label: 'Orders', description: 'Order history and status tracking', icon: QrCode, color: 'text-violet-400' },
      { path: '/portal/kyc', label: 'Verification', description: 'Upload KYC documents — trade license, ID verification', icon: ShieldCheck, color: 'text-amber-400' },
      { path: '/portal/sip-settings', label: 'SIP Settings', description: 'SIP phone configuration — server, port, codecs, transport', icon: Wifi, color: 'text-cyan-400' },
      { path: '/portal/active-calls', label: 'Active Calls', description: 'Real-time active call monitoring', icon: Phone, color: 'text-emerald-400' },
      { path: '/portal/cdr', label: 'CDR', description: 'Call detail records with search and filtering', icon: BarChart3, color: 'text-cyan-400' },
      { path: '/portal/carriers', label: 'Carriers', description: 'Carrier trunk status and health metrics', icon: Network, color: 'text-violet-400' },
      { path: '/portal/optimization', label: 'Optimization', description: 'CMER routing optimization — rules, carriers, health', icon: Zap, color: 'text-amber-400' },
      { path: '/portal/sip-registration', label: 'SIP Registration', description: 'Real-time Kamailio subscriber registrations', icon: Wifi, color: 'text-cyan-400' },
      { path: '/portal/sip-trunk', label: 'SIP Trunk', description: 'SIP trunk configuration and status', icon: Server, color: 'text-violet-400' },
      { path: '/portal/registrar', label: 'Registrar', description: 'SIP registrar configuration and registered endpoints', icon: Globe, color: 'text-emerald-400' },
      { path: '/portal/dialplan', label: 'Dial Plan', description: 'Call routing rules and dial plan management', icon: Phone, color: 'text-amber-400' },
      { path: '/portal/gateway', label: 'Gateway', description: 'SIP gateway servers, clients, and settings — real-time via WebSocket', icon: Network, color: 'text-cyan-400' },
      { path: '/portal/port-links', label: 'Port Links', description: 'Permanent port forwarding and tunnel configurations', icon: Link2, color: 'text-violet-400' },
      { path: '/portal/settings', label: 'Settings', description: 'Client account settings and preferences', icon: Settings, color: 'text-slate-400' },
    ],
  },
];

const apiSections: ApiSection[] = [
  {
    title: 'Health & System',
    description: 'System health check and status endpoints',
    baseUrl: '/health',
    endpoints: [
      { method: 'GET', path: '/health', description: 'Server health status, DB connection, uptime, device count' },
    ],
  },
  {
    title: 'Kamailio Subscribers',
    description: 'SIP subscriber data synced from Kamailio SQLite database',
    baseUrl: '/api/kamailio',
    endpoints: [
      { method: 'GET', path: '/api/kamailio/subscribers', description: 'List all subscribers with simulated registration status' },
      { method: 'GET', path: '/api/kamailio/subscribers/:username', description: 'Get single subscriber by username' },
    ],
  },
  {
    title: 'Device Registration',
    description: 'Auto-provisioning and management of client devices via VPN.net agent',
    baseUrl: '/api/device',
    endpoints: [
      { method: 'POST', path: '/api/device/register', description: 'Register a new device by MAC address, assigns WireGuard IP', params: 'body: { device_id, mac, model, arch, hostname, version }' },
      { method: 'GET', path: '/api/device/config/:id', description: 'Download WireGuard config for a registered device' },
      { method: 'POST', path: '/api/device/heartbeat', description: 'Device heartbeat — updates status and last_seen', params: 'body: { device_id, status, wg }' },
      { method: 'DELETE', path: '/api/device/revoke/:id', description: 'Revoke and remove a registered device' },
      { method: 'GET', path: '/api/devices', description: 'List all registered devices with status and metadata' },
    ],
  },
  {
    title: 'Optimization',
    description: 'CMER routing optimization — carrier health, rules, and settings',
    baseUrl: '/api/optimization',
    endpoints: [
      { method: 'GET', path: '/api/optimization/carriers', description: 'Carrier health metrics — latency, jitter, packet loss, ASR, channels' },
      { method: 'GET', path: '/api/optimization/rules', description: 'Routing rules — patterns, priorities, success rates' },
      { method: 'PUT', path: '/api/optimization/settings', description: 'Update optimization settings', params: 'body: { settings object }' },
    ],
  },
  {
    title: 'Server IPs',
    description: 'Available server IP addresses for client server creation',
    baseUrl: '/api/server-ips',
    endpoints: [
      { method: 'GET', path: '/api/server-ips/available', description: 'List available server IPs with tenant usage and region info' },
      { method: 'POST', path: '/api/server-ips/request', description: 'Request IP assignment for a user', params: 'body: { ip, userEmail }' },
    ],
  },
  {
    title: 'Port Links',
    description: 'Permanent port forwarding and tunnel configurations',
    baseUrl: '/api/port-links',
    endpoints: [
      { method: 'GET', path: '/api/port-links', description: 'List all port links with bandwidth usage' },
      { method: 'POST', path: '/api/port-links', description: 'Create a new port link', params: 'body: { name, remoteHost, localPort, remotePort, protocol, description, encrypted }' },
      { method: 'PUT', path: '/api/port-links/:id', description: 'Update a port link', params: 'body: { partial port link object }' },
      { method: 'DELETE', path: '/api/port-links/:id', description: 'Delete a port link' },
    ],
  },
  {
    title: 'Gateway',
    description: 'SIP gateway servers, clients, and configuration',
    baseUrl: '/api/gateway',
    endpoints: [
      { method: 'GET', path: '/api/gateway/servers', description: 'List gateway servers with channel usage and ping' },
      { method: 'POST', path: '/api/gateway/servers', description: 'Create a gateway server', params: 'body: { name, host, port, transport, protocol, maxChannels }' },
      { method: 'PUT', path: '/api/gateway/servers/:id', description: 'Update a gateway server' },
      { method: 'DELETE', path: '/api/gateway/servers/:id', description: 'Delete a gateway server' },
      { method: 'GET', path: '/api/gateway/clients', description: 'List gateway clients with connection status' },
      { method: 'POST', path: '/api/gateway/clients', description: 'Create a gateway client', params: 'body: { mac, anydeskId, tunnelPort, disabled }' },
      { method: 'PUT', path: '/api/gateway/clients/:id', description: 'Update a gateway client' },
      { method: 'DELETE', path: '/api/gateway/clients/:id', description: 'Delete a gateway client' },
      { method: 'GET', path: '/api/gateway/settings', description: 'Get gateway settings — NAT, codec, RTP ports, security' },
      { method: 'PUT', path: '/api/gateway/settings', description: 'Update gateway settings', params: 'body: { settings object }' },
    ],
  },
  {
    title: 'Downloads',
    description: 'ISO images and firmware files for client devices',
    baseUrl: '/api/downloads',
    endpoints: [
      { method: 'GET', path: '/api/downloads', description: 'List available downloads with file size and availability' },
      { method: 'GET', path: '/api/downloads/:filename', description: 'Download a file — streams ISO/img/bin with Content-Disposition attachment' },
    ],
  },
];

const wsChannels = [
  { channel: 'gateway:servers', description: 'Gateway server channel usage and latency fluctuations', interval: '12s' },
  { channel: 'gateway:clients', description: 'Gateway client connection status changes', interval: '12s' },
  { channel: 'portlinks:update', description: 'Port link bandwidth usage fluctuations', interval: '15s' },
  { channel: 'optimization:carriers', description: 'Carrier health metrics — latency, channels, status', interval: '20s' },
  { channel: 'subscribers:update', description: 'Kamailio subscriber count and registration status', interval: '30s' },
  { channel: 'alert:device', description: 'Device online/offline status change alerts', interval: '45s' },
  { channel: 'alert:call', description: 'Call failure and volume spike alerts', interval: '60s' },
  { channel: 'alert:registration', description: 'SIP registration spike and drop alerts', interval: '90s' },
];

const API_BASE = window.location.port === '5173'
  ? 'http://localhost:3001'
  : `${window.location.protocol}//${window.location.hostname}:3001`;

export default function SiteMap() {
  const [query, setQuery] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // / key focuses search when not typing in another field
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable;
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const copyEndpoint = (method: string, path: string) => {
    const hasBody = method === 'POST' || method === 'PUT';
    const cmd = `curl -X ${method} \
  -H 'Content-Type: application/json'${hasBody ? ` \
  -d '{ }'` : ''} \
  ${API_BASE}${path}`;
    navigator.clipboard.writeText(cmd).catch(() => {});
    setCopiedPath(path);
    setTimeout(() => setCopiedPath(null), 2000);
  };
  const q = query.toLowerCase().trim();

  // Filter sections and API based on search query
  const filteredSections = useMemo(() => {
    if (!q) return sections;
    return sections.map(s => ({
      ...s,
      routes: s.routes.filter(r =>
        r.label.toLowerCase().includes(q) ||
        r.path.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      ),
    })).filter(s => s.routes.length > 0);
  }, [q]);

  const filteredApiSections = useMemo(() => {
    if (!q) return apiSections;
    return apiSections.map(s => ({
      ...s,
      endpoints: s.endpoints.filter(e =>
        e.path.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.method.toLowerCase().includes(q)
      ),
    })).filter(s => s.endpoints.length > 0);
  }, [q]);

  const filteredWsChannels = useMemo(() => {
    if (!q) return wsChannels;
    return wsChannels.filter(ch =>
      ch.channel.toLowerCase().includes(q) ||
      ch.description.toLowerCase().includes(q)
    );
  }, [q]);

  const totalFiltered = filteredSections.reduce((sum, s) => sum + s.routes.length, 0) +
    filteredApiSections.reduce((sum, s) => sum + s.endpoints.length, 0) + 1 + filteredWsChannels.length;
  const totalAll = sections.reduce((sum, s) => sum + s.routes.length, 0) +
    apiSections.reduce((sum, s) => sum + s.endpoints.length, 0) + 1 + wsChannels.length;
  const isFiltered = q.length > 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Site Map</h1>
        <p className="text-slate-400 mt-1">Complete route reference — all pages with descriptions and links</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search routes, paths, descriptions, methods…"
          className="w-full pl-12 pr-24 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/30 transition-all"
        />
        {/* Keyboard shortcut hint */}
        <div className="absolute right-12 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none">
          {query ? (
            <button onClick={() => { setQuery(''); searchInputRef.current?.focus(); }} className="pointer-events-auto p-1 rounded-lg hover:bg-white/10 text-slate-500 hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-white/10 bg-white/5 text-[10px] text-slate-500 font-mono">
              {navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+'}K
            </kbd>
          )}
        </div>

      </div>
      {isFiltered && (
        <p className="text-xs text-slate-500">
          Found {totalFiltered} of {totalAll} results for "<span className="text-cyan-400">{query}</span>"
        </p>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {sections.map(s => (
          <div key={s.title} className="bg-white/5 border border-white/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${s.badgeColor}`}>{s.badge}</span>
              <span className="text-xs text-slate-500">{s.routes.length} routes</span>
            </div>
            <p className="text-sm font-semibold text-white">{s.title}</p>
          </div>
        ))}
      </div>

      {/* Sections */}
      {filteredSections.map(section => (
        <div key={section.title} className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white">{section.title}</h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${section.badgeColor}`}>{section.routes.length}</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{section.description}</p>
            </div>
          </div>
          <div className="divide-y divide-white/5">
            {section.routes.map(route => (
              <Link
                key={route.path}
                to={route.path}
                className="flex items-center gap-4 px-6 py-3.5 hover:bg-white/[0.03] transition-colors group"
              >
                <div className={`w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center ${route.color} group-hover:scale-110 transition-transform`}>
                  <route.icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white group-hover:text-cyan-400 transition-colors">{route.label}</span>
                    <ExternalLink className="w-3 h-3 text-slate-600 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{route.description}</p>
                </div>
                <code className="text-[10px] text-slate-600 font-mono bg-white/5 px-2 py-1 rounded shrink-0">{route.path}</code>
              </Link>
            ))}
          </div>
        </div>
      ))}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/*  API ENDPOINT DOCUMENTATION                                   */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <div>
        <h1 className="text-2xl font-bold text-white">API Endpoints</h1>
        <p className="text-slate-400 mt-1">Backend API reference — kamailio-api-server.js on port 3001</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white/5 border border-white/5 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1"><Code className="w-4 h-4 text-emerald-400" /><span className="text-xs text-slate-500 uppercase tracking-wider">Health</span></div>
          <p className="text-2xl font-bold text-emerald-400 font-mono">/health</p>
        </div>
        <div className="bg-white/5 border border-white/5 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1"><Server className="w-4 h-4 text-cyan-400" /><span className="text-xs text-slate-500 uppercase tracking-wider">REST Endpoints</span></div>
          <p className="text-2xl font-bold text-cyan-400 font-mono">{apiSections.reduce((sum, s) => sum + s.endpoints.length, 0)}</p>
        </div>
        <div className="bg-white/5 border border-white/5 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1"><Wifi className="w-4 h-4 text-violet-400" /><span className="text-xs text-slate-500 uppercase tracking-wider">WebSocket</span></div>
          <p className="text-2xl font-bold text-violet-400 font-mono">ws://localhost:3001</p>
        </div>
        <div className="bg-white/5 border border-white/5 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1"><Cpu className="w-4 h-4 text-amber-400" /><span className="text-xs text-slate-500 uppercase tracking-wider">Broadcasts</span></div>
          <p className="text-2xl font-bold text-amber-400 font-mono">{wsChannels.length}</p>
        </div>
      </div>

      {filteredApiSections.map(section => (
        <div key={section.title} className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">{section.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{section.description}</p>
              </div>
              <code className="text-[10px] text-slate-600 font-mono bg-white/5 px-2 py-1 rounded">{section.baseUrl}</code>
            </div>
          </div>
          <div className="divide-y divide-white/5">
            {section.endpoints.map((ep, i) => (
              <div key={i} className="px-6 py-3.5 hover:bg-white/[0.02] transition-colors group/ep">
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono border shrink-0 ${
                    ep.method === 'GET' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' :
                    ep.method === 'POST' ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300' :
                    ep.method === 'PUT' ? 'bg-amber-500/10 border-amber-500/20 text-amber-300' :
                    ep.method === 'DELETE' ? 'bg-red-500/10 border-red-500/20 text-red-300' :
                    'bg-violet-500/10 border-violet-500/20 text-violet-300'
                  }`}>{ep.method}</span>
                  <code className="text-xs text-white font-mono">{ep.path}</code>
                  <button
                    onClick={() => copyEndpoint(ep.method, ep.path)}
                    className="p-1 rounded-md hover:bg-white/10 text-slate-600 hover:text-white transition-all opacity-0 group-hover/ep:opacity-100"
                    title="Copy curl command"
                    aria-label="Copy curl command"
                  >
                    {copiedPath === ep.path ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                  <span className="text-xs text-slate-500">— {ep.description}</span>
                </div>
                {ep.params && (
                  <div className="mt-1.5 ml-14">
                    <span className="text-[10px] text-slate-600 uppercase tracking-wider">Params: </span>
                    <code className="text-[10px] text-slate-400 font-mono">{ep.params}</code>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* WebSocket Channels */}
      <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">WebSocket Real-Time Channels</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-violet-500/10 border-violet-500/20 text-violet-300">Live</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Server pushes these channels every 12-30 seconds to connected WebSocket clients</p>
        </div>
        <div className="divide-y divide-white/5">
          {filteredWsChannels.map((ch, i) => (
            <div key={i} className="px-6 py-3 flex items-center gap-3">
              <WifiOff className="w-3 h-3 text-violet-400" />
              <code className="text-xs text-white font-mono">{ch.channel}</code>
              <span className="text-xs text-slate-500">— {ch.description}</span>
              <code className="text-[10px] text-slate-600 font-mono ml-auto">every {ch.interval}</code>
            </div>
          ))}
        </div>
      </div>

      {/* No results */}
      {isFiltered && totalFiltered === 0 && (
        <div className="text-center py-12">
          <Search className="w-10 h-10 text-slate-700 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No results for "{query}"</p>
          <button onClick={() => setQuery('')} className="mt-2 text-xs text-cyan-400 hover:text-cyan-300 transition-colors">Clear search</button>
        </div>
      )}

      {/* Total */}
      <div className="text-center py-4">
        <p className="text-xs text-slate-600">
          Total: {isFiltered ? totalFiltered : totalAll}{isFiltered ? ` / ${totalAll}` : ''} results · {sections.reduce((sum, s) => sum + s.routes.length, 0)} frontend routes · {apiSections.reduce((sum, s) => sum + s.endpoints.length, 0) + 1} API endpoints · {wsChannels.length} WebSocket channels
        </p>
      </div>
    </div>
  );
}
