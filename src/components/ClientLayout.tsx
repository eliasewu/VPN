import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard, Download, CreditCard, Settings,
  LogOut, Radio, User, Menu, MessageSquare, Shield, QrCode, PlusCircle, FileText, Wifi, Phone, BarChart3, Network, Zap, Server, Globe, Link2, Bell
} from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import NotificationPanel from './NotificationPanel';
import ConnectionStatus from './ConnectionStatus';
import { useState } from 'react';

interface Props { children: React.ReactNode }

const navItems = [
  { path: '/portal', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { path: '/portal/create-server', icon: PlusCircle, label: 'Create Server', highlight: true },
  { path: '/portal/billing', icon: CreditCard, label: 'Billing' },
  { path: '/portal/rates', icon: FileText, label: 'Rates' },
  { path: '/portal/downloads', icon: Download, label: 'Downloads' },
  { path: '/portal/sms', icon: MessageSquare, label: 'SMS' },
  { path: '/portal/orders', icon: QrCode, label: 'Orders' },
  { path: '/portal/kyc', icon: Shield, label: 'Verification' },
  { path: '/portal/sip-settings', icon: Wifi, label: 'SIP Settings' },
  { path: '/portal/active-calls', icon: Phone, label: 'Active Calls' },
  { path: '/portal/cdr', icon: BarChart3, label: 'CDR' },
  { path: '/portal/carriers', icon: Network, label: 'Carriers' },
  { path: '/portal/optimization', icon: Zap, label: 'Optimization' },
  { path: '/portal/sip-registration', icon: Wifi, label: 'SIP Registration' },
  { path: '/portal/sip-trunk', icon: Server, label: 'SIP Trunk' },
  { path: '/portal/registrar', icon: Globe, label: 'Registrar' },
  { path: '/portal/dialplan', icon: Phone, label: 'Dial Plan' },
  { path: '/portal/gateway', icon: Network, label: 'Gateway' },
  { path: '/portal/port-links', icon: Link2, label: 'Port Links' },
  { path: '/portal/settings', icon: Settings, label: 'Settings' },
];

export default function ClientLayout({ children }: Props) {
  const { user, logout } = useAuth();
  const { unreadCount, togglePanel } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/'); };

  const isActive = (path: string, exact?: boolean) =>
    exact ? location.pathname === path : location.pathname.startsWith(path);

  const isCreateServer = (item: typeof navItems[0]) =>
    item.highlight && !isActive(item.path, item.exact);

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* ── Sidebar ── */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900/50 border-r border-white/5 flex flex-col transform transition-transform duration-200 lg:translate-x-0 lg:static ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* Logo */}
        <div className="p-5 border-b border-white/5">
          <Link to="/portal" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
              <Radio className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">net2app.com</span>
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(item => (
            <Link key={item.path} to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-all ${
                isActive(item.path, item.exact)
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                  : isCreateServer(item)
                    ? 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 border border-emerald-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}>
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          ))}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-white/5">
          <div className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-400">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500/20 to-blue-600/20 flex items-center justify-center">
              <User className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm truncate">{user?.email}</p>
              <p className="text-xs text-emerald-400">${user?.balance?.toFixed(2) || '0.00'}</p>
            </div>
          </div>
          <div className="px-3 mt-2">
            <ConnectionStatus />
          </div>
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/5 transition-all mt-2">
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* ── Overlay ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-slate-950/80 backdrop-blur-md border-b border-white/5 px-4 lg:px-8 py-3 flex items-center justify-between">
          <button className="lg:hidden p-2 text-slate-400 hover:text-white" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 ml-auto">
            {/* Notification Bell */}
            <div className="relative">
              <button onClick={togglePanel} className="relative p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 bg-cyan-500 text-white text-[10px] font-bold rounded-full shadow-lg shadow-cyan-500/30 animate-pulse">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
              <NotificationPanel />
            </div>
            <Link to="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors">← Back to Site</Link>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
