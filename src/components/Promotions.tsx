import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { Promotion } from '../types';
import { Tag, Plus, Edit2, Trash2, Search, X, CheckCircle, AlertCircle, Loader, MessageSquare } from 'lucide-react';

const PROMOTIONS_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/admin/promotions' : '/api/admin/promotions';

export default function Promotions() {
  const { isSuperAdmin } = useAuth();
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'saved' | 'error'; text: string } | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '', service: 'blast' as 'blast' | 'pro', volume: '5M' as string,
    label: '', price: 150, maxUses: 0, startsAt: '', expiresAt: '', active: true,
  });

  const loadPromos = async () => {
    try {
      const token = localStorage.getItem('vpnnet_session');
      const session = token ? JSON.parse(token) : null;
      if (!session?.token) return;
      const res = await fetch(PROMOTIONS_API, { headers: { Authorization: `Bearer ${session.token}` } });
      const data = await res.json();
      if (data.success) setPromotions(data.promotions);
    } catch { setStatusMsg({ type: 'error', text: 'Failed to load promotions' }); }
    setLoading(false);
  };

  useEffect(() => { loadPromos(); }, []);

  if (!isSuperAdmin) {
    return <div className="text-white text-center py-20">Access Denied — Super Admin Only</div>;
  }

  const filtered = promotions.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.service.includes(search.toLowerCase()) ||
    p.volume.toLowerCase().includes(search.toLowerCase())
  );

  const openModal = (promo?: Promotion) => {
    if (promo) {
      setEditing(promo);
      setForm({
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
    } else {
      setEditing(null);
      setForm({ name: '', service: 'blast', volume: '5M', label: '', price: 150, maxUses: 0, startsAt: '', expiresAt: '', active: true });
    }
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.name || !form.label) { setStatusMsg({ type: 'error', text: 'Name and display label are required' }); return; }
    setSaving(true);
    setStatusMsg(null);
    try {
      const token = localStorage.getItem('vpnnet_session');
      const session = token ? JSON.parse(token) : null;
      if (!session?.token) { setStatusMsg({ type: 'error', text: 'Not authenticated' }); setSaving(false); return; }
      const body: any = { ...form };
      let res: Response;
      if (editing) {
        res = await fetch(`${PROMOTIONS_API}/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
          body: JSON.stringify(body),
        });
      } else {
        res = await fetch(PROMOTIONS_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
          body: JSON.stringify(body),
        });
      }
      const data = await res.json();
      if (data.success) {
        setStatusMsg({ type: 'saved', text: editing ? 'Promotion updated!' : 'Promotion created!' });
        setShowModal(false);
        setEditing(null);
        loadPromos();
      } else {
        setStatusMsg({ type: 'error', text: data.message || 'Failed' });
      }
    } catch { setStatusMsg({ type: 'error', text: 'Connection failed' }); }
    setSaving(false);
  };

  const toggleActive = async (promo: Promotion) => {
    try {
      const token = localStorage.getItem('vpnnet_session');
      const session = token ? JSON.parse(token) : null;
      if (!session?.token) return;
      const res = await fetch(`${PROMOTIONS_API}/${promo.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ active: !promo.active }),
      });
      const data = await res.json();
      if (data.success) loadPromos();
    } catch {}
  };

  const deletePromo = async (promo: Promotion) => {
    if (!confirm(`Delete promotion "${promo.name}"? This cannot be undone.`)) return;
    try {
      const token = localStorage.getItem('vpnnet_session');
      const session = token ? JSON.parse(token) : null;
      if (!session?.token) return;
      const res = await fetch(`${PROMOTIONS_API}/${promo.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      });
      const data = await res.json();
      if (data.success) {
        setStatusMsg({ type: 'saved', text: 'Promotion deleted' });
        loadPromos();
      }
    } catch {}
  };

  const servicePromos = (service: string) => filtered.filter(p => p.service === service);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <Tag className="w-7 h-7 text-amber-400" />
            Volume Tier Promotions
          </h1>
          <p className="text-blue-200">Manage custom volume pricing tiers for SMS blast and pro services</p>
        </div>
        <button onClick={() => openModal()}
          className="flex items-center gap-2 px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-xl shadow-lg shadow-amber-500/30 transition-all">
          <Plus className="w-5 h-5" /> Add Volume Tier
        </button>
      </div>

      {/* Status messages */}
      {statusMsg && (
        <div className={`flex items-center gap-2 p-3 rounded-xl text-sm ${
          statusMsg.type === 'saved' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
        }`}>
          {statusMsg.type === 'saved' ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
          {statusMsg.text}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-amber-300" />
        <input type="text" placeholder="Search promotions..." value={search} onChange={e => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-amber-300/50 focus:outline-none focus:ring-2 focus:ring-amber-500" />
      </div>

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader className="w-6 h-6 animate-spin text-amber-400" />
        </div>
      ) : promotions.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
          <Tag className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <p className="text-slate-400 text-sm">No promotions configured yet.</p>
          <p className="text-slate-500 text-xs mt-1">Click "Add Volume Tier" to create your first promotional pricing tier.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          {/* Blast Promotions */}
          {['blast', 'pro'].map(svc => {
            const promos = servicePromos(svc);
            if (promos.length === 0) return null;
            const isBlast = svc === 'blast';
            return (
              <div key={svc} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className={`px-6 py-4 ${isBlast ? 'bg-cyan-600/20' : 'bg-amber-600/20'} border-b border-white/5 flex items-center gap-3`}>
                  <div className={`w-8 h-8 rounded-lg ${isBlast ? 'bg-cyan-500/20' : 'bg-amber-500/20'} flex items-center justify-center`}>
                    <MessageSquare className={`w-4 h-4 ${isBlast ? 'text-cyan-400' : 'text-amber-400'}`} />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">{isBlast ? 'Net2app Blast' : 'Netapp Pro'}</h3>
                    <p className="text-xs text-slate-400">{promos.length} tier{promos.length !== 1 ? 's' : ''} configured</p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/5">
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Name</th>
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Volume</th>
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Price/mo</th>
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Uses</th>
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Start</th>
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Expires</th>
                        <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Status</th>
                        <th className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-400">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.03]">
                      {promos.map(promo => (
                        <tr key={promo.id} className="hover:bg-white/5 transition-colors">
                          <td className="px-5 py-3 text-white font-medium">{promo.name}</td>
                          <td className="px-5 py-3">
                            <span className="font-mono text-white">{promo.volume}</span>
                          </td>
                          <td className="px-5 py-3">
                            <span className="text-emerald-400 font-bold font-mono">${promo.price.toFixed(2)}</span>
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-300">
                            {promo.current_uses}/{promo.max_uses || '∞'}
                            {promo.max_uses > 0 && (
                              <div className="w-16 h-1.5 bg-white/10 rounded-full mt-1 overflow-hidden">
                                <div className="h-full bg-amber-400 rounded-full"
                                  style={{ width: `${Math.min(100, (promo.current_uses / promo.max_uses) * 100)}%` }} />
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-300">
                            {promo.starts_at ? new Date(promo.starts_at).toLocaleDateString() : '—'}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-300">
                            {promo.expires_at ? new Date(promo.expires_at).toLocaleDateString() : '—'}
                          </td>
                          <td className="px-5 py-3">
                            <button onClick={() => toggleActive(promo)}
                              className={`px-2.5 py-1 text-[10px] rounded-full border font-medium transition-all ${
                                promo.active
                                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                                  : 'bg-slate-500/10 border-slate-500/20 text-slate-400 hover:bg-slate-500/20'
                              }`}>
                              {promo.active ? 'Active' : 'Inactive'}
                            </button>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex justify-end gap-2">
                              <button onClick={() => openModal(promo)}
                                className="p-1.5 hover:bg-blue-500/20 rounded text-blue-300 transition-all">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => deletePromo(promo)}
                                className="p-1.5 hover:bg-red-500/20 rounded text-red-300 transition-all">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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

      {/* ── Summary Cards ── */}
      {promotions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <p className="text-xs text-slate-400 mb-1">Total Tiers</p>
            <p className="text-2xl font-bold text-white">{promotions.length}</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <p className="text-xs text-slate-400 mb-1">Active</p>
            <p className="text-2xl font-bold text-emerald-400">{promotions.filter(p => p.active).length}</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <p className="text-xs text-slate-400 mb-1">Inactive</p>
            <p className="text-2xl font-bold text-slate-400">{promotions.filter(p => !p.active).length}</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <p className="text-xs text-slate-400 mb-1">Blast / Pro</p>
            <p className="text-2xl font-bold text-white">
              {promotions.filter(p => p.service === 'blast').length} / {promotions.filter(p => p.service === 'pro').length}
            </p>
          </div>
        </div>
      )}

      {/* ── Modal ── */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-2xl border border-amber-500/30 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Tag className="w-5 h-5 text-amber-400" />
                {editing ? 'Edit Volume Tier' : 'Add Volume Tier'}
              </h2>
              <button onClick={() => { setShowModal(false); setEditing(null); }}
                className="p-2 hover:bg-white/10 rounded">
                <X className="w-5 h-5 text-amber-300" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-sm text-amber-200 mb-1 block">Service</label>
                <select value={form.service} onChange={e => setForm({ ...form, service: e.target.value as 'blast' | 'pro' })}
                  className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white">
                  <option value="blast" className="bg-slate-900">Net2app Blast</option>
                  <option value="pro" className="bg-slate-900">Netapp Pro</option>
                </select>
              </div>
              <div>
                <label className="text-sm text-amber-200 mb-1 block">Tier Name</label>
                <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40"
                  placeholder="e.g., Summer Promo 5M" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-amber-200 mb-1 block">Volume Label</label>
                  <select value={form.volume} onChange={e => setForm({ ...form, volume: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white">
                    <option value="5M" className="bg-slate-900">5M</option>
                    <option value="15M" className="bg-slate-900">15M</option>
                    <option value="Unlimited" className="bg-slate-900">Unlimited</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm text-amber-200 mb-1 block">Display Label</label>
                  <input type="text" value={form.label} onChange={e => setForm({ ...form, label: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40"
                    placeholder="Net2app Blast 5M" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-amber-200 mb-1 block">Price ($/mo)</label>
                  <input type="number" step="0.01" value={form.price}
                    onChange={e => setForm({ ...form, price: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                </div>
                <div>
                  <label className="text-sm text-amber-200 mb-1 block">Max Uses (0 = unlimited)</label>
                  <input type="number" min="0" value={form.maxUses}
                    onChange={e => setForm({ ...form, maxUses: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-amber-200 mb-1 block">Start Date</label>
                  <input type="datetime-local" value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                </div>
                <div>
                  <label className="text-sm text-amber-200 mb-1 block">Expiry Date</label>
                  <input type="datetime-local" value={form.expiresAt} onChange={e => setForm({ ...form, expiresAt: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-xl text-white" />
                </div>
              </div>
              <label className="flex items-center gap-3 text-amber-200 text-sm">
                <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })}
                  className="rounded" />
                Active (visible to clients)
              </label>

              <div className="flex gap-3 pt-4">
                <button onClick={() => { setShowModal(false); setEditing(null); }}
                  className="flex-1 px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-all">Cancel</button>
                <button onClick={handleSubmit} disabled={saving}
                  className="flex-1 px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-medium rounded-xl transition-all">
                  {saving ? <><Loader className="w-4 h-4 animate-spin inline mr-1" /> Saving...</> : editing ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
