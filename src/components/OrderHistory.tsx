import { useAuth } from '../contexts/AuthContext';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, ExternalLink, Mail, Clock, Radio, Server, Shield, Globe, MessageSquare, Zap,
  CheckCircle, Filter, ArrowUpDown, Copy, Check, LayoutList, CreditCard, PlusCircle
} from 'lucide-react';

interface ServiceOrder {
  id: string;
  serviceId: string;
  serviceName: string;
  config: Record<string, string | boolean>;
  monthlyPrice: number;
  setupPrice: number;
  status: string;
  date: string;
  userEmail: string;
}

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

type Tab = 'all' | 'services' | 'payments';

const SERVICE_ICONS: Record<string, React.ReactNode> = {
  vpn: <Shield className="w-4 h-4" />,
  iptsp: <Globe className="w-4 h-4" />,
  sip: <Radio className="w-4 h-4" />,
  vos: <Server className="w-4 h-4" />,
  'vos-install': <Zap className="w-4 h-4" />,
  sms: <MessageSquare className="w-4 h-4" />,
};

const SERVICE_COLORS: Record<string, string> = {
  vpn: 'emerald',
  iptsp: 'blue',
  sip: 'purple',
  vos: 'violet',
  'vos-install': 'blue',
  sms: 'cyan',
};

const COLORS: Record<string, { bg: string; text: string; border: string }> = {
  emerald: { bg: 'bg-emerald-600/10', text: 'text-emerald-300', border: 'border-emerald-500/20' },
  blue: { bg: 'bg-blue-600/10', text: 'text-blue-300', border: 'border-blue-500/20' },
  purple: { bg: 'bg-purple-600/10', text: 'text-purple-300', border: 'border-purple-500/20' },
  violet: { bg: 'bg-violet-600/10', text: 'text-violet-300', border: 'border-violet-500/20' },
  cyan: { bg: 'bg-cyan-600/10', text: 'text-cyan-300', border: 'border-cyan-500/20' },
};

const USDT_WALLET = 'TRn9FNxxYUCwLv7WYvnsxwyicbxx6tTH4R';
const USDT_NETWORK = 'TRC20';
const ORDERS_API = 'http://127.0.0.1:3002/api/orders';

export default function OrderHistory() {
  const { user, token: authToken } = useAuth();
  const navigate = useNavigate();
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [paymentOrders, setPaymentOrders] = useState<TxEntry[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [tab, setTab] = useState<Tab>('all');
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrders = async () => {
      // Try API first
      if (authToken) {
        try {
          const res = await fetch(ORDERS_API, {
            headers: { 'Authorization': `Bearer ${authToken}` },
          });
          const data = await res.json();
          if (data && data.orders) {
            setServiceOrders(data.orders as ServiceOrder[]);
          }
        } catch { /* fallback to localStorage */ }
      }
    };
    fetchOrders();

    // Load service orders from Create Server (fallback)
    try {
      const data = localStorage.getItem('net2app_service_orders');
      if (data) {
        const local = JSON.parse(data) as ServiceOrder[];
        setServiceOrders(prev => prev.length > 0 ? prev : local);
      }
    } catch {}

    // Load payment orders from Billing
    try {
      const data = localStorage.getItem('net2app_transactions');
      if (data) {
        const all = JSON.parse(data) as TxEntry[];
        setPaymentOrders(all.filter(tx => tx.method === 'usdt' && tx.orderNumber));
      }
    } catch {}
  }, [authToken]);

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

  const emailOrder = (tx: TxEntry) => {
    const wallet = tx.walletAddress || USDT_WALLET;
    const network = tx.network || USDT_NETWORK;
    const subject = encodeURIComponent(`Order Confirmation — ${tx.orderNumber}`);
    const body = encodeURIComponent(
`ORDER CONFIRMATION
${'='.repeat(50)}

Order Number: ${tx.orderNumber}
Amount: $${tx.amount.toFixed(2)} USDT
Network: ${network}
Date: ${tx.date}
Status: ${tx.status === 'pending' ? 'Pending' : 'Completed'}

WALLET ADDRESS
${'-'.repeat(50)}
${wallet}
${'-'.repeat(50)}

— net2app.com
Powered by Tri Angle Trade Centre FZE LLC
`);
    window.open(`mailto:${user?.email || ''}?subject=${subject}&body=${body}`, '_blank');
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 2000);
  };

  const formatConfig = (cfg: Record<string, string | boolean>): string => {
    return Object.entries(cfg)
      .filter(([, v]) => v !== false && v !== '')
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
  };

  // Filtering
  const filteredService = serviceOrders.filter(o => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return o.serviceName.toLowerCase().includes(q) ||
      o.id.toLowerCase().includes(q) ||
      formatConfig(o.config).toLowerCase().includes(q);
  });

  const filteredPayments = paymentOrders.filter(tx => {
    if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return tx.orderNumber?.toLowerCase().includes(q) ||
      tx.desc.toLowerCase().includes(q);
  });

  const hasService = tab === 'all' || tab === 'services';
  const hasPayment = tab === 'all' || tab === 'payments';

  const totalOrders = serviceOrders.length + paymentOrders.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <LayoutList className="w-6 h-6 text-cyan-400" />
            Orders
          </h1>
          <p className="text-slate-400 mt-1">All your service and payment orders in one place.</p>
        </div>
        <div className="text-xs text-slate-500">
          {totalOrders} order{totalOrders !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/5 pb-3">
        {(['all', 'services', 'payments'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t
                ? 'bg-cyan-600/10 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}>
            {t === 'all' ? <LayoutList className="w-4 h-4" /> :
             t === 'services' ? <Server className="w-4 h-4" /> :
             <CreditCard className="w-4 h-4" />}
            {t === 'all' ? 'All Orders' :
             t === 'services' ? `Services (${serviceOrders.length})` :
             `Payments (${paymentOrders.length})`}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search orders..."
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500/50 transition-all placeholder:text-slate-600" />
        </div>
        <div className="flex gap-2">
          {(['all', 'pending', 'completed'] as const).map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium transition-all ${
                statusFilter === s
                  ? s === 'pending' ? 'bg-amber-600/20 text-amber-300 border border-amber-500/30'
                    : s === 'completed' ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-white/10 text-white border border-white/20'
                  : 'bg-white/5 text-slate-400 border border-transparent hover:bg-white/10'
              }`}>
              {s === 'all' ? <Filter className="w-3.5 h-3.5" /> : s === 'pending' ? <Clock className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {totalOrders === 0 && (
        <div className="text-center py-16">
          <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <PlusCircle className="w-8 h-8 text-slate-600" />
          </div>
          <p className="text-slate-400 font-medium">No orders yet</p>
          <p className="text-xs text-slate-600 mt-1">Create your first service order to get started.</p>
          <button onClick={() => navigate('/portal/create-server')}
            className="mt-4 px-5 py-2.5 bg-cyan-600 hover:bg-cyan-700 rounded-xl text-sm font-medium transition-all">
            Create a Service
          </button>
        </div>
      )}

      {/* Service Orders */}
      {hasService && filteredService.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-violet-400" />
            Service Orders
            <span className="text-xs text-slate-500 font-normal">({filteredService.length})</span>
          </h2>
          <div className="space-y-3">
            {filteredService.map(order => {
              const colorKey = SERVICE_COLORS[order.serviceId] || 'emerald';
              const c = COLORS[colorKey];
              const icon = SERVICE_ICONS[order.serviceId] || <Server className="w-4 h-4" />;
              return (
                <div key={order.id} className={`${c.bg} ${c.border} border rounded-xl p-4`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className={`w-10 h-10 rounded-lg ${c.bg} flex items-center justify-center flex-shrink-0 ${c.text}`}>
                        {icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold text-white">{order.serviceName}</h3>  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
    order.status === 'active' ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
    : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
  }`}>
    {order.status}
  </span>
  {order.config?.installation === 'true' && (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
      ⚙ Installed
    </span>
  )}
</div>
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5">{order.id}</p>
                        <p className="text-[11px] text-slate-400 mt-1">{formatConfig(order.config)}</p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {order.monthlyPrice > 0 && (
                        <p className="text-sm font-bold text-emerald-400">${order.monthlyPrice.toFixed(2)}<span className="text-[10px] text-slate-500 font-normal">/mo</span></p>
                      )}
                      {order.setupPrice > 0 && (
                        <p className="text-xs text-amber-400">+${order.setupPrice.toFixed(2)} setup</p>
                      )}
                      <p className="text-[10px] text-slate-500 mt-1">{order.date}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Payment Orders */}
      {hasPayment && filteredPayments.length > 0 && (
        <div>
          {hasService && filteredService.length > 0 && (
            <h2 className="text-sm font-semibold text-white mb-3 mt-6 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-orange-400" />
              Payment Orders
              <span className="text-xs text-slate-500 font-normal">({filteredPayments.length})</span>
            </h2>
          )}
          <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
            <div className="hidden md:grid grid-cols-5 gap-4 px-6 py-3 bg-white/[0.03] border-b border-white/5 text-xs text-slate-500 uppercase tracking-wider font-medium">
              <div className="flex items-center gap-1">Order # <ArrowUpDown className="w-3 h-3" /></div>
              <div>Amount</div>
              <div>Date</div>
              <div>Status</div>
              <div className="text-right">Actions</div>
            </div>
            <div className="divide-y divide-white/5">
              {filteredPayments.map(tx => (
                <div key={tx.id} className="grid grid-cols-1 md:grid-cols-5 gap-3 px-6 py-4 hover:bg-white/[0.02] transition-all">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center md:hidden flex-shrink-0">
                      <Radio className="w-4 h-4 text-orange-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-mono text-orange-300 font-semibold truncate">#{tx.orderNumber}</p>
                      <p className="text-[11px] text-slate-500 md:hidden">{tx.date}</p>
                    </div>
                    <button onClick={() => tx.orderNumber && copyText(tx.orderNumber)}
                      className="p-1 hover:bg-white/5 rounded flex-shrink-0">
                      {copied === tx.orderNumber ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-500" />}
                    </button>
                  </div>
                  <div className="hidden md:block">
                    <p className="text-sm font-mono text-white">${tx.amount.toFixed(2)}</p>
                    <p className="text-[10px] text-slate-500">USDT</p>
                  </div>
                  <div className="hidden md:flex items-center">
                    <p className="text-sm text-slate-300">{tx.date}</p>
                  </div>
                  <div className="flex items-center">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                      tx.status === 'pending'
                        ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                        : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${tx.status === 'pending' ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
                      {tx.status === 'pending' ? 'Pending' : 'Completed'}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button onClick={() => openOrderConfirmation(tx)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600/10 hover:bg-orange-600/20 border border-orange-500/20 rounded-lg text-xs text-orange-300 transition-all">
                      <ExternalLink className="w-3 h-3" /> View
                    </button>
                    <button onClick={() => emailOrder(tx)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-600/10 hover:bg-cyan-600/20 border border-cyan-500/20 rounded-lg text-xs text-cyan-300 transition-all">
                      <Mail className="w-3 h-3" /> Email
                    </button>
                    <span className="md:hidden text-sm font-mono text-white ml-2">${tx.amount.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* No results for current filter */}
      {totalOrders > 0 && filteredService.length === 0 && filteredPayments.length === 0 && (
        <div className="text-center py-12">
          <p className="text-slate-400">No orders match your search or filter criteria.</p>
        </div>
      )}
    </div>
  );
}
