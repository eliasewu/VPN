import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import QRCode from 'qrcode';import { CreditCard, Wallet, DollarSign,
  Clock, Check, Copy,
  Loader, Banknote, Bitcoin, Settings, Shield,
  Server, Download, CheckCircle2, Mail, MessageSquare
} from 'lucide-react';

// ── USDT / Stripe defaults — loaded from API on mount ──
const DEFAULT_USDT_WALLET = 'TRn9FNxxYUCwLv7WYvnsxwyicbxx6tTH4R';
const DEFAULT_USDT_NETWORK = 'TRC20';
const PAYMENT_CONFIG_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/payment-config' : '/api/payment-config';

export default function ClientBilling() {
  const { user, addDeposit } = useAuth();
  const [amount, setAmount] = useState(25);
  const [topUpStatus, setTopUpStatus] = useState<'idle' | 'processing' | 'success'>('idle');
  const [copied, setCopied] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<'paypal' | 'card' | 'usdt'>('paypal');
  const [stripeKey, setStripeKey] = useState('');
  const [usdtWallet, setUsdtWallet] = useState(DEFAULT_USDT_WALLET);
  const [usdtNetwork, setUsdtNetwork] = useState(DEFAULT_USDT_NETWORK);
  const stripeReady = stripeKey.length > 0;
  const [orderNumber, setOrderNumber] = useState(`ORD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`);
  const copyOrderNumber = () => { navigator.clipboard.writeText(orderNumber); setCopied('order'); setTimeout(() => setCopied(null), 2000); };

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Generate QR for default wallet immediately on mount
  useEffect(() => {
    QRCode.toDataURL(DEFAULT_USDT_WALLET, {
      width: 200, margin: 2, color: { dark: '#f97316', light: '#00000000' },
    }).then(setQrDataUrl).catch(() => {});
  }, []);

  // Load payment config from API on mount
  useEffect(() => {
    fetch(PAYMENT_CONFIG_API)
      .then(r => r.json())
      .then(data => {
        if (data.success && data.payment) {
          if (data.payment.stripePublishableKey) setStripeKey(data.payment.stripePublishableKey);
          if (data.payment.usdtWalletAddress) setUsdtWallet(data.payment.usdtWalletAddress);
          if (data.payment.usdtNetwork) setUsdtNetwork(data.payment.usdtNetwork);
          // Generate QR code for wallet address
          QRCode.toDataURL(data.payment.usdtWalletAddress || DEFAULT_USDT_WALLET, {
            width: 200, margin: 2, color: { dark: '#f97316', light: '#00000000' },
          }).then(setQrDataUrl).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const hasLockedBonus = (user?.lockedBonus || 0) > 0;
  const bonusNeeded = hasLockedBonus ? Math.max(0, 20 - (user?.totalDeposits || 0)) : 0;

  // ── VOS3000 Products ──
  const VOS3000_PRODUCTS = [
    { id: 'vos-21800', version: '2.1.8.00', label: 'VOS3000 Installation 2.1.8.00', price: 50, desc: 'Standard VOS3000 installation package' },
    { id: 'vos-21805', version: '2.1.8.05', label: 'VOS3000 Installation 2.1.8.05', price: 50, desc: 'Enhanced VOS3000 installation package' },
    { id: 'vos-21907', version: '2.1.9.07', label: 'VOS3000 2.1.9.07 — All Module', price: 119, desc: 'Complete VOS3000 with all modules' },
  ];
  const PRODUCTS_KEY = 'net2app_purchased_products';
  const loadPurchased = (): string[] => {
    try { return JSON.parse(localStorage.getItem(PRODUCTS_KEY) || '[]'); } catch { return []; }
  };
  const [purchased, setPurchased] = useState<string[]>(loadPurchased);
  const [purchaseStatus, setPurchaseStatus] = useState<string | null>(null);

  // ── Transaction History ──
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
  const TX_KEY = 'net2app_transactions';
  const loadTx = (): TxEntry[] => {
    try { return JSON.parse(localStorage.getItem(TX_KEY) || '[]'); } catch { return []; }
  };
  const [transactions, setTransactions] = useState<TxEntry[]>(loadTx);
  const saveTx = (tx: TxEntry[]) => { setTransactions(tx); localStorage.setItem(TX_KEY, JSON.stringify(tx)); };
  const addTransaction = (entry: Omit<TxEntry, 'id' | 'date'>) => {
    const newTx: TxEntry = {
      id: 'tx_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4),
      date: new Date().toISOString().split('T')[0],
      ...entry,
    };
    saveTx([newTx, ...transactions]);
  };

  const handlePurchaseProduct = (product: typeof VOS3000_PRODUCTS[0]) => {
    if (!user) return;
    if (purchased.includes(product.id)) return;
    const balance = user.balance || 0;
    if (balance < product.price) return;
    addDeposit(user.id, -product.price);
    const next = [...purchased, product.id];
    setPurchased(next);
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(next));
    addTransaction({
      desc: `Purchase: ${product.label}`,
      amount: -product.price,
      status: 'completed',
      method: 'wallet',
    });
    setPurchaseStatus(product.id);
    setTimeout(() => setPurchaseStatus(null), 3000);
  };

  const presets = [10, 25, 50, 100, 250, 500];
  const PORT_RATES = {
    vpn: { label: 'VPN Port', price: 1.50 },
    iptsp: { label: 'IPTSP Port', price: 2.00 },
    sip: { label: 'SIP Trunk', price: 2.00 },
  } as const;
  const [billingService, setBillingService] = useState<'vpn' | 'iptsp' | 'sip'>('vpn');
  const ports = 32;
  const selectedRate = PORT_RATES[billingService];
  const monthlyCost = (ports * selectedRate.price).toFixed(2);
  const yearlyCost = (ports * selectedRate.price * 12).toFixed(2);

  // ── VOS Rental Tiers ──
  const VOS_RENTAL_TIERS = [
    { id: 'vos-500cc', label: 'VOS Rental 500 CC', cc: 500, price: 25 },
    { id: 'vos-1000cc', label: 'VOS Rental 1000 CC', cc: 1000, price: 50 },
    { id: 'vos-5000cc', label: 'VOS Rental 5000 CC', cc: 5000, price: 99 },
  ] as const;
  const [selectedVosTier, setSelectedVosTier] = useState<typeof VOS_RENTAL_TIERS[number]['id']>('vos-500cc');
  const currentVosTier = VOS_RENTAL_TIERS.find(t => t.id === selectedVosTier)!;
  const vosMonthlyCost = currentVosTier.price;
  const vosYearlyCost = currentVosTier.price * 12;

  // ── Net2app Blast Rental Tiers ──
  const DEFAULT_BLAST_RENTAL_TIERS = [
    { id: 'blast-5m', label: 'Net2app Blast 5M', volume: '5M', price: 150 },
    { id: 'blast-15m', label: 'Net2app Blast 15M', volume: '15M', price: 299 },
    { id: 'blast-unlimited', label: 'Net2app Blast Unlimited', volume: 'Unlimited', price: 400 },
  ] as const;

  // ── Netapp Pro Rental Tiers ──
  const DEFAULT_PRO_RENTAL_TIERS = [
    { id: 'pro-5m', label: 'Netapp Pro 5M', volume: '5M', price: 199 },
    { id: 'pro-15m', label: 'Netapp Pro 15M', volume: '15M', price: 350 },
    { id: 'pro-unlimited', label: 'Netapp Pro Unlimited', volume: 'Unlimited', price: 450 },
  ] as const;

  const PUBLIC_TENANT_PROMOS_API = (tenantId: string) =>
    import.meta.env.DEV ? `http://127.0.0.1:3002/api/tenant-promotions/${tenantId}` : `/api/tenant-promotions/${tenantId}`;

  // ── Fetch tenant-specific promotions for custom pricing ──
  const [tenantPromos, setTenantPromos] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.tenantId) return;
    fetch(PUBLIC_TENANT_PROMOS_API(user.tenantId))
      .then(r => r.json())
      .then(data => {
        if (data.success && data.promotions.length > 0) {
          setTenantPromos(data.promotions);
        }
      })
      .catch(() => {});
  }, [user?.tenantId]);

  // Build dynamic pricing from promos
  const buildTiersFromPromos = (defaults: readonly { id: string; label: string; volume: string; price: number }[], service: 'blast' | 'pro') => {
    const promoMap = new Map(tenantPromos.filter((p: any) => p.service === service).map((p: any) => [p.volume, p.price]));
    return defaults.map(d => ({
      ...d,
      price: promoMap.get(d.volume) ?? d.price,
      isCustom: promoMap.has(d.volume),
    }));
  };
  const BLAST_RENTAL_TIERS = buildTiersFromPromos(DEFAULT_BLAST_RENTAL_TIERS, 'blast');
  const PRO_RENTAL_TIERS = buildTiersFromPromos(DEFAULT_PRO_RENTAL_TIERS, 'pro');

  const [selectedBlastTier, setSelectedBlastTier] = useState<string>('blast-5m');
  const currentBlastTier = BLAST_RENTAL_TIERS.find(t => t.id === selectedBlastTier)!;
  const blastMonthlyCost = currentBlastTier?.price || 0;
  const blastYearlyCost = blastMonthlyCost * 12;

  const [selectedProTier, setSelectedProTier] = useState<string>('pro-5m');
  const currentProTier = PRO_RENTAL_TIERS.find(t => t.id === selectedProTier)!;
  const proMonthlyCost = currentProTier?.price || 0;
  const proYearlyCost = proMonthlyCost * 12;

  const handleTopUp = () => {
    setTopUpStatus('processing');
    setTimeout(() => {
      if (user) addDeposit(user.id, amount);
      const methodLabels: Record<string, string> = { paypal: 'PayPal', card: 'Visa/MC', usdt: `USDT (${usdtNetwork})` };
      addTransaction({
        desc: `${methodLabels[payMethod] || payMethod} Deposit`,
        amount,
        status: 'completed',
        orderNumber,
        method: payMethod,
        walletAddress: payMethod === 'usdt' ? usdtWallet : undefined,
        network: payMethod === 'usdt' ? usdtNetwork : undefined,
      });
      setTopUpStatus('success');
    }, 1500);
    setTimeout(() => setTopUpStatus('idle'), 3000);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Billing</h1>
        <p className="text-slate-400 mt-1">Manage your account balance and view transactions.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Balance */}
        <div className="lg:col-span-2 space-y-6">
          {/* Current Balance */}
          <div className="bg-gradient-to-br from-emerald-600/20 to-teal-600/10 border border-emerald-500/20 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm text-slate-400">Available Balance</p>
                  <p className="text-3xl font-bold text-white">${user?.balance?.toFixed(2) || '0.00'}</p>
                </div>
              </div>
              <div className="px-3 py-1 bg-emerald-500/10 rounded-full text-xs text-emerald-400">Active</div>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="w-3 h-3" />
              Monthly rent — Pay As You Go
            </div>
            {/* Locked Bonus */}
            {hasLockedBonus && (
              <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                      <DollarSign className="w-4 h-4 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-amber-200">🎉 Welcome Bonus Locked</p>
                      <p className="text-xs text-amber-400/70">
                        ${(user?.lockedBonus || 0).toFixed(2)} bonus — unlock with ${bonusNeeded.toFixed(0)}+ top-up
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-amber-300">${(user?.lockedBonus || 0).toFixed(2)}</p>
                    <p className="text-[10px] text-amber-500">locked</p>
                  </div>
                </div>
                {/* Progress bar */}
                <div className="mt-2">
                  <div className="flex justify-between text-[11px] text-amber-400/60 mb-1">
                    <span>${(user?.totalDeposits || 0).toFixed(2)} deposited</span>
                    <span>$20.00 needed</span>
                  </div>
                  <div className="w-full h-2 bg-amber-500/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, ((user?.totalDeposits || 0) / 20) * 100)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-amber-500 mt-1.5">
                    🔒 Make a first deposit of ${bonusNeeded.toFixed(0)}+ to unlock your bonus
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Top Up */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              Add Credit
            </h3>

            <div className="flex flex-wrap gap-2 mb-4">
              {presets.map(p => (
                <button key={p} onClick={() => setAmount(p)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    amount === p
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-white/5 text-slate-400 border border-white/5 hover:bg-white/10'
                  }`}>
                  ${p}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 mb-4">
              <span className="text-slate-400 text-sm">Custom:</span>
              <div className="relative flex-1 max-w-xs">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <input type="number" value={amount} min={5} max={10000}
                  onChange={e => setAmount(Number(e.target.value))}
                  className="w-full pl-8 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
              </div>
            </div>

            <div className="space-y-2 mb-4 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Amount</span>
                <span className="text-white font-mono">${amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Payment Method</span>
                <span className="text-white">PayPal / Credit Card</span>
              </div>
            </div>

            {/* ── Payment Method Toggle ── */}
            <div className="flex gap-2 p-1 bg-white/5 rounded-xl">
              <button onClick={() => setPayMethod('paypal')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  payMethod === 'paypal'
                    ? 'bg-emerald-600 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}>
                <CreditCard className="w-4 h-4" /> PayPal
              </button>
              <button onClick={() => setPayMethod('card')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  payMethod === 'card'
                    ? 'bg-emerald-600 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}>
                <CreditCard className="w-4 h-4" /> Visa/MC
              </button>
              <button onClick={() => setPayMethod('usdt')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  payMethod === 'usdt'
                    ? 'bg-emerald-600 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}>
                <Bitcoin className="w-4 h-4" /> USDT
              </button>
            </div>

            {/* ── PayPal Payment ── */}
            {payMethod === 'paypal' && (
              <>
                {/* Order Number */}
                <div className="p-3 bg-emerald-600/10 border border-emerald-500/20 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-emerald-200">📋 Order Number</p>
                    <span className="text-[10px] text-emerald-500 font-medium uppercase tracking-wider">Reference</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="text" value={orderNumber}
                      onChange={e => setOrderNumber(e.target.value)}
                      placeholder="Enter your order reference number"
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-mono bg-slate-900 border transition-all ${
                        orderNumber.trim()
                          ? 'border-emerald-500/30 text-emerald-300 focus:border-emerald-500/50'
                          : 'border-red-500/30 text-red-400 focus:border-red-500/50'
                      } focus:outline-none`} />
                    <button onClick={copyOrderNumber}
                      className="p-2 bg-white/5 hover:bg-white/10 rounded-lg transition-all">
                      {copied === 'order' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                    </button>
                  </div>
                </div>

                <button onClick={handleTopUp}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 rounded-xl font-medium transition-all shadow-lg shadow-emerald-500/25">
                  {topUpStatus === 'processing' ? (
                    <><Loader className="w-4 h-4 animate-spin" /> Processing...</>
                  ) : topUpStatus === 'success' ? (
                    <><Check className="w-4 h-4" /> Credit Added!</>
                  ) : (
                    <><CreditCard className="w-4 h-4" /> Add ${amount} Credit via PayPal</>
                  )}
                </button>
                <p className="text-xs text-slate-500 mt-3 text-center">
                  Secure payment processed by PayPal. Credit card accepted via guest checkout.
                </p>
              </>
            )}

            {/* ── KYC Check for Card/PayPal ── */}
            {(payMethod === 'card' || payMethod === 'paypal') && user && (!user.kycIdDocument || user.kycIdDocument !== 'approved') && (
              <div className="bg-amber-600/10 border border-amber-500/30 rounded-2xl p-5">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-amber-600/20 rounded-lg">
                    <Shield className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-sm">Identity Verification Required</p>
                    <p className="text-xs text-amber-200">Card and PayPal payments require a valid ID document verification.</p>
                  </div>
                </div>
                <Link to="/portal/kyc" className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm rounded-xl transition-all">
                  <Shield className="w-4 h-4" /> Verify Your Identity
                </Link>
              </div>
            )}

            {/* ── Stripe Card Payment ── */}
            {payMethod === 'card' && (!user || user.kycIdDocument === 'approved') && (
              <>
                {/* Order Number */}
                <div className="p-3 bg-indigo-600/10 border border-indigo-500/20 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-indigo-200">📋 Order Number</p>
                    <span className="text-[10px] text-indigo-500 font-medium uppercase tracking-wider">Reference</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="text" value={orderNumber}
                      onChange={e => setOrderNumber(e.target.value)}
                      placeholder="Enter your order reference number"
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-mono bg-slate-900 border transition-all ${
                        orderNumber.trim()
                          ? 'border-indigo-500/30 text-indigo-300 focus:border-indigo-500/50'
                          : 'border-red-500/30 text-red-400 focus:border-red-500/50'
                      } focus:outline-none`} />
                    <button onClick={copyOrderNumber}
                      className="p-2 bg-white/5 hover:bg-white/10 rounded-lg transition-all">
                      {copied === 'order' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                    </button>
                  </div>
                </div>

                {stripeReady ? (
                  <div className="bg-gradient-to-br from-indigo-600/10 to-purple-600/10 border border-indigo-500/20 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                        <CreditCard className="w-5 h-5 text-indigo-400" />
                      </div>
                      <div>
                        <p className="text-white font-semibold">Visa / Mastercard</p>
                        <p className="text-xs text-slate-400">Pay securely with your credit or debit card via Stripe.</p>
                      </div>
                    </div>

                    <button onClick={handleTopUp}
                      className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 rounded-xl font-medium transition-all shadow-lg shadow-indigo-500/25">
                      {topUpStatus === 'processing' ? (
                        <><Loader className="w-4 h-4 animate-spin" /> Processing...</>
                      ) : topUpStatus === 'success' ? (
                        <><Check className="w-4 h-4" /> Payment Successful!</>
                      ) : (
                        <><CreditCard className="w-4 h-4" /> Pay ${amount} with Card</>
                      )}
                    </button>

                    <div className="flex items-center justify-center gap-3 text-xs text-slate-500">
                      <span className="font-mono text-[11px] tracking-widest text-slate-400">VISA</span>
                      <span className="font-mono text-[11px] tracking-widest text-slate-400">MC</span>
                      <span>Powered by <span className="text-indigo-400">Stripe</span></span>
                    </div>
                    <p className="text-[11px] text-slate-600 text-center">🔒 Secured by Stripe. Your card details never touch our servers.</p>
                  </div>
                ) : (
                  <div className="bg-gradient-to-br from-indigo-600/10 to-purple-600/10 border border-indigo-500/20 rounded-xl p-5">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                        <Settings className="w-5 h-5 text-indigo-400" />
                      </div>
                      <div>
                        <p className="text-white font-semibold">Visa / Mastercard</p>
                        <p className="text-xs text-slate-400">Card payments via Stripe</p>
                      </div>
                    </div>
                    <div className="p-3 bg-yellow-600/10 border border-yellow-500/20 rounded-xl text-xs text-yellow-300">
                      Stripe not yet configured. Go to <span className="font-mono text-indigo-400">Admin → Settings → Payment & Deploy</span> to add your Stripe keys.
                    </div>
                    <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
                      Get your Stripe API key →
                    </a>
                  </div>
                )}
              </>
            )}

            {/* ── USDT (TRC20) Payment ── */}
            {payMethod === 'usdt' && (
              <>
                <div className="bg-gradient-to-br from-orange-600/10 to-yellow-600/10 border border-orange-500/20 rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center">
                      <Bitcoin className="w-5 h-5 text-orange-400" />
                    </div>
                    <div>
                      <p className="text-white font-semibold">USDT ({usdtNetwork})</p>
                      <p className="text-xs text-slate-400">No KYC required. Send USDT and provide your order number for instant credit.</p>
                    </div>
                  </div>

                  {/* ── Order Number — Mandatory ── */}
                  <div className="p-4 bg-cyan-600/10 border border-cyan-500/20 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-semibold text-cyan-200">
                        📋 Order Number <span className="text-red-400">*</span>
                      </p>
                      <span className="text-[10px] text-cyan-500 font-medium uppercase tracking-wider">Required</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="text" value={orderNumber}
                        onChange={e => setOrderNumber(e.target.value)}
                        placeholder="Enter your order reference number"
                        className={`flex-1 px-3 py-2.5 rounded-lg text-sm font-mono bg-slate-900 border transition-all ${
                          orderNumber.trim()
                            ? 'border-orange-500/30 text-orange-300 focus:border-orange-500/50'
                            : 'border-red-500/30 text-red-400 focus:border-red-500/50'
                        } focus:outline-none`} />
                      <button onClick={copyOrderNumber}
                        className="p-2.5 bg-white/5 hover:bg-white/10 rounded-lg transition-all">
                        {copied === 'order' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                      </button>
                    </div>
                    {!orderNumber.trim() && (
                      <p className="text-[11px] text-red-400 mt-1.5">Order number is required for payment processing.</p>
                    )}
                  </div>

                  {/* ── Wallet Address ── */}
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                    <p className="text-xs text-slate-500 mb-2">Wallet Address ({usdtNetwork})</p>
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      {/* QR Code */}
                      {qrDataUrl && (
                        <div className="flex-shrink-0 w-28 h-28 rounded-xl bg-white p-2 flex items-center justify-center">
                          <img src={qrDataUrl} alt="USDT Wallet QR" className="w-full h-full" />
                        </div>
                      )}
                      <div className="flex-1 w-full">
                        <div className="flex items-center gap-2 bg-slate-900 rounded-lg p-3 border border-white/5">
                          <code className="flex-1 text-sm font-mono text-orange-300 break-all">
                            {usdtWallet}
                          </code>
                          <button onClick={() => {navigator.clipboard.writeText(usdtWallet); setCopied('usdt'); setTimeout(() => setCopied(null), 2000);}}
                            className="flex-shrink-0 p-2 bg-white/5 hover:bg-white/10 rounded-lg transition-all">
                            {copied === 'usdt' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-600 mt-1.5">Scan this QR code with your wallet app to auto-fill the address</p>
                      </div>
                    </div>
                  </div>

                  {/* ── Instructions ── */}
                  <div className="space-y-2 text-xs text-slate-400">
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-[10px] flex-shrink-0">1</span>
                      Copy your <strong className="text-orange-300">Order Number</strong> above — you'll need it later
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-[10px] flex-shrink-0">2</span>
                      Send <span className="text-white font-mono">${amount.toFixed(2)} USDT</span> to the wallet address on <span className="text-orange-300">{usdtNetwork}</span> network
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-[10px] flex-shrink-0">3</span>
                      Email your <strong className="text-orange-300">Order Number: {orderNumber}</strong> and TXID to <strong className="text-cyan-400">info@net2app.com</strong> for instant credit
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-[10px] flex-shrink-0">4</span>
                      ⚠️ Only send <span className="text-orange-300">USDT on {usdtNetwork}</span> network. Other networks will be lost!
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-3 p-3 bg-white/5 rounded-xl">
                    <button onClick={() => {navigator.clipboard.writeText(usdtWallet); setCopied('usdt'); setTimeout(() => setCopied(null), 2000);}}
                      className="flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 rounded-xl text-sm font-medium transition-all shadow-lg shadow-orange-500/25">
                      {copied === 'usdt' ? <><Check className="w-4 h-4" /> Copied!</> : <><Copy className="w-4 h-4" /> Copy Wallet</>}
                    </button>
                    <button onClick={copyOrderNumber}
                      className="flex items-center gap-2 px-5 py-2.5 bg-cyan-600 hover:bg-cyan-700 rounded-xl text-sm font-medium transition-all shadow-lg shadow-cyan-500/25">
                      {copied === 'order' ? <><Check className="w-4 h-4" /> Copied!</> : <><Copy className="w-4 h-4" /> Copy Order #</>}
                    </button>
                  </div>
                  {/* ── View Confirmation + Email Buttons ── */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button onClick={() => {
                      localStorage.setItem('net2app_current_order', JSON.stringify({
                        orderNumber,
                        amount,
                        walletAddress: usdtWallet,
                        network: usdtNetwork,
                        date: new Date().toISOString().split('T')[0],
                        status: 'pending',
                        userEmail: user?.email,
                      }));
                      window.open('/portal/order-confirmation', '_blank');
                    }}
                      className="flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-medium transition-all">
                      <Download className="w-4 h-4 text-cyan-400" />
                      View Confirmation
                    </button>
                    <a href={`mailto:${user?.email || ''}?subject=${encodeURIComponent(`Order Confirmation — ${orderNumber}`)}&body=${encodeURIComponent(
`ORDER CONFIRMATION
${'='.repeat(50)}

Order Number: ${orderNumber}
Amount: $${amount.toFixed(2)} USDT
Network: ${usdtNetwork}
Date: ${new Date().toISOString().split('T')[0]}
Status: Pending

WALLET ADDRESS
${'-'.repeat(50)}
${usdtWallet}
${'-'.repeat(50)}

PAYMENT INSTRUCTIONS
${'-'.repeat(50)}
1. Send exactly $${amount.toFixed(2)} USDT on ${usdtNetwork} network to the wallet address above
2. Email your Order Number and TXID to info@net2app.com
3. Credit will be applied within minutes

⚠️ Only send USDT on ${usdtNetwork} network. Other networks will result in permanent loss.

Account: ${user?.email || '—'}
Balance: $${(user?.balance || 0).toFixed(2)}

— net2app.com
Powered by Tri Angle Trade Centre FZE LLC
`)}`}
                      className="flex items-center justify-center gap-2 px-4 py-3 bg-cyan-600/10 hover:bg-cyan-600/20 border border-cyan-500/20 rounded-xl text-sm font-medium transition-all">
                      <Mail className="w-4 h-4 text-cyan-400" />
                      Email Confirmation
                    </a>
                  </div>

                  <p className="text-[11px] text-slate-600 text-center">
                    Make sure to reference your <strong className="text-orange-300">Order Number: {orderNumber}</strong> when contacting support.
                  </p>
                </div>
              </>
            )}
          </div>

          {/* ── VOS3000 Software Products ── */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/30 to-purple-600/30 flex items-center justify-center">
                <Server className="w-5 h-5 text-violet-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">VOS3000 Installation</h3>
                <p className="text-xs text-slate-400">Purchase VOS3000 software licenses from your wallet balance.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {VOS3000_PRODUCTS.map(product => {
                const isOwned = purchased.includes(product.id);
                const balance = user?.balance || 0;
                const canAfford = balance >= product.price;
                const justPurchased = purchaseStatus === product.id;

                return (
                  <div key={product.id}
                    className={`relative p-5 rounded-xl border transition-all ${
                      isOwned
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : 'bg-white/[0.03] border-white/5 hover:border-violet-500/30'
                    }`}>
                    {/* Badge */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="px-2 py-0.5 bg-violet-500/20 rounded-md text-[10px] font-mono text-violet-300 font-semibold">
                          v{product.version}
                        </div>
                      </div>
                      {isOwned && (
                        <div className="px-2 py-0.5 bg-emerald-500/20 rounded-full text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Owned
                        </div>
                      )}
                    </div>

                    <h4 className="text-sm font-semibold text-white mb-1">{product.label}</h4>
                    <p className="text-[11px] text-slate-500 mb-4">{product.desc}</p>

                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-white">${product.price}</span>
                      {isOwned ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 rounded-lg text-xs text-emerald-400">
                          <Download className="w-3.5 h-3.5" /> Installed
                        </div>
                      ) : (
                        <button onClick={() => handlePurchaseProduct(product)}
                          disabled={!canAfford}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                            justPurchased
                              ? 'bg-emerald-600 text-white'
                              : canAfford
                                ? 'bg-violet-600 hover:bg-violet-700 text-white'
                                : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}>
                          {justPurchased ? (
                            <><CheckCircle2 className="w-3.5 h-3.5" /> Purchased!</>
                          ) : canAfford ? (
                            <><Download className="w-3.5 h-3.5" /> Purchase</>
                          ) : (
                            'Insufficient'
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bank Transfer Info */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Banknote className="w-4 h-4 text-slate-400" />
              Bank Transfer
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              For bank transfers, please email our billing team. Include your account email and payment receipt.
            </p>
            <button onClick={() => {navigator.clipboard.writeText('info@net2app.com'); setCopied('email'); setTimeout(() => setCopied(null), 2000);}}
              className="flex items-center gap-2 text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
              {copied === 'email' ? <><Check className="w-3 h-3" /> Copied!</> : <><Copy className="w-3 h-3" /> info@net2app.com</>}
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Cost Estimate */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4">Estimated Rent</h3>

            {/* Service type selector */}
            <div className="flex gap-1.5 mb-4">
              {(Object.keys(PORT_RATES) as Array<keyof typeof PORT_RATES>).map(key => {
                const srv = PORT_RATES[key];
                return (
                  <button key={key} onClick={() => setBillingService(key)}
                    className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                      billingService === key
                        ? 'bg-cyan-600/30 text-cyan-300 border border-cyan-500/30'
                        : 'bg-white/5 text-slate-500 hover:text-slate-300'
                    }`}>
                    {srv.label.split(' ')[0]}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Service</span>
                <span className="text-white font-mono">{selectedRate.label}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Ports</span>
                <span className="text-white font-mono">{ports}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Per-Port Rate</span>
                <span className="text-white font-mono">${selectedRate.price.toFixed(2)}/mo</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">Monthly Total</span>
                <span className="text-emerald-400 font-bold font-mono">${monthlyCost}</span>
              </div>
              <div className="flex justify-between py-0 text-xs text-slate-600">
                <span>Yearly</span>
                <span className="font-mono">${yearlyCost}</span>
              </div>
            </div>
          </div>

          {/* VOS Rental */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Server className="w-4 h-4 text-violet-400" />
              VOS Rental
            </h3>

            <div className="space-y-2 mb-4">
              {VOS_RENTAL_TIERS.map(tier => (
                <button key={tier.id} onClick={() => setSelectedVosTier(tier.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all ${
                    selectedVosTier === tier.id
                      ? 'bg-violet-600/20 text-violet-200 border border-violet-500/30'
                      : 'bg-white/5 text-slate-400 border border-transparent hover:bg-white/10'
                  }`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{tier.label}</span>
                  </div>
                  <span className="font-mono font-semibold">${tier.price}/mo</span>
                </button>
              ))}
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Tier</span>
                <span className="text-white font-mono">{currentVosTier.label}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Concurrent Calls</span>
                <span className="text-white font-mono">{currentVosTier.cc.toLocaleString()} CC</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">Monthly</span>
                <span className="text-emerald-400 font-bold font-mono">${vosMonthlyCost}/mo</span>
              </div>
              <div className="flex justify-between py-0 text-xs text-slate-600">
                <span>Yearly</span>
                <span className="font-mono">${vosYearlyCost}/yr</span>
              </div>
            </div>
          </div>

          {/* Net2app Blast Rental */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-cyan-400" />
              Net2app Blast
            </h3>

            <div className="space-y-2 mb-4">
              {BLAST_RENTAL_TIERS.map(tier => (
                <button key={tier.id} onClick={() => setSelectedBlastTier(tier.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all ${
                    selectedBlastTier === tier.id
                      ? 'bg-cyan-600/20 text-cyan-200 border border-cyan-500/30'
                      : 'bg-white/5 text-slate-400 border border-transparent hover:bg-white/10'
                  }`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{tier.label}</span>
                    {tier.isCustom && (
                      <span className="text-[9px] text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded-full font-medium">Custom</span>
                    )}
                  </div>
                  <span className="font-mono font-semibold">${tier.price}/mo</span>
                </button>
              ))}
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Tier</span>
                <span className="text-white font-mono">{currentBlastTier.label}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Volume</span>
                <span className="text-white font-mono">{currentBlastTier.volume}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">Monthly</span>
                <span className="text-emerald-400 font-bold font-mono">${blastMonthlyCost}/mo</span>
              </div>
              <div className="flex justify-between py-0 text-xs text-slate-600">
                <span>Yearly</span>
                <span className="font-mono">${blastYearlyCost}/yr</span>
              </div>
            </div>
          </div>

          {/* Netapp Pro Rental */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-amber-400" />
              Netapp Pro
            </h3>

            <div className="space-y-2 mb-4">
              {PRO_RENTAL_TIERS.map(tier => (
                <button key={tier.id} onClick={() => setSelectedProTier(tier.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all ${
                    selectedProTier === tier.id
                      ? 'bg-amber-600/20 text-amber-200 border border-amber-500/30'
                      : 'bg-white/5 text-slate-400 border border-transparent hover:bg-white/10'
                  }`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{tier.label}</span>
                    {tier.isCustom && (
                      <span className="text-[9px] text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded-full font-medium">Custom</span>
                    )}
                  </div>
                  <span className="font-mono font-semibold">${tier.price}/mo</span>
                </button>
              ))}
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Tier</span>
                <span className="text-white font-mono">{currentProTier.label}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Volume</span>
                <span className="text-white font-mono">{currentProTier.volume}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">Monthly</span>
                <span className="text-emerald-400 font-bold font-mono">${proMonthlyCost}/mo</span>
              </div>
              <div className="flex justify-between py-0 text-xs text-slate-600">
                <span>Yearly</span>
                <span className="font-mono">${proYearlyCost}/yr</span>
              </div>
            </div>
          </div>

          {/* Transactions */}
          <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4">Recent Transactions</h3>
            <div className="space-y-1">
              {transactions.slice(0, 15).map(tx => (
                <div key={tx.id} className="py-2.5 border-b border-white/5 last:border-0">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{tx.desc}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-slate-500">{tx.date}</span>
                        {tx.orderNumber && (
                          <span className="text-[10px] font-mono text-orange-400/80 truncate">
                            #{tx.orderNumber}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                      {tx.method === 'usdt' && tx.orderNumber && (
                        <button onClick={() => {
                          localStorage.setItem('net2app_current_order', JSON.stringify({
                            orderNumber: tx.orderNumber,
                            amount: tx.amount,
                            walletAddress: tx.walletAddress || usdtWallet,
                            network: tx.network || usdtNetwork,
                            date: tx.date,
                            status: tx.status,
                            userEmail: user?.email,
                          }));
                          window.open('/portal/order-confirmation', '_blank');
                        }}
                          className="text-[10px] px-2 py-1 bg-orange-600/10 hover:bg-orange-600/20 border border-orange-500/20 rounded-md text-orange-300 transition-all">
                          View
                        </button>
                      )}
                      <div className={`text-right ${tx.amount > 0 ? 'text-emerald-400' : 'text-slate-400'}`}>
                        <p className="text-sm font-mono">{tx.amount > 0 ? '+' : ''}{tx.amount.toFixed(2)}</p>
                        <p className={`text-[10px] uppercase tracking-wider ${tx.status === 'pending' ? 'text-amber-400/70' : 'text-emerald-500/70'}`}>
                          {tx.status === 'pending' ? 'Pending' : 'Completed'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {transactions.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-4">No transactions yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
