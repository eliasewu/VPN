import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  Download, CreditCard, Activity, Radio,
  Shield, Globe, Clock, CheckCircle, QrCode, ExternalLink
} from 'lucide-react';
import { useData } from '../contexts/DataContext';

interface TxEntry {
  id: string;
  date: string;
  desc: string;
  amount: number;
  status: 'pending' | 'completed';
  orderNumber?: string;
  method?: string;
  walletAddress?: string;
  network?: string;
}

const USDT_WALLET = 'TRn9FNxxYUCwLv7WYvnsxwyicbxx6tTH4R';
const USDT_NETWORK = 'TRC20';

export default function ClientDashboard() {
  const { user } = useAuth();
  const { stats } = useData();
  const navigate = useNavigate();

  const quickActions = [
    { icon: <Download className="w-5 h-5" />, title: 'Download ISO', desc: 'Get pre-built images for PC, Pi, or Router', color: 'from-cyan-500 to-blue-600', path: '/portal/downloads' },
    { icon: <CreditCard className="w-5 h-5" />, title: 'Top Up Wallet', desc: 'Add credit via PayPal, card, or bank transfer', color: 'from-emerald-500 to-teal-600', path: '/portal/billing' },
    { icon: <Shield className="w-5 h-5" />, title: 'Deploy Tunnel', desc: 'Create a new encrypted tunnel in one click', color: 'from-purple-500 to-pink-600', path: '/portal/settings' },
  ];

  const hasLockedBonus = (user?.lockedBonus || 0) > 0;
  const bonusNeeded = hasLockedBonus ? Math.max(0, 20 - (user?.totalDeposits || 0)) : 0;

  // ── Recent Orders from Transaction History ──
  const [orders, setOrders] = useState<TxEntry[]>([]);
  useEffect(() => {
    try {
      const data = localStorage.getItem('net2app_transactions');
      if (data) {
        const all = JSON.parse(data) as TxEntry[];
        // Only USDT orders with order numbers, most recent first
        setOrders(all.filter(tx => tx.method === 'usdt' && tx.orderNumber).slice(0, 5));
      }
    } catch {}
  }, []);

  const openOrderConfirmation = (tx: TxEntry) => {
    localStorage.setItem('net2app_current_order', JSON.stringify({
      orderNumber: tx.orderNumber,
      amount: tx.amount,
      walletAddress: tx.walletAddress || USDT_WALLET,
      network: tx.network || USDT_NETWORK,
      date: tx.date,
      status: tx.status,
      userEmail: user?.email,
    }));
    window.open('/portal/order-confirmation', '_blank');
  };

  const serverInfo = [
    { label: 'Server IP', value: '51.161.45.126', icon: Globe },
    { label: 'WireGuard Port', value: '51820', icon: Radio },
    { label: 'SIP Port', value: '5080', icon: Activity },
    { label: 'Status', value: 'Online', icon: CheckCircle, highlight: true },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-white">Welcome back{user?.email ? `, ${user.email.split('@')[0]}` : ''}</h1>
        <p className="text-slate-400 mt-1">Manage your net2app.com services from your dashboard.</p>
      </div>

      {/* Balance Card */}
      <div className="bg-gradient-to-br from-slate-800/50 to-slate-900/50 border border-white/10 rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400 mb-1">Account Balance</p>
            <div className="text-4xl font-bold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
              ${user?.balance?.toFixed(2) || '0.00'}
            </div>
            {hasLockedBonus && (
              <div className="mt-2 p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <p className="text-xs text-amber-300 flex items-center gap-1">
                  🔒 <span className="font-semibold">${(user?.lockedBonus || 0).toFixed(2)} bonus</span>
                  {bonusNeeded > 0
                    ? ` — Unlock with $${bonusNeeded} recharge`
                    : ' — Unlocked! Recharge to activate'}
                </p>
              </div>
            )}
            <p className="text-xs text-slate-500 mt-1">USD — Pay As You Go</p>
          </div>
          <button onClick={() => navigate('/portal/billing')}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 rounded-xl text-sm font-medium transition-all shadow-lg shadow-emerald-500/25">
            <CreditCard className="w-4 h-4" />
            Add Credit
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {quickActions.map((action, i) => (
            <button key={i} onClick={() => navigate(action.path)}
              className="group p-5 bg-white/5 hover:bg-white/[0.07] border border-white/5 hover:border-cyan-500/20 rounded-2xl text-left transition-all">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${action.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
                {action.icon}
              </div>
              <h3 className="text-white font-medium mb-1">{action.title}</h3>
              <p className="text-xs text-slate-400">{action.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Server Info */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Your Server</h2>
        <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {serverInfo.map((info, i) => (
              <div key={i} className="p-4 bg-white/5 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <info.icon className={`w-4 h-4 ${info.highlight ? 'text-emerald-400' : 'text-cyan-400'}`} />
                  <span className="text-xs text-slate-500">{info.label}</span>
                </div>
                <p className={`text-sm font-mono ${info.highlight ? 'text-emerald-400 flex items-center gap-2' : 'text-white'}`}>
                  {info.highlight && <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />}
                  {info.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      {orders.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-orange-400" />
            Recent Orders
          </h2>
          <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
            <div className="divide-y divide-white/5">
              {orders.map(tx => (
                <div key={tx.id} className="flex items-center justify-between px-5 py-3 hover:bg-white/[0.03] transition-all">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                      <Radio className="w-4 h-4 text-orange-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        ${tx.amount.toFixed(2)} USDT {tx.status === 'pending' ? '— Pending' : ''}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-slate-500">{tx.date}</span>
                        <span className="text-[10px] font-mono text-orange-400/80">
                          #{tx.orderNumber}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => openOrderConfirmation(tx)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600/10 hover:bg-orange-600/20 border border-orange-500/20 rounded-lg text-xs text-orange-300 transition-all flex-shrink-0 ml-3">
                    <ExternalLink className="w-3 h-3" /> View
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Usage Stats */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Platform Usage</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Active Tunnels', value: stats.connectedTunnels, icon: Shield },
            { label: "Today's Calls", value: stats.todayCalls, icon: Activity },
            { label: "Today's Minutes", value: stats.todayMinutes, icon: Clock },
            { label: 'Active Numbers', value: stats.activeNumbers, icon: Radio },
          ].map((stat, i) => (
            <div key={i} className="p-4 bg-white/5 rounded-xl border border-white/5">
              <div className="flex items-center gap-2 mb-2">
                <stat.icon className="w-4 h-4 text-cyan-400" />
                <span className="text-xs text-slate-500">{stat.label}</span>
              </div>
              <p className="text-2xl font-bold text-white">{stat.value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
