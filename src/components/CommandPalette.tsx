import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCommandPalette } from '../contexts/CommandPaletteContext';
import {
  Search, ArrowUp, ArrowDown, CornerDownLeft, X,
  LayoutDashboard, Phone, Server, Shield, Activity, Settings,
  Building2, PhoneCall, DollarSign, Radio, Globe, MessageSquare,
  Monitor, Download, CreditCard, FileText, QrCode, Wifi, BarChart3,
  Network, Zap, Link2, PlusCircle, User, Home,
  ShieldCheck, LogIn, Code, CheckCircle, Tag,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════
//  Command Palette — Global search & navigation overlay
// ═══════════════════════════════════════════════════════════════

interface CommandItem {
  id: string;
  label: string;
  description: string;
  path: string;
  icon: typeof Home;
  color: string;
  category: 'navigation' | 'admin' | 'portal' | 'api' | 'action';
}

const COMMANDS: CommandItem[] = [
  // ── Navigation ──
  { id: 'nav-home', label: 'Landing Page', description: 'Go to home page', path: '/', icon: Home, color: 'text-emerald-400', category: 'navigation' },
  { id: 'nav-login', label: 'Login', description: 'Sign in to your account', path: '/login', icon: LogIn, color: 'text-cyan-400', category: 'navigation' },
  { id: 'nav-register', label: 'Register', description: 'Create a new account', path: '/register', icon: User, color: 'text-cyan-400', category: 'navigation' },

  // ── Admin ──
  { id: 'adm-dashboard', label: 'Admin Dashboard', description: 'System overview with live metrics', path: '/admin', icon: LayoutDashboard, color: 'text-blue-400', category: 'admin' },
  { id: 'adm-tenants', label: 'Tenants', description: 'Manage customer accounts', path: '/admin/tenants', icon: Building2, color: 'text-blue-400', category: 'admin' },
  { id: 'adm-ips', label: 'IP Pool', description: 'Server IP address management', path: '/admin/ips', icon: Server, color: 'text-cyan-400', category: 'admin' },
  { id: 'adm-devices', label: 'Devices', description: 'Registered device management', path: '/admin/devices', icon: Monitor, color: 'text-cyan-400', category: 'admin' },
  { id: 'adm-bd', label: 'BD SIP Numbers', description: 'Bangladesh SIP number provisioning', path: '/admin/bangladesh', icon: Phone, color: 'text-emerald-400', category: 'admin' },
  { id: 'adm-ext', label: 'Extensions', description: 'SIP extension management', path: '/admin/extensions', icon: PhoneCall, color: 'text-emerald-400', category: 'admin' },
  { id: 'adm-carriers', label: 'Carriers', description: 'SIP trunk carrier configuration', path: '/admin/carriers', icon: Server, color: 'text-violet-400', category: 'admin' },
  { id: 'adm-billing', label: 'Billing & Rates', description: 'Per-port monthly pricing', path: '/admin/billing', icon: DollarSign, color: 'text-amber-400', category: 'admin' },
  { id: 'adm-calls', label: 'Call Records', description: 'CDR — call detail records', path: '/admin/calls', icon: Activity, color: 'text-amber-400', category: 'admin' },
  { id: 'adm-wg', label: 'WireGuard', description: 'VPN tunnel configuration', path: '/admin/wireguard', icon: Shield, color: 'text-red-400', category: 'admin' },
  { id: 'adm-ports', label: 'Port Scanner', description: 'Port availability scanner', path: '/admin/ports', icon: Radio, color: 'text-cyan-400', category: 'admin' },
  { id: 'adm-ovh', label: 'OVH Relay', description: 'OVH server configuration', path: '/admin/ovh', icon: Globe, color: 'text-emerald-400', category: 'admin' },
  { id: 'adm-sms', label: 'SMS Platform', description: 'Multi-channel SMS management', path: '/admin/sms', icon: MessageSquare, color: 'text-violet-400', category: 'admin' },
  { id: 'adm-kyc', label: 'KYC Verification', description: 'Document review and approval', path: '/admin/kyc', icon: ShieldCheck, color: 'text-amber-400', category: 'admin' },
  { id: 'adm-promotions', label: 'Promotions', description: 'Volume tier pricing promotions', path: '/admin/promotions', icon: Tag, color: 'text-amber-400', category: 'admin' },
  { id: 'adm-settings', label: 'Settings', description: 'System-wide configuration', path: '/admin/settings', icon: Settings, color: 'text-slate-400', category: 'admin' },
  { id: 'adm-sitemap', label: 'Site Map', description: 'All routes, API docs, and keyboard shortcuts', path: '/admin/site-map', icon: Code, color: 'text-cyan-400', category: 'admin' },

  // ── Client Portal ──
  { id: 'cli-dashboard', label: 'Portal Dashboard', description: 'Client overview — balance, services', path: '/portal', icon: LayoutDashboard, color: 'text-cyan-400', category: 'portal' },
  { id: 'cli-create', label: 'Create Server', description: 'Order a new server', path: '/portal/create-server', icon: PlusCircle, color: 'text-emerald-400', category: 'portal' },
  { id: 'cli-billing', label: 'Billing', description: 'Balance and payment methods', path: '/portal/billing', icon: CreditCard, color: 'text-amber-400', category: 'portal' },
  { id: 'cli-rates', label: 'Rates', description: 'Service pricing — per-port rates', path: '/portal/rates', icon: FileText, color: 'text-amber-400', category: 'portal' },
  { id: 'cli-downloads', label: 'Downloads', description: 'ISO images and firmware', path: '/portal/downloads', icon: Download, color: 'text-emerald-400', category: 'portal' },
  { id: 'cli-sms', label: 'SMS', description: 'Client SMS portal', path: '/portal/sms', icon: MessageSquare, color: 'text-violet-400', category: 'portal' },
  { id: 'cli-orders', label: 'Orders', description: 'Order history and status', path: '/portal/orders', icon: QrCode, color: 'text-violet-400', category: 'portal' },
  { id: 'cli-kyc', label: 'Verification', description: 'Upload KYC documents', path: '/portal/kyc', icon: ShieldCheck, color: 'text-amber-400', category: 'portal' },
  { id: 'cli-sip', label: 'SIP Settings', description: 'SIP phone configuration', path: '/portal/sip-settings', icon: Wifi, color: 'text-cyan-400', category: 'portal' },
  { id: 'cli-calls', label: 'Active Calls', description: 'Real-time call monitoring', path: '/portal/active-calls', icon: Phone, color: 'text-emerald-400', category: 'portal' },
  { id: 'cli-cdr', label: 'CDR', description: 'Call detail records', path: '/portal/cdr', icon: BarChart3, color: 'text-cyan-400', category: 'portal' },
  { id: 'cli-carriers', label: 'Carriers', description: 'Carrier trunk status', path: '/portal/carriers', icon: Network, color: 'text-violet-400', category: 'portal' },
  { id: 'cli-opt', label: 'Optimization', description: 'CMER routing optimization', path: '/portal/optimization', icon: Zap, color: 'text-amber-400', category: 'portal' },
  { id: 'cli-reg', label: 'SIP Registration', description: 'Kamailio subscriber registrations', path: '/portal/sip-registration', icon: Wifi, color: 'text-cyan-400', category: 'portal' },
  { id: 'cli-trunk', label: 'SIP Trunk', description: 'SIP trunk configuration', path: '/portal/sip-trunk', icon: Server, color: 'text-violet-400', category: 'portal' },
  { id: 'cli-registrar', label: 'Registrar', description: 'SIP registrar configuration', path: '/portal/registrar', icon: Globe, color: 'text-emerald-400', category: 'portal' },
  { id: 'cli-dial', label: 'Dial Plan', description: 'Call routing rules', path: '/portal/dialplan', icon: Phone, color: 'text-amber-400', category: 'portal' },
  { id: 'cli-gw', label: 'Gateway', description: 'SIP gateway — real-time via WebSocket', path: '/portal/gateway', icon: Network, color: 'text-cyan-400', category: 'portal' },
  { id: 'cli-ports', label: 'Port Links', description: 'Port forwarding configurations', path: '/portal/port-links', icon: Link2, color: 'text-violet-400', category: 'portal' },
  { id: 'cli-settings', label: 'Settings', description: 'Account settings and preferences', path: '/portal/settings', icon: Settings, color: 'text-slate-400', category: 'portal' },

  // ── API Endpoints ──
  { id: 'api-health', label: 'Health Check', description: 'GET /health — Server health status, DB, uptime', path: '/admin/site-map', icon: CheckCircle, color: 'text-emerald-400', category: 'api' },
  { id: 'api-subscribers', label: 'Kamailio Subscribers', description: 'GET /api/kamailio/subscribers — SIP subscriber list', path: '/admin/site-map', icon: PhoneCall, color: 'text-cyan-400', category: 'api' },
  { id: 'api-register', label: 'Device Register', description: 'POST /api/device/register — Register device by MAC', path: '/admin/site-map', icon: Monitor, color: 'text-violet-400', category: 'api' },
  { id: 'api-config', label: 'Device Config', description: 'GET /api/device/config/:id — Download WireGuard config', path: '/admin/site-map', icon: Shield, color: 'text-violet-400', category: 'api' },
  { id: 'api-heartbeat', label: 'Device Heartbeat', description: 'POST /api/device/heartbeat — Device status update', path: '/admin/site-map', icon: Activity, color: 'text-violet-400', category: 'api' },
  { id: 'api-devices', label: 'List Devices', description: 'GET /api/devices — All registered devices', path: '/admin/site-map', icon: Server, color: 'text-violet-400', category: 'api' },
  { id: 'api-opt-carriers', label: 'Optimization Carriers', description: 'GET /api/optimization/carriers — Carrier health metrics', path: '/admin/site-map', icon: Zap, color: 'text-amber-400', category: 'api' },
  { id: 'api-port-links', label: 'Port Links API', description: 'GET /api/port-links — Port forwarding configs', path: '/admin/site-map', icon: Link2, color: 'text-amber-400', category: 'api' },
  { id: 'api-gateway', label: 'Gateway Servers', description: 'GET /api/gateway/servers — SIP gateway server list', path: '/admin/site-map', icon: Network, color: 'text-cyan-400', category: 'api' },
  { id: 'api-downloads', label: 'Downloads API', description: 'GET /api/downloads — ISO and firmware files', path: '/admin/site-map', icon: Download, color: 'text-emerald-400', category: 'api' },
  { id: 'api-ips', label: 'Server IPs', description: 'GET /api/server-ips/available — Available server IPs', path: '/admin/site-map', icon: Globe, color: 'text-cyan-400', category: 'api' },
];

const CATEGORY_LABELS: Record<string, string> = {
  navigation: 'Navigation',
  admin: 'Admin Panel',
  portal: 'Client Portal',
  api: 'API',
  action: 'Actions',
};

const CATEGORY_COLORS: Record<string, string> = {
  navigation: 'bg-emerald-500/10 text-emerald-300',
  admin: 'bg-blue-500/10 text-blue-300',
  portal: 'bg-cyan-500/10 text-cyan-300',
  api: 'bg-violet-500/10 text-violet-300',
  action: 'bg-amber-500/10 text-amber-300',
};

export default function CommandPalette() {
  const { isOpen, close } = useCommandPalette();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Filter results
  const results = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return COMMANDS;
    return COMMANDS.filter(c =>
      c.label.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.path.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
    );
  }, [query]);

  // Group results by category
  const grouped = useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const item of results) {
      const arr = map.get(item.category) || [];
      arr.push(item);
      map.set(item.category, arr);
    }
    return map;
  }, [results]);

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Reset selection when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(i => (i + 1) % results.length);
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(i => (i - 1 + results.length) % results.length);
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        navigate(results[selectedIndex].path);
        close();
      }
    }
  }, [close, navigate, results, selectedIndex]);

  // Scroll selected item into view
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const el = list.querySelector('[data-selected="true"]');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  // Track flat index across grouped sections
  let flatIndex = 0;

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
        onClick={close}
      />

      {/* Palette */}
      <div className="fixed inset-x-0 top-[12vh] z-50 flex justify-center px-4">
        <div className="w-full max-w-2xl bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
          {/* Search input */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
            <Search className="w-5 h-5 text-slate-500 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search pages, routes, actions…"
              className="flex-1 bg-transparent text-white text-sm placeholder-slate-600 focus:outline-none"
            />
            {query && (
              <button onClick={() => setQuery('')} className="p-1 rounded-md hover:bg-white/10 text-slate-500 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-white/10 bg-white/5 text-[10px] text-slate-500 font-mono">
              esc
            </kbd>
          </div>

          {/* Results */}
          <div ref={listRef} className="max-h-[60vh] overflow-y-auto overscroll-contain">
            {results.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <Search className="w-8 h-8 text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No results for "{query}"</p>
                <p className="text-xs text-slate-600 mt-1">Try a different search term</p>
              </div>
            ) : (
              Array.from(grouped.entries()).map(([category, items]) => {
                const categoryLabel = CATEGORY_LABELS[category] || category;
                const categoryColor = CATEGORY_COLORS[category] || 'bg-white/5 text-slate-300';
                return (
                  <div key={category}>
                    {/* Category header */}
                    <div className="px-5 py-2 bg-white/[0.02]">
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${categoryColor}`}>
                        {categoryLabel}
                      </span>
                    </div>
                    {/* Items */}
                    {items.map(item => {
                      const idx = flatIndex++;
                      const isSelected = idx === selectedIndex;
                      return (
                        <button
                          key={item.id}
                          data-selected={isSelected}
                          onClick={() => { navigate(item.path); close(); }}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={`w-full flex items-center gap-3 px-5 py-3 text-left transition-colors ${
                            isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center ${item.color} shrink-0`}>
                            <item.icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                              {item.label}
                            </span>
                            <p className="text-xs text-slate-600 mt-0.5 truncate">{item.description}</p>
                          </div>
                          <code className="text-[10px] text-slate-600 font-mono bg-white/5 px-2 py-1 rounded shrink-0">
                            {item.path}
                          </code>
                          {isSelected && (
                            <CornerDownLeft className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-white/10 flex items-center gap-4 text-[10px] text-slate-600">
            <span className="flex items-center gap-1">
              <ArrowUp className="w-3 h-3" /><ArrowDown className="w-3 h-3" /> navigate
            </span>
            <span className="flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" /> select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 rounded border border-white/10 bg-white/5 font-mono">esc</kbd> close
            </span>
            <span className="ml-auto">{results.length} result{results.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
      </div>
    </>
  );
}
