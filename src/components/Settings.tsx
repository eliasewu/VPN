import { useState, useEffect } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import type { Promotion } from '../types';
import { Lock, Tag, Edit2, Trash2, MessageSquare } from 'lucide-react';
import { 
  Settings as SettingsIcon,
  Save,
  User,
  Mail,
  Clock,
  Server,
  Shield,
  LogOut,
  Wifi,
  RotateCcw,
  Database,
  CheckCircle,
  AlertCircle,
  Loader,
  Send,
  Eye,
  EyeOff,
  X,
  CreditCard,
  Bitcoin,
  Globe,
  Link2,
  Zap
} from 'lucide-react';

function EmailLogsPanel({ authApi }: { authApi: string }) {
  const [logs, setLogs] = useState<{ id: string; template_type: string; to_email: string; subject: string; status: string; error_message: string | null; sent_at: string }[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const pageSize = 20;

  useEffect(() => {
    const loadLogs = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('vpnnet_session');
        const session = token ? JSON.parse(token) : null;
        if (!session?.token) return;
        const params = new URLSearchParams({ limit: String(pageSize), offset: String(page * pageSize) });
        if (filter) params.set('type', filter);
        if (search) params.set('q', search);
        const res = await fetch(`${authApi}/admin/email-logs?${params}`, { headers: { Authorization: `Bearer ${session.token}` } });
        const data = await res.json();
        if (data.success) { setLogs(data.logs); setTotal(data.total); }
      } catch {}
      setLoading(false);
    };
    loadLogs();
  }, [page, filter, search, authApi]);

  const typeColor = (t: string) => {
    if (t.includes('verification')) return 'text-cyan-400 bg-cyan-500/10';
    if (t.includes('password_reset')) return 'text-amber-400 bg-amber-500/10';
    if (t.includes('welcome')) return 'text-emerald-400 bg-emerald-500/10';
    return 'text-purple-400 bg-purple-500/10';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0); }}
          className="px-3 py-2 bg-white/10 border border-white/20 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All types</option>
          <option value="verification">Verification</option>
          <option value="password_reset">Password Reset</option>
          <option value="welcome">Welcome</option>
          <option value="notification">Notification</option>
        </select>
        <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          placeholder="Search email or subject..."
          className="px-3 py-2 bg-white/10 border border-white/20 rounded-xl text-white text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500 w-56" />
        <span className="text-blue-300/60 text-sm ml-auto">{total} total</span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8"><Loader className="w-5 h-5 animate-spin text-blue-400" /></div>
      ) : logs.length === 0 ? (
        <p className="text-blue-300/50 text-sm py-4">No emails sent yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-blue-300/70 text-left border-b border-white/10">
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium">Type</th>
                <th className="pb-2 font-medium">To</th>
                <th className="pb-2 font-medium">Subject</th>
                <th className="pb-2 font-medium">Sent At</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="py-2 pr-3">
                    {log.status === 'sent' ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-red-400" />}
                  </td>
                  <td className="py-2 pr-3">
                    <span className={`px-2 py-0.5 rounded-lg text-xs font-medium ${typeColor(log.template_type)}`}>{log.template_type.replace('_', ' ')}</span>
                  </td>
                  <td className="py-2 pr-3 text-blue-200 font-mono text-xs">{log.to_email}</td>
                  <td className="py-2 pr-3 text-white/80 max-w-xs truncate">{log.subject}</td>
                  <td className="py-2 text-blue-300/60 text-xs whitespace-nowrap">{new Date(log.sent_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > pageSize && (
        <div className="flex items-center gap-3 pt-2">
          <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
            className="px-3 py-1 bg-white/10 hover:bg-white/20 disabled:opacity-30 rounded-lg text-white text-sm">Prev</button>
          <span className="text-blue-300/60 text-sm">Page {page + 1} of {Math.ceil(total / pageSize)}</span>
          <button onClick={() => setPage(p => p + 1)} disabled={(page + 1) * pageSize >= total}
            className="px-3 py-1 bg-white/10 hover:bg-white/20 disabled:opacity-30 rounded-lg text-white text-sm">Next</button>
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  const { settings, updateSettings, sipNumbers, addSIPNumber, deleteSIPNumber, extensions, addExtension, deleteExtension } = useData();
  const { user, logout, isSuperAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<'general' | 'network' | 'email' | 'payment' | 'promotions' | 'account'>('general');

  // Payment config state
  const [paymentForm, setPaymentForm] = useState({
    stripePublishableKey: '',
    stripeSecretKey: '',
    stripeWebhookSecret: '',
    usdtWalletAddress: 'TRn9FNxxYUCwLv7WYvnsxwyicbxx6tTH4R',
    usdtNetwork: 'TRC20',
    smsDeployUrl: '',
    vosDeployUrl: '',
    vpnServerIp: '51.161.45.126',
    vpnWireguardPort: '51820',
  });
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [showStripeSecret, setShowStripeSecret] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<'idle' | 'verifying'>('idle');
  const [pendingPaymentSave, setPendingPaymentSave] = useState(false);
  // ── Promotions State ──
  const PROMOTIONS_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/admin/promotions' : '/api/admin/promotions';
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [promoStatus, setPromoStatus] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'error'>('idle');
  const [promoMessage, setPromoMessage] = useState('');
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null);
  const [promoForm, setPromoForm] = useState({ name: '', service: 'blast' as 'blast' | 'pro', volume: '5M', label: '', price: 150, maxUses: 0, startsAt: '', expiresAt: '', active: true });

  const loadPromotions = async () => {
    try {
      const token = localStorage.getItem('vpnnet_session');
      const session = token ? JSON.parse(token) : null;
      if (!session?.token) return;
      const res = await fetch(PROMOTIONS_API, { headers: { Authorization: `Bearer ${session.token}` } });
      const data = await res.json();
      if (data.success) setPromotions(data.promotions);
    } catch {}
  };

  // ── Sync State ──
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'done' | 'error'>('idle');
  const [syncResult, setSyncResult] = useState<{ added?: number; total?: number; error?: string }>({});

  // SMTP state
  const AUTH_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/auth' : '/api/auth';
  const [smtpForm, setSmtpForm] = useState({ host: '', port: 587, user: '', pass: '', from: 'noreply@net2app.com', baseUrl: window.location.origin });
  const [smtpStatus, setSmtpStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [smtpTestStatus, setSmtpTestStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [smtpTestEmail, setSmtpTestEmail] = useState('');
  const [smtpMessage, setSmtpMessage] = useState('');
  const [showSmtpPass, setShowSmtpPass] = useState(false);

  // Email template state
  const [emailTmplType, setEmailTmplType] = useState<'verification' | 'password_reset' | 'welcome' | 'notification'>('verification');
  const [emailTmplTypeLabels, setEmailTmplTypeLabels] = useState<Record<string, string>>({});
  const [emailTmpl, setEmailTmpl] = useState({ subject: '', heading: '', body: '', buttonText: '', footer: '', brandName: '', primaryColor: '#06b6d4', secondaryColor: '#2563eb', logoUrl: '', bannerUrl: '' });
  const [emailTmplDefaults, setEmailTmplDefaults] = useState({ subject: '', heading: '', body: '', buttonText: '', footer: '', brandName: '', primaryColor: '', secondaryColor: '', logoUrl: '', bannerUrl: '' });
  const [emailTmplStatus, setEmailTmplStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [emailTmplMessage, setEmailTmplMessage] = useState('');
  const [emailPreview, setEmailPreview] = useState<{ html: string; subject: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const [formData, setFormData] = useState({
    bangladeshDefaultPort: settings?.bangladeshDefaultPort || 5080,
    indiaDefaultPort: settings?.indiaDefaultPort || 5090,
    wireGuardServerIp: settings?.wireGuardServerIp || '10.0.0.1',
    asteriskServerIp: settings?.asteriskServerIp || '51.161.45.126',
    adminEmail: settings?.adminEmail || 'info@net2app.com',
    timezone: settings?.timezone || 'Asia/Dhaka',
    sessionTimeout: settings?.sessionTimeout || 3600,
  });

  // Load SMTP + template settings from API on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const token = localStorage.getItem('vpnnet_session');
        const session = token ? JSON.parse(token) : null;
        if (!session?.token) return;
        const headers = { Authorization: `Bearer ${session.token}` };

        const [smtpRes, tmplRes, paymentRes] = await Promise.all([
          fetch(`${AUTH_API}/admin/smtp`, { headers }),
          fetch(`${AUTH_API}/admin/email-template`, { headers }),
          fetch(`${AUTH_API}/admin/payment-config`, { headers }),
        ]);

        const smtpData = await smtpRes.json();
        if (smtpData.success && smtpData.smtp) {
          setSmtpForm({
            host: smtpData.smtp.host || '',
            port: smtpData.smtp.port || 587,
            user: smtpData.smtp.user || '',
            pass: smtpData.smtp.pass || '',
            from: smtpData.smtp.from || 'noreply@net2app.com',
            baseUrl: smtpData.smtp.baseUrl || '',
          });
        }

        const tmplData = await tmplRes.json();
        if (tmplData.success && tmplData.template) {
          setEmailTmpl(tmplData.template);
          setEmailTmplDefaults(tmplData.defaults);
          if (tmplData.typeLabels) setEmailTmplTypeLabels(tmplData.typeLabels);
        }

        const paymentData = await paymentRes.json();
        if (paymentData.success && paymentData.payment) {
          setPaymentForm({
            stripePublishableKey: paymentData.payment.stripePublishableKey || '',
            stripeSecretKey: paymentData.payment.stripeSecretKey || '',
            stripeWebhookSecret: paymentData.payment.stripeWebhookSecret || '',
            usdtWalletAddress: paymentData.payment.usdtWalletAddress || 'TRn9FNxxYUCwLv7WYvnsxwyicbxx6tTH4R',
            usdtNetwork: paymentData.payment.usdtNetwork || 'TRC20',
            smsDeployUrl: paymentData.payment.smsDeployUrl || '',
            vosDeployUrl: paymentData.payment.vosDeployUrl || '',
            vpnServerIp: paymentData.payment.vpnServerIp || '51.161.45.126',
            vpnWireguardPort: paymentData.payment.vpnWireguardPort || '51820',
          });
        }
      } catch {}
    };
    loadSettings();
  }, []);

  // Load template when type changes
  useEffect(() => {
    const loadTemplate = async () => {
      try {
        const token = localStorage.getItem('vpnnet_session');
        const session = token ? JSON.parse(token) : null;
        if (!session?.token) return;
        const headers = { Authorization: `Bearer ${session.token}` };
        const res = await fetch(`${AUTH_API}/admin/email-template?type=${emailTmplType}`, { headers });
        const data = await res.json();
        if (data.success && data.template) {
          setEmailTmpl(data.template);
          setEmailTmplDefaults(data.defaults);
        }
      } catch {}
    };
    loadTemplate();
  }, [emailTmplType]);

  const handleSave = () => {
    updateSettings(formData);
    alert('Settings saved successfully!');
  };

  const handlePaymentSave = async () => {
    if (!adminPassword) { setPasswordError('Please enter your password'); return; }
    setPasswordStatus('verifying');
    setPasswordError('');
    setPaymentStatus('saving');
    setPaymentMessage('');
    setShowPasswordModal(false);
    try {
      const token = localStorage.getItem('vpnnet_session');
      const session = token ? JSON.parse(token) : null;
      if (!session?.token) { setPaymentStatus('error'); setPaymentMessage('Not authenticated'); return; }
      const res = await fetch(`${AUTH_API}/admin/payment-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ ...paymentForm, adminPassword }),
      });
      const data = await res.json();
      if (data.success) { setPaymentStatus('saved'); setPaymentMessage('Payment & deploy settings saved!'); }
      else { setPaymentStatus('error'); setPaymentMessage(data.message || 'Failed to save'); setPasswordError(data.message || 'Incorrect password'); }
    } catch { setPaymentStatus('error'); setPaymentMessage('Connection failed'); setPasswordError('Connection failed'); }
    setPasswordStatus('idle');
    setPendingPaymentSave(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Settings</h1>
        <p className="text-blue-200">System configuration and preferences</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/10 overflow-x-auto">
        <button onClick={() => setActiveTab('general')} className={`px-6 py-3 font-medium transition-all whitespace-nowrap ${activeTab === 'general' ? 'text-white border-b-2 border-blue-500' : 'text-blue-300 hover:text-white'}`}>General</button>
        <button onClick={() => setActiveTab('network')} className={`px-6 py-3 font-medium transition-all whitespace-nowrap ${activeTab === 'network' ? 'text-white border-b-2 border-blue-500' : 'text-blue-300 hover:text-white'}`}>Network</button>
        <button onClick={() => setActiveTab('email')} className={`px-6 py-3 font-medium transition-all whitespace-nowrap ${activeTab === 'email' ? 'text-white border-b-2 border-blue-500' : 'text-blue-300 hover:text-white'}`}>Email</button>
        {isSuperAdmin && (
          <button onClick={() => setActiveTab('payment')} className={`px-6 py-3 font-medium transition-all whitespace-nowrap ${activeTab === 'payment' ? 'text-white border-b-2 border-blue-500' : 'text-blue-300 hover:text-white'}`}><span className="flex items-center gap-2"><CreditCard className="w-4 h-4" /> Payment & Deploy</span></button>
        )}
        {isSuperAdmin && (
          <button onClick={() => { setActiveTab('promotions'); loadPromotions(); }} className={`px-6 py-3 font-medium transition-all whitespace-nowrap ${activeTab === 'promotions' ? 'text-white border-b-2 border-blue-500' : 'text-blue-300 hover:text-white'}`}><span className="flex items-center gap-2"><Tag className="w-4 h-4" /> Promotions</span></button>
        )}
        <button onClick={() => setActiveTab('account')} className={`px-6 py-3 font-medium transition-all whitespace-nowrap ${activeTab === 'account' ? 'text-white border-b-2 border-blue-500' : 'text-blue-300 hover:text-white'}`}>Account</button>
      </div>

      {/* General Settings */}
      {activeTab === 'general' && (
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6 space-y-6">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <SettingsIcon className="w-5 h-5" />
            General Settings
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Clock className="w-4 h-4 inline mr-2" />
                Timezone
              </label>
              <select
                value={formData.timezone}
                onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Asia/Dhaka">Asia/Dhaka (BDT)</option>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Mail className="w-4 h-4 inline mr-2" />
                Admin Email
              </label>
              <input
                type="email"
                value={formData.adminEmail}
                onChange={(e) => setFormData({ ...formData, adminEmail: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Clock className="w-4 h-4 inline mr-2" />
                Session Timeout (seconds)
              </label>
              <input
                type="number"
                value={formData.sessionTimeout}
                onChange={(e) => setFormData({ ...formData, sessionTimeout: parseInt(e.target.value) })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-500/30"
            >
              <Save className="w-5 h-5" />
              Save Settings
            </button>
          </div>
        </div>
      )}

      {/* Network Settings */}
      {activeTab === 'network' && (
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6 space-y-6">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Server className="w-5 h-5" />
            Network Configuration
          </h2>

          <div className="bg-yellow-600/20 border border-yellow-500/30 rounded-xl p-4">
            <p className="text-yellow-200 text-sm">
              Configure network settings for Bangladesh and India SIP infrastructure.
              These settings are used for WireGuard tunnels and Asterisk configuration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Shield className="w-4 h-4 inline mr-2" />
                WireGuard Server IP
              </label>
              <input
                type="text"
                value={formData.wireGuardServerIp}
                onChange={(e) => setFormData({ ...formData, wireGuardServerIp: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., 10.0.0.1"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Server className="w-4 h-4 inline mr-2" />
                Asterisk Server IP
              </label>
              <input
                type="text"
                value={formData.asteriskServerIp}
                onChange={(e) => setFormData({ ...formData, asteriskServerIp: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., 192.168.1.100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-green-200 mb-2">
                🇧🇩 Bangladesh Default SIP Port
              </label>
              <input
                type="number"
                value={formData.bangladeshDefaultPort}
                onChange={(e) => setFormData({ ...formData, bangladeshDefaultPort: parseInt(e.target.value) })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="e.g., 5080"
              />
              <p className="text-green-200/70 text-sm mt-2">
                Port 5060 is blocked in Bangladesh. Use 5080, 5081, or 5082.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-orange-200 mb-2">
                🇮🇳 India Default SIP Port
              </label>
              <input
                type="number"
                value={formData.indiaDefaultPort}
                onChange={(e) => setFormData({ ...formData, indiaDefaultPort: parseInt(e.target.value) })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="e.g., 5090"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 pt-4 border-t border-white/10">
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-500/30"
            >
              <Save className="w-5 h-5" />
              Save Network Settings
            </button>
            <button
              onClick={async () => {
                try {
                  const res = await fetch('https://api.ipify.org?format=json');
                  const data = await res.json();
                  setFormData(prev => ({ ...prev, asteriskServerIp: data.ip }));
                } catch {
                  alert('Could not auto-detect IP. Try curl ifconfig.me');
                }
              }}
              className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-green-500/30"
            >
              <Wifi className="w-5 h-5" />
              Auto-Detect IP
            </button>
          </div>

          {/* ── Kamailio Sync ── */}
          <div className="border-t border-white/10 pt-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-4">
              <Database className="w-5 h-5 text-emerald-400" />
              Kamailio Subscriber Sync
            </h3>
            <p className="text-blue-200 text-sm mb-4">
              Pull live subscriber list from the Kamailio SQLite database and sync it with the dashboard.
              Extensions and SIP numbers will be updated to match the database.
            </p>

            <div className="flex items-center gap-4">
              <button
                onClick={async () => {
                  if (!confirm('Replace all existing SIP numbers and extensions with data from Kamailio? This cannot be undone.')) return;
                  setSyncState('syncing');
                  setSyncResult({});
                  try {
                    const res = await fetch('http://127.0.0.1:3001/api/kamailio/subscribers');
                    if (!res.ok) throw new Error('API returned ' + res.status);
                    const data = await res.json();
                    
                    // Prepare new entries from Kamailio DB
                    const newIps: any[] = [];
                    const newExts: any[] = [];
                    const serverIp = settings?.asteriskServerIp || '51.161.45.126';
                    
                    data.subscribers.forEach((s: any) => {
                      const isBD = s.username.startsWith('096');
                      const isIN = s.username.startsWith('+91') || s.username.startsWith('0091');
                      const isExt = s.username.startsWith('200') || s.username.startsWith('201');
                      
                      if (isBD && !isExt) {
                        newIps.push({
                          number: s.username, username: s.username, password: s.password,
                          sipServer: serverIp, ipAddress: serverIp,
                          port: 5060, country: 'bangladesh', status: 'active',
                          prefix: '097', tenantId: 't1',
                        });
                      }
                      if (isIN) {
                        newIps.push({
                          number: s.username, username: s.username, password: s.password,
                          sipServer: serverIp, ipAddress: serverIp,
                          port: 5060, country: 'india', status: 'active',
                          prefix: '0091', tenantId: 't2',
                        });
                      }
                      if (isExt) {
                        newExts.push({
                          extension: s.username, name: `Synced ${s.username}`,
                          password: s.password, context: 'bangladesh-inbound',
                          nat: true, qualify: true, dtmfMode: 'rfc2833',
                          transport: 'udp', status: 'active',
                          codecs: ['ulaw', 'alaw'],
                          callerid: `"Synced ${s.username}" <${s.username}>`,
                          maxContacts: 2, tenantId: 't1', email: s.email_address,
                        });
                      }
                    });
                    
                    // Only clear and re-add after data is ready
                    sipNumbers.forEach(n => deleteSIPNumber(n.id));
                    extensions.forEach(e => deleteExtension(e.id));
                    newIps.forEach(ip => addSIPNumber(ip));
                    newExts.forEach(ext => addExtension(ext));
                    
                    setSyncState('done');
                    setSyncResult({ added: newIps.length + newExts.length, total: data.count });
                  } catch (err: any) {
                    setSyncState('error');
                    setSyncResult({ error: err.message || 'Connection failed' });
                  }
                }}
                disabled={syncState === 'syncing'}
                className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium rounded-xl transition-all shadow-lg shadow-emerald-500/30"
              >
                {syncState === 'syncing' ? (
                  <><Loader className="w-5 h-5 animate-spin" /> Syncing...</>
                ) : (
                  <><Database className="w-5 h-5" /> Sync from Kamailio</>
                )}
              </button>

              {syncState === 'done' && (
                <span className="flex items-center gap-2 text-emerald-400 text-sm">
                  <CheckCircle className="w-4 h-4" />
                  Synced {syncResult.added} items from {syncResult.total} subscribers
                </span>
              )}
              {syncState === 'error' && (
                <span className="flex items-center gap-2 text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  {syncResult.error || 'Sync failed'}
                </span>
              )}
            </div>

            <p className="text-blue-300/70 text-xs mt-3">
              API server runs on port 3001 — reads directly from <span className="font-mono">/var/lib/kamailio/kamailio.db</span>
            </p>
          </div>
        </div>
      )}

      {/* Email Settings */}
      {activeTab === 'email' && (
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6 space-y-6">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Email (SMTP) Configuration
          </h2>

          <div className="bg-blue-600/20 border border-blue-500/30 rounded-xl p-4">
            <p className="text-blue-200 text-sm">
              Configure your outgoing email server for verification emails and notifications.
              Save settings, then use "Send Test Email" to verify everything works.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Server className="w-4 h-4 inline mr-2" />
                SMTP Host
              </label>
              <input
                type="text"
                value={smtpForm.host}
                onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., smtp.gmail.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Server className="w-4 h-4 inline mr-2" />
                SMTP Port
              </label>
              <input
                type="number"
                value={smtpForm.port}
                onChange={(e) => setSmtpForm({ ...smtpForm, port: parseInt(e.target.value) || 587 })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="587"
              />
              <p className="text-blue-300/60 text-xs mt-1">Use 587 for TLS, 465 for SSL, 25 for plain</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <User className="w-4 h-4 inline mr-2" />
                SMTP Username
              </label>
              <input
                type="text"
                value={smtpForm.user}
                onChange={(e) => setSmtpForm({ ...smtpForm, user: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="your@email.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Shield className="w-4 h-4 inline mr-2" />
                SMTP Password
              </label>
              <div className="relative">
                <input
                  type={showSmtpPass ? 'text' : 'password'}
                  value={smtpForm.pass}
                  onChange={(e) => setSmtpForm({ ...smtpForm, pass: e.target.value })}
                  className="w-full px-4 py-3 pr-10 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder={smtpForm.pass === '••••••••' ? 'Saved (leave blank to keep)' : 'Your SMTP password'}
                />
                <button type="button" onClick={() => setShowSmtpPass(!showSmtpPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-300 hover:text-white">
                  {showSmtpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-blue-300/60 text-xs mt-1">Leave blank to keep current password</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Mail className="w-4 h-4 inline mr-2" />
                From Address
              </label>
              <input
                type="email"
                value={smtpForm.from}
                onChange={(e) => setSmtpForm({ ...smtpForm, from: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="noreply@net2app.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-blue-200 mb-2">
                <Wifi className="w-4 h-4 inline mr-2" />
                Base URL (for verification links)
              </label>
              <input
                type="url"
                value={smtpForm.baseUrl}
                onChange={(e) => setSmtpForm({ ...smtpForm, baseUrl: e.target.value })}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="https://net2app.com"
              />
            </div>
          </div>

          {smtpMessage && (
            <div className={`flex items-center gap-2 p-3 rounded-xl text-sm ${
              smtpStatus === 'saved' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' :
              smtpTestStatus === 'sent' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' :
              'bg-red-500/10 border border-red-500/20 text-red-400'
            }`}
            >
              {smtpStatus === 'saved' || smtpTestStatus === 'sent' ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
              {smtpMessage}
            </div>
          )}

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-4">
            <button
              onClick={async () => {
                setSmtpStatus('saving');
                setSmtpMessage('');
                try {
                  const token = localStorage.getItem('vpnnet_session');
                  const session = token ? JSON.parse(token) : null;
                  if (!session?.token) { setSmtpStatus('error'); setSmtpMessage('Not authenticated'); return; }
                  const res = await fetch(`${AUTH_API}/admin/smtp`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                    body: JSON.stringify(smtpForm),
                  });
                  const data = await res.json();
                  if (data.success) { setSmtpStatus('saved'); setSmtpMessage('SMTP settings saved! Email service restarted.'); }
                  else { setSmtpStatus('error'); setSmtpMessage(data.message || 'Failed to save'); }
                } catch (err) {
                  setSmtpStatus('error'); setSmtpMessage('Connection failed — is the auth server running?');
                }
              }}
              disabled={smtpStatus === 'saving'}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-500/30"
            >
              {smtpStatus === 'saving' ? <><Loader className="w-5 h-5 animate-spin" /> Saving...</> : <><Save className="w-5 h-5" /> Save SMTP Settings</>}
            </button>

            <button
              onClick={async () => {
                if (!smtpForm.user) { setSmtpMessage('Enter SMTP username first'); return; }
                setSmtpTestStatus('sending');
                setSmtpMessage('');
                try {
                  const token = localStorage.getItem('vpnnet_session');
                  const session = token ? JSON.parse(token) : null;
                  if (!session?.token) { setSmtpTestStatus('error'); setSmtpMessage('Not authenticated'); return; }
                  const res = await fetch(`${AUTH_API}/admin/smtp/test`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                    body: JSON.stringify({ email: smtpTestEmail || smtpForm.user }),
                  });
                  const data = await res.json();
                  if (data.success) { setSmtpTestStatus('sent'); setSmtpMessage(data.message); }
                  else { setSmtpTestStatus('error'); setSmtpMessage(data.message || 'Test failed'); }
                } catch {
                  setSmtpTestStatus('error'); setSmtpMessage('Connection failed');
                }
              }}
              disabled={smtpTestStatus === 'sending'}
              className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium rounded-xl transition-all shadow-lg shadow-emerald-500/30"
            >
              {smtpTestStatus === 'sending' ? <><Loader className="w-5 h-5 animate-spin" /> Sending...</> : <><Send className="w-5 h-5" /> Send Test Email</>}
            </button>

            <input
              type="email"
              value={smtpTestEmail}
              onChange={(e) => setSmtpTestEmail(e.target.value)}
              className="px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
              placeholder="Test recipient (optional)"
            />
          </div>

          {/* ── Email Template Editor ── */}
          <div className="border-t border-white/10 pt-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-2">
              <Mail className="w-5 h-5 text-cyan-400" />
              Email Templates
            </h3>
            <p className="text-blue-300/60 text-sm mb-4">
              Customize emails sent to users. Use {'{{brand}}'} for brand name, {'{{email}}'} for recipient, {'{{verifyUrl}}'} for the link.
            </p>

            {/* Template type selector */}
            <div className="flex flex-wrap gap-2 mb-6">
              {(['verification', 'password_reset', 'welcome', 'notification'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setEmailTmplType(type)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    emailTmplType === type
                      ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30'
                      : 'bg-white/10 text-blue-300 hover:bg-white/20 border border-white/10'
                  }`}
                >
                  {emailTmplTypeLabels[type] || type.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-blue-200 mb-2">Banner Image URL (full-width header)</label>
                <input type="url" value={emailTmpl.bannerUrl} onChange={(e) => setEmailTmpl({ ...emailTmpl, bannerUrl: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="https://example.com/banner.jpg (leave empty for no banner)" />
                {emailTmpl.bannerUrl && (emailTmpl.bannerUrl.startsWith('http://') || emailTmpl.bannerUrl.startsWith('https://')) && (
                  <div className="mt-2 rounded-xl overflow-hidden">
                    <img src={emailTmpl.bannerUrl} alt="Banner preview" className="w-full h-24 object-cover rounded-xl" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  </div>
                )}
                {emailTmpl.bannerUrl && !emailTmpl.bannerUrl.startsWith('http://') && !emailTmpl.bannerUrl.startsWith('https://') && (
                  <p className="text-amber-400/80 text-xs mt-1">URL must start with https:// or http://</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-blue-200 mb-2">Logo URL</label>
                <input type="url" value={emailTmpl.logoUrl} onChange={(e) => setEmailTmpl({ ...emailTmpl, logoUrl: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="https://example.com/logo.png (leave empty for no logo)" />
                {emailTmpl.logoUrl && (emailTmpl.logoUrl.startsWith('http://') || emailTmpl.logoUrl.startsWith('https://')) && (
                  <div className="mt-2 p-3 bg-white/5 rounded-xl inline-block">
                    <img src={emailTmpl.logoUrl} alt="Logo preview" className="max-h-16" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  </div>
                )}
                {emailTmpl.logoUrl && !emailTmpl.logoUrl.startsWith('http://') && !emailTmpl.logoUrl.startsWith('https://') && (
                  <p className="text-amber-400/80 text-xs mt-1">URL must start with https:// or http://</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-200 mb-2">Brand Name</label>
                <input type="text" value={emailTmpl.brandName} onChange={(e) => setEmailTmpl({ ...emailTmpl, brandName: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="net2app.com" />
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-200 mb-2">Email Subject</label>
                <input type="text" value={emailTmpl.subject} onChange={(e) => setEmailTmpl({ ...emailTmpl, subject: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Verify Your {{brand}} Account" />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-blue-200 mb-2">Heading</label>
                <input type="text" value={emailTmpl.heading} onChange={(e) => setEmailTmpl({ ...emailTmpl, heading: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Welcome to {{brand}}!" />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-blue-200 mb-2">Body Text</label>
                <textarea value={emailTmpl.body} onChange={(e) => setEmailTmpl({ ...emailTmpl, body: e.target.value })} rows={3}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="Thank you for registering..." />
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-200 mb-2">Button Text</label>
                <input type="text" value={emailTmpl.buttonText} onChange={(e) => setEmailTmpl({ ...emailTmpl, buttonText: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Verify Email Address" />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-blue-200 mb-2">Footer Text</label>
                <input type="text" value={emailTmpl.footer} onChange={(e) => setEmailTmpl({ ...emailTmpl, footer: e.target.value })}
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="This link expires in 24 hours..." />
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-200 mb-2">Primary Color</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={emailTmpl.primaryColor} onChange={(e) => setEmailTmpl({ ...emailTmpl, primaryColor: e.target.value })}
                    className="w-12 h-12 rounded-lg border border-white/20 bg-transparent cursor-pointer" />
                  <input type="text" value={emailTmpl.primaryColor} onChange={(e) => setEmailTmpl({ ...emailTmpl, primaryColor: e.target.value })}
                    className="flex-1 px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    placeholder="#06b6d4" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-200 mb-2">Secondary Color</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={emailTmpl.secondaryColor} onChange={(e) => setEmailTmpl({ ...emailTmpl, secondaryColor: e.target.value })}
                    className="w-12 h-12 rounded-lg border border-white/20 bg-transparent cursor-pointer" />
                  <input type="text" value={emailTmpl.secondaryColor} onChange={(e) => setEmailTmpl({ ...emailTmpl, secondaryColor: e.target.value })}
                    className="flex-1 px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    placeholder="#2563eb" />
                </div>
              </div>
            </div>

            {emailTmplMessage && (
              <div className={`flex items-center gap-2 p-3 rounded-xl text-sm mt-4 ${
                emailTmplStatus === 'saved' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
              }`}>
                {emailTmplStatus === 'saved' ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
                {emailTmplMessage}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 mt-4">
              <button
                onClick={async () => {
                  setEmailTmplStatus('saving'); setEmailTmplMessage('');
                  try {
                    const token = localStorage.getItem('vpnnet_session');
                    const session = token ? JSON.parse(token) : null;
                    if (!session?.token) { setEmailTmplStatus('error'); setEmailTmplMessage('Not authenticated'); return; }
                    const res = await fetch(`${AUTH_API}/admin/email-template`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                      body: JSON.stringify({ ...emailTmpl, type: emailTmplType }),
                    });
                    const data = await res.json();
                    if (data.success) { setEmailTmplStatus('saved'); setEmailTmplMessage(data.message || 'Email template saved!'); }
                    else { setEmailTmplStatus('error'); setEmailTmplMessage(data.message || 'Failed to save'); }
                  } catch { setEmailTmplStatus('error'); setEmailTmplMessage('Connection failed'); }
                }}
                disabled={emailTmplStatus === 'saving'}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-500/30"
              >
                {emailTmplStatus === 'saving' ? <><Loader className="w-5 h-5 animate-spin" /> Saving...</> : <><Save className="w-5 h-5" /> Save Template</>}
              </button>

              <button
                onClick={async () => {
                  try {
                    const token = localStorage.getItem('vpnnet_session');
                    const session = token ? JSON.parse(token) : null;
                    if (!session?.token) return;
                    const res = await fetch(`${AUTH_API}/admin/email-template/preview`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                      body: JSON.stringify({ ...emailTmpl, type: emailTmplType }),
                    });
                    const data = await res.json();
                    if (data.success) { setEmailPreview(data); setShowPreview(true); }
                  } catch {}
                }}
                className="flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-purple-500/30"
              >
                <Eye className="w-5 h-5" /> Preview Email
              </button>

              <button
                onClick={async () => {
                  try {
                    const token = localStorage.getItem('vpnnet_session');
                    const session = token ? JSON.parse(token) : null;
                    if (!session?.token) return;
                    const recipient = prompt('Send preview email to:', smtpForm.user || user?.email || '');
                    if (!recipient) return;
                    const res = await fetch(`${AUTH_API}/admin/email-template/send-preview`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                      body: JSON.stringify({ ...emailTmpl, email: recipient, type: emailTmplType }),
                    });
                    const data = await res.json();
                    if (data.success) { setEmailTmplStatus('saved'); setEmailTmplMessage(data.message); }
                    else { setEmailTmplStatus('error'); setEmailTmplMessage(data.message || 'Failed to send'); }
                  } catch { setEmailTmplStatus('error'); setEmailTmplMessage('Connection failed'); }
                }}
                className="flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-purple-500/30"
              >
                <Mail className="w-5 h-5" /> Send Preview to Inbox
              </button>

              <button
                onClick={() => setEmailTmpl({
                  subject: emailTmplDefaults.subject || '',
                  heading: emailTmplDefaults.heading || '',
                  body: emailTmplDefaults.body || '',
                  buttonText: emailTmplDefaults.buttonText || '',
                  footer: emailTmplDefaults.footer || '',
                  brandName: emailTmplDefaults.brandName || 'net2app.com',
                  primaryColor: emailTmplDefaults.primaryColor || '#06b6d4',
                  secondaryColor: emailTmplDefaults.secondaryColor || '#2563eb',
                  logoUrl: emailTmplDefaults.logoUrl || '',
                  bannerUrl: emailTmplDefaults.bannerUrl || '',
                })}
                className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 text-blue-200 font-medium rounded-xl transition-all"
              >
                <RotateCcw className="w-5 h-5" /> Reset to Default
              </button>
            </div>

          {/* ── Email Delivery Logs ── */}
          <div className="border-t border-white/10 pt-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-4">
              <Mail className="w-5 h-5 text-emerald-400" />
              Email Delivery Logs
            </h3>

            <EmailLogsPanel authApi={AUTH_API} />
          </div>

            {/* ── Email Preview Modal ── */}
            {showPreview && emailPreview && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowPreview(false)}>
                <div className="bg-slate-900 border border-white/20 rounded-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between p-6 border-b border-white/10">
                    <div>
                      <h3 className="text-lg font-semibold text-white">Email Preview — {emailTmplTypeLabels[emailTmplType] || emailTmplType.replace('_', ' ')}</h3>
                      <p className="text-sm text-blue-300/60">Subject: {emailPreview.subject}</p>
                    </div>
                    <button onClick={() => setShowPreview(false)} className="text-blue-300 hover:text-white p-2">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-6">
                    <div className="bg-white rounded-xl p-6">
                      <div dangerouslySetInnerHTML={{ __html: emailPreview.html }} />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Payment & Deploy Settings ── */}
      {activeTab === 'payment' && (
        <div className="space-y-6">
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6 space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2"><CreditCard className="w-5 h-5 text-indigo-400" /> Stripe Configuration</h2>
            <p className="text-blue-200 text-sm">Configure Stripe payment gateway for Visa/Mastercard and PayPal payments. Get your keys from <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300">Stripe Dashboard →</a></p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2"><label className="block text-sm font-medium text-blue-200 mb-2">Publishable Key (pk_live_...)</label><input type="text" value={paymentForm.stripePublishableKey} onChange={e => setPaymentForm({ ...paymentForm, stripePublishableKey: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="pk_live_..." /></div>
              <div><label className="block text-sm font-medium text-blue-200 mb-2">Secret Key (sk_live_...)</label><div className="relative"><input type={showStripeSecret ? 'text' : 'password'} value={paymentForm.stripeSecretKey} onChange={e => setPaymentForm({ ...paymentForm, stripeSecretKey: e.target.value })} className="w-full px-4 py-3 pr-10 bg-white/10 border border-white/20 rounded-xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder={paymentForm.stripeSecretKey === '••••••••' ? 'Saved (leave blank to keep)' : 'sk_live_...'} /><button type="button" onClick={() => setShowStripeSecret(!showStripeSecret)} className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-300 hover:text-white">{showStripeSecret ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}</button></div><p className="text-blue-300/60 text-xs mt-1">Leave blank to keep current value</p></div>
              <div><label className="block text-sm font-medium text-blue-200 mb-2">Webhook Secret</label><input type="password" value={paymentForm.stripeWebhookSecret} onChange={e => setPaymentForm({ ...paymentForm, stripeWebhookSecret: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder={paymentForm.stripeWebhookSecret === '••••••••' ? 'Saved (leave blank to keep)' : 'whsec_...'} /><p className="text-blue-300/60 text-xs mt-1">From Stripe webhook settings</p></div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6 space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2"><Bitcoin className="w-5 h-5 text-orange-400" /> USDT Configuration</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div><label className="block text-sm font-medium text-blue-200 mb-2">USDT Wallet Address</label><input type="text" value={paymentForm.usdtWalletAddress} onChange={e => setPaymentForm({ ...paymentForm, usdtWalletAddress: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" /></div>
              <div><label className="block text-sm font-medium text-blue-200 mb-2">Network</label><select value={paymentForm.usdtNetwork} onChange={e => setPaymentForm({ ...paymentForm, usdtNetwork: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-orange-500"><option value="TRC20" className="bg-slate-900">TRC20</option><option value="ERC20" className="bg-slate-900">ERC20</option><option value="BEP20" className="bg-slate-900">BEP20 (BSC)</option></select></div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6 space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2"><Zap className="w-5 h-5 text-emerald-400" /> Auto-Deploy URLs</h2>
            <p className="text-blue-200 text-sm">Configure auto-deploy endpoints for SMS and VOS3000 servers. Orders will be automatically provisioned when these URLs are set.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div><label className="block text-sm font-medium text-blue-200 mb-2"><Globe className="w-4 h-4 inline mr-2" /> SMS Server Deploy URL</label><input type="url" value={paymentForm.smsDeployUrl} onChange={e => setPaymentForm({ ...paymentForm, smsDeployUrl: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" placeholder="https://deploy.example.com/api/sms" /><p className="text-emerald-300/60 text-xs mt-1">POST: {"{orderId, userId, config}"}</p></div>
              <div><label className="block text-sm font-medium text-blue-200 mb-2"><Server className="w-4 h-4 inline mr-2" /> VOS3000 Deploy URL</label><input type="url" value={paymentForm.vosDeployUrl} onChange={e => setPaymentForm({ ...paymentForm, vosDeployUrl: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" placeholder="https://deploy.example.com/api/vos" /><p className="text-emerald-300/60 text-xs mt-1">POST: {"{orderId, userId, config}"}</p></div>
              <div><label className="block text-sm font-medium text-blue-200 mb-2"><Shield className="w-4 h-4 inline mr-2" /> VPN Server IP</label><input type="text" value={paymentForm.vpnServerIp} onChange={e => setPaymentForm({ ...paymentForm, vpnServerIp: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" placeholder="51.161.45.126" /></div>
              <div><label className="block text-sm font-medium text-blue-200 mb-2"><Link2 className="w-4 h-4 inline mr-2" /> WireGuard Port</label><input type="text" value={paymentForm.vpnWireguardPort} onChange={e => setPaymentForm({ ...paymentForm, vpnWireguardPort: e.target.value })} className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" placeholder="51820" /></div>
            </div>
          </div>

          {paymentMessage && (
            <div className={`flex items-center gap-2 p-3 rounded-xl text-sm ${paymentStatus === 'saved' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'}`}>
              {paymentStatus === 'saved' ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
              {paymentMessage}
            </div>
          )}

          <button onClick={() => {
            setAdminPassword('');
            setPasswordError('');
            setShowPasswordModal(true);
            setPendingPaymentSave(true);
          }} disabled={paymentStatus === 'saving'} className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-500/30">
            {paymentStatus === 'saving' ? <><Loader className="w-5 h-5 animate-spin" /> Saving...</> : <><Lock className="w-5 h-5" /> Save Payment & Deploy Settings</>}
          </button>
        </div>
      )}

      {/* ── Promotions Tab ── */}
      {activeTab === 'promotions' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <Tag className="w-5 h-5 text-amber-400" />
                Volume Tier Promotions
              </h2>
              <p className="text-blue-200 text-sm mt-1">Create custom volume pricing tiers for SMS blast and pro services. All promotions are publicly visible.</p>
            </div>
            <button onClick={() => {
              setEditingPromo(null);
              setPromoForm({ name: '', service: 'blast', volume: '5M', label: '', price: 150, maxUses: 0, startsAt: '', expiresAt: '', active: true });
              setShowPromoModal(true);
            }} className="flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-amber-500/30">
              <Tag className="w-4 h-4" /> Add Tier
            </button>
          </div>

          {promoMessage && (
            <div className={`flex items-center gap-2 p-3 rounded-xl text-sm ${
              promoStatus === 'saved' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
            }`}>
              {promoStatus === 'saved' ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
              {promoMessage}
            </div>
          )}

          {promotions.length === 0 ? (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-8 text-center">
              <Tag className="w-10 h-10 text-slate-500 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">No promotions configured yet. Add volume pricing tiers that override the defaults.</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {['blast', 'pro'].map(service => {
                const servicePromos = promotions.filter(p => p.service === service);
                if (servicePromos.length === 0) return null;
                const isBlast = service === 'blast';
                return (
                  <div key={service} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                    <div className={`px-6 py-3 ${isBlast ? 'bg-cyan-600/20' : 'bg-amber-600/20'} border-b border-white/5 flex items-center gap-2`}>
                      <MessageSquare className={`w-4 h-4 ${isBlast ? 'text-cyan-400' : 'text-amber-400'}`} />
                      <span className="text-sm font-semibold text-white">{isBlast ? 'Net2app Blast' : 'Netapp Pro'}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-white/5">
                            <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Name</th>
                            <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Volume</th>
                            <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Price</th>
                            <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Uses</th>
                            <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Expires</th>
                            <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Status</th>
                            <th className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-400">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.03]">
                          {servicePromos.map(promo => (
                            <tr key={promo.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-5 py-3 text-white font-medium">{promo.name}</td>
                              <td className="px-5 py-3 text-white font-mono">{promo.volume}</td>
                              <td className="px-5 py-3 text-emerald-400 font-bold font-mono">${promo.price.toFixed(2)}/mo</td>
                              <td className="px-5 py-3 text-slate-300 text-xs">{promo.current_uses}/{promo.max_uses || '∞'}</td>
                              <td className="px-5 py-3 text-slate-300 text-xs">{promo.expires_at ? new Date(promo.expires_at).toLocaleDateString() : '—'}</td>
                              <td className="px-5 py-3">
                                <button onClick={async () => {
                                  try {
                                    const token = localStorage.getItem('vpnnet_session');
                                    const session = token ? JSON.parse(token) : null;
                                    if (!session?.token) return;
                                    await fetch(`${PROMOTIONS_API}/${promo.id}`, {
                                      method: 'PUT',
                                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                                      body: JSON.stringify({ active: !promo.active }),
                                    });
                                    loadPromotions();
                                  } catch {}
                                }}
                                  className={`px-2 py-0.5 text-[10px] rounded-full border font-medium ${
                                    promo.active
                                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                                      : 'bg-slate-500/10 border-slate-500/20 text-slate-400'
                                  }`}>
                                  {promo.active ? 'Active' : 'Inactive'}
                                </button>
                              </td>
                              <td className="px-5 py-3">
                                <div className="flex justify-end gap-2">
                                  <button onClick={() => {
                                    setEditingPromo(promo);
                                    setPromoForm({
                                      name: promo.name,
                                      service: promo.service,
                                      volume: promo.volume,
                                      label: promo.label,
                                      price: promo.price,
                                      maxUses: promo.max_uses,
                                      startsAt: promo.starts_at ? promo.starts_at.slice(0, 16) : '',
                                      expiresAt: promo.expires_at ? promo.expires_at.slice(0, 16) : '',
                                      active: !!promo.active,
                                    });
                                    setShowPromoModal(true);
                                  }} className="p-1.5 hover:bg-blue-500/20 rounded text-blue-300"><Edit2 className="w-3.5 h-3.5" /></button>
                                  <button onClick={async () => {
                                    if (!confirm(`Delete promotion \"${promo.name}\"? This cannot be undone.`)) return;
                                    try {
                                      const token = localStorage.getItem('vpnnet_session');
                                      const session = token ? JSON.parse(token) : null;
                                      if (!session?.token) return;
                                      await fetch(`${PROMOTIONS_API}/${promo.id}`, {
                                        method: 'DELETE',
                                        headers: { Authorization: `Bearer ${session.token}` },
                                      });
                                      loadPromotions();
                                    } catch {}
                                  }} className="p-1.5 hover:bg-red-500/20 rounded text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Promo Modal */}
          {showPromoModal && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
              <div className="bg-slate-900 rounded-2xl border border-amber-500/30 w-full max-w-lg">
                <div className="flex items-center justify-between p-6 border-b border-white/10">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Tag className="w-5 h-5 text-amber-400" />
                    {editingPromo ? 'Edit Tier' : 'Add Volume Tier'}
                  </h3>
                  <button onClick={() => { setShowPromoModal(false); setEditingPromo(null); }} className="p-2 hover:bg-white/10 rounded">
                    <X className="w-5 h-5 text-amber-300" />
                  </button>
                </div>
                <div className="p-6 space-y-4">
                  <div>
                    <label className="text-sm text-amber-200 mb-1 block">Service</label>
                    <select value={promoForm.service} onChange={e => setPromoForm({ ...promoForm, service: e.target.value as 'blast' | 'pro' })}
                      className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white">
                      <option value="blast" className="bg-slate-900">Net2app Blast</option>
                      <option value="pro" className="bg-slate-900">Netapp Pro</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm text-amber-200 mb-1 block">Tier Name</label>
                    <input type="text" value={promoForm.name} onChange={e => setPromoForm({ ...promoForm, name: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40"
                      placeholder="e.g., Summer Promo 5M" required />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-amber-200 mb-1 block">Volume Label</label>
                      <select value={promoForm.volume} onChange={e => setPromoForm({ ...promoForm, volume: e.target.value })}
                        className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white">
                        <option value="5M" className="bg-slate-900">5M</option>
                        <option value="15M" className="bg-slate-900">15M</option>
                        <option value="Unlimited" className="bg-slate-900">Unlimited</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-sm text-amber-200 mb-1 block">Display Label</label>
                      <input type="text" value={promoForm.label} onChange={e => setPromoForm({ ...promoForm, label: e.target.value })}
                        className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40"
                        placeholder="Net2app Blast 5M" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-amber-200 mb-1 block">Price ($/mo)</label>
                      <input type="number" step="0.01" value={promoForm.price} onChange={e => setPromoForm({ ...promoForm, price: parseFloat(e.target.value) || 0 })}
                        className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                    </div>
                    <div>
                      <label className="text-sm text-amber-200 mb-1 block">Max Uses (0 = unlimited)</label>
                      <input type="number" min="0" value={promoForm.maxUses} onChange={e => setPromoForm({ ...promoForm, maxUses: parseInt(e.target.value) || 0 })}
                        className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-amber-200 mb-1 block">Start (optional)</label>
                      <input type="datetime-local" value={promoForm.startsAt} onChange={e => setPromoForm({ ...promoForm, startsAt: e.target.value })}
                        className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                    </div>
                    <div>
                      <label className="text-sm text-amber-200 mb-1 block">Expires (optional)</label>
                      <input type="datetime-local" value={promoForm.expiresAt} onChange={e => setPromoForm({ ...promoForm, expiresAt: e.target.value })}
                        className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                    </div>
                  </div>
                  <label className="flex items-center gap-3 text-amber-200 text-sm">
                    <input type="checkbox" checked={promoForm.active} onChange={e => setPromoForm({ ...promoForm, active: e.target.checked })}
                      className="rounded" />
                    Active (visible to clients)
                  </label>

                  <div className="flex gap-3 pt-4">
                    <button onClick={() => { setShowPromoModal(false); setEditingPromo(null); }}
                      className="flex-1 px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl">Cancel</button>
                    <button onClick={async () => {
                      if (!promoForm.name || !promoForm.label) { setPromoMessage('Name and display label are required'); setPromoStatus('error'); return; }
                      setPromoStatus('saving');
                      try {
                        const token = localStorage.getItem('vpnnet_session');
                        const session = token ? JSON.parse(token) : null;
                        if (!session?.token) { setPromoStatus('error'); setPromoMessage('Not authenticated'); return; }
                        const body: any = { ...promoForm };
                        if (editingPromo) {
                          const res = await fetch(`${PROMOTIONS_API}/${editingPromo.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                            body: JSON.stringify(body),
                          });
                          const data = await res.json();
                          if (data.success) { setPromoStatus('saved'); setPromoMessage('Promotion updated!'); }
                          else { setPromoStatus('error'); setPromoMessage(data.message || 'Failed'); }
                        } else {
                          const res = await fetch(PROMOTIONS_API, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
                            body: JSON.stringify(body),
                          });
                          const data = await res.json();
                          if (data.success) { setPromoStatus('saved'); setPromoMessage('Promotion created!'); }
                          else { setPromoStatus('error'); setPromoMessage(data.message || 'Failed'); }
                        }
                        setShowPromoModal(false);
                        setEditingPromo(null);
                        loadPromotions();
                      } catch { setPromoStatus('error'); setPromoMessage('Connection failed'); }
                    }} disabled={promoStatus === 'saving'}
                      className="flex-1 px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-medium rounded-xl">
                      {editingPromo ? 'Update' : 'Create'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Account Settings */}
      {activeTab === 'account' && (
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6 space-y-6">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <User className="w-5 h-5" />
            Account Settings
          </h2>

          <div className="space-y-4">
            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-sm text-blue-200 mb-1">Username</p>
              <p className="text-white font-medium">{user?.username}</p>
            </div>

            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-sm text-blue-200 mb-1">Role</p>
              <p className="text-white font-medium capitalize">{user?.role}</p>
            </div>

            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-sm text-blue-200 mb-1">Member Since</p>
              <p className="text-white font-medium">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center gap-4">
            <button
              onClick={logout}
              className="flex items-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-red-500/30"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
            <button
              onClick={() => {
                if (confirm('This will clear ALL local data and reset to defaults. Continue?')) {
                  localStorage.removeItem('iptsp_data_v3');
                  localStorage.removeItem('iptsp_token');
                  localStorage.removeItem('iptsp_user');
                  localStorage.removeItem('iptsp_active_tenant');
                  window.location.reload();
                }
              }}
              className="flex items-center gap-2 px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-orange-500/30"
            >
              <RotateCcw className="w-5 h-5" />
              Reset to Defaults
            </button>
          </div>
        </div>
      )}

      {/* ── Super Admin Password Confirmation Modal ── */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => { setShowPasswordModal(false); setPendingPaymentSave(false); }}>
          <div className="bg-slate-900 border border-white/20 rounded-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Lock className="w-5 h-5 text-indigo-400" />
                Confirm Super Admin Password
              </h3>
              <button onClick={() => { setShowPasswordModal(false); setPendingPaymentSave(false); }} className="text-blue-300 hover:text-white p-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-blue-200">
                Enter your super admin password to save payment &amp; deploy settings.
              </p>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => { setAdminPassword(e.target.value); setPasswordError(''); }}
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Enter super admin password..."
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !pendingPaymentSave) {
                    handlePaymentSave();
                  }
                }}
              />
              {passwordError && (
                <p className="text-red-400 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  {passwordError}
                </p>
              )}
              <div className="flex gap-3">
                <button onClick={() => { setShowPasswordModal(false); setPendingPaymentSave(false); }}
                  className="flex-1 px-4 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-medium transition-all">
                  Cancel
                </button>
                <button onClick={handlePaymentSave}
                  disabled={passwordStatus === 'verifying' || !adminPassword}
                  className="flex-1 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition-all">
                  {passwordStatus === 'verifying' ? <><Loader className="w-4 h-4 animate-spin inline mr-1" /> Verifying...</> : 'Confirm & Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* System Info */}
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 p-6">
        <h2 className="text-xl font-semibold text-white mb-4">System Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-white/5 rounded-xl">
            <p className="text-sm text-blue-200 mb-1">IPTSP Manager Version</p>
            <p className="text-white font-mono">1.0.0</p>
          </div>
          <div className="p-4 bg-white/5 rounded-xl">
            <p className="text-sm text-blue-200 mb-1">SIP Server</p>
            <p className="text-white font-mono">{settings?.asteriskServerIp || '51.161.45.126'}</p>
          </div>
          <div className="p-4 bg-white/5 rounded-xl">
            <p className="text-sm text-blue-200 mb-1">WireGuard Version</p>
            <p className="text-white font-mono">1.0.20210606+</p>
          </div>
        </div>
      </div>
    </div>
  );
}
