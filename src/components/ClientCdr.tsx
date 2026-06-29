import { useState, useEffect } from 'react';
import { Calendar, Search, Download, Clock, Filter, Phone, PhoneOff, PhoneForwarded, BarChart3 } from 'lucide-react';

interface CdrRecord {
  id: string;
  date: string;
  callerNumber: string;
  calledNumber: string;
  carrier: string;
  gateway: string;
  duration: number;
  status: 'answered' | 'busy' | 'no-answer' | 'failed';
  cost: number;
  currency: string;
}

const MOCK_CDR: CdrRecord[] = [
  { id: 'cdr1', date: '2026-06-24 10:15:32', callerNumber: '+8801712345678', calledNumber: '+8801987654321', carrier: 'BD-Primary', gateway: 'Bangladesh GW', duration: 125, status: 'answered', cost: 0.0312, currency: 'USD' },
  { id: 'cdr2', date: '2026-06-24 10:22:11', callerNumber: '+8801612345678', calledNumber: '+6591234567', carrier: 'SG-Backup', gateway: 'Singapore GW', duration: 45, status: 'answered', cost: 0.0180, currency: 'USD' },
  { id: 'cdr3', date: '2026-06-24 10:30:05', callerNumber: '+8801812345678', calledNumber: '+919876543210', carrier: 'BD-Primary', gateway: 'Bangladesh GW', duration: 0, status: 'busy', cost: 0, currency: 'USD' },
  { id: 'cdr4', date: '2026-06-24 10:45:18', callerNumber: '+8801912345678', calledNumber: '+14155551234', carrier: 'US-Primary', gateway: 'USA GW', duration: 312, status: 'answered', cost: 0.1248, currency: 'USD' },
  { id: 'cdr5', date: '2026-06-24 11:02:44', callerNumber: '+8801712345678', calledNumber: '+442071234567', carrier: 'UK-Secondary', gateway: 'UK GW', duration: 0, status: 'no-answer', cost: 0, currency: 'USD' },
];

function formatDuration(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

const STATUS_MAP: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  answered: { label: 'Answered', cls: 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20', icon: <Phone className="w-3 h-3" /> },
  busy: { label: 'Busy', cls: 'bg-amber-500/10 text-amber-300 border border-amber-500/20', icon: <PhoneOff className="w-3 h-3" /> },
  'no-answer': { label: 'No Answer', cls: 'bg-slate-500/10 text-slate-400 border border-slate-500/20', icon: <PhoneForwarded className="w-3 h-3" /> },
  failed: { label: 'Failed', cls: 'bg-red-500/10 text-red-300 border border-red-500/20', icon: <PhoneOff className="w-3 h-3" /> },
};

const CARRIERS = ['All', 'BD-Primary', 'SG-Backup', 'US-Primary', 'UK-Secondary'];
const GATEWAYS = ['All', 'Bangladesh GW', 'Singapore GW', 'USA GW', 'UK GW'];
const CURRENCIES = ['USD', 'EUR', 'BDT', 'INR'];

export default function ClientCdr() {
  const [dateFrom, setDateFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [carrier, setCarrier] = useState('All');
  const [gateway, setGateway] = useState('All');
  const [currency, setCurrency] = useState('USD');
  const [viewOption, setViewOption] = useState<'summary' | 'detailed'>('summary');
  const [results, setResults] = useState<CdrRecord[]>([]);
  const [searched, setSearched] = useState(false);
  const [page, setPage] = useState(1);
  const [serverTime, setServerTime] = useState('');
  const perPage = 50;

  useEffect(() => {
    const tick = () => setServerTime(new Date().toUTCString().replace('GMT', 'UTC'));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  const handleSearch = () => {
    let filtered = MOCK_CDR.filter(r => r.date >= dateFrom && r.date <= dateTo + ' 23:59:59');
    if (carrier !== 'All') filtered = filtered.filter(r => r.carrier === carrier);
    if (gateway !== 'All') filtered = filtered.filter(r => r.gateway === gateway);
    setResults(filtered);
    setSearched(true);
    setPage(1);
  };

  const paged = results.slice((page - 1) * perPage, page * perPage);

  const totalCost = results.reduce((s, r) => s + r.cost, 0);
  const totalDuration = results.reduce((s, r) => s + r.duration, 0);
  const answeredCalls = results.filter(r => r.status === 'answered').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">CDR Filter</h1>
          <p className="text-slate-400 mt-1">Search and analyze call detail records</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-300 font-mono">Server Time (UTC): {serverTime}</span>
        </div>
      </div>

      {/* CDR Filter Form */}
      <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
        <h3 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
          <Filter className="w-5 h-5 text-cyan-400" /> CDR Filter
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="text-sm text-slate-300 mb-1.5 block">Date From</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
            </div>
          </div>
          <div>
            <label className="text-sm text-slate-300 mb-1.5 block">Date To</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500/50 transition-all" />
            </div>
          </div>
          <div>
            <label className="text-sm text-slate-300 mb-1.5 block">Carrier</label>
            <select value={carrier} onChange={e => setCarrier(e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
              {CARRIERS.map(c => <option key={c} value={c} className="bg-slate-900">{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-300 mb-1.5 block">Gateway</label>
            <select value={gateway} onChange={e => setGateway(e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
              {GATEWAYS.map(g => <option key={g} value={g} className="bg-slate-900">{g}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          <div>
            <label className="text-sm text-slate-300 mb-1.5 block">Currency</label>
            <select value={currency} onChange={e => setCurrency(e.target.value)}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
              {CURRENCIES.map(c => <option key={c} value={c} className="bg-slate-900">{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-300 mb-1.5 block">View Option</label>
            <select value={viewOption} onChange={e => setViewOption(e.target.value as 'summary' | 'detailed')}
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500/50 transition-all appearance-none">
              <option value="summary" className="bg-slate-900">CDR Summary</option>
              <option value="detailed" className="bg-slate-900">CDR Detailed</option>
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button onClick={handleSearch}
              className="flex items-center gap-2 px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 rounded-xl text-sm font-medium text-white transition-all shadow-lg shadow-cyan-500/25">
              <Search className="w-4 h-4" /> Search Now
            </button>
            {results.length > 0 && (
              <button onClick={() => alert('CSV export coming soon!')}
                className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-slate-300 hover:bg-white/10 transition-all">
                <Download className="w-4 h-4" /> Export
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {searched && (
        <>
          {/* Summary Stats */}
          {viewOption === 'summary' && results.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Calls', value: results.length, color: 'text-white' },
                { label: 'Answered', value: answeredCalls, color: 'text-emerald-400' },
                { label: 'Total Duration', value: formatDuration(totalDuration), color: 'text-cyan-400' },
                { label: 'Total Cost', value: `${currency} ${totalCost.toFixed(4)}`, color: 'text-amber-400' },
              ].map(s => (
                <div key={s.label} className="bg-white/5 border border-white/5 rounded-xl p-4">
                  <p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p>
                  <p className={`text-xl font-bold font-mono mt-1 ${s.color}`}>{s.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* CDR Table */}
          <div className="bg-white/5 border border-white/5 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                {viewOption === 'summary' ? 'CDR Summary' : 'CDR Detailed'}
              </h3>
              <span className="text-xs text-slate-500">{results.length} records found</span>
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">#</th>
                    <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Date</th>
                    <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Caller</th>
                    <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Called</th>
                    <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Carrier</th>
                    {viewOption === 'detailed' && (
                      <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Gateway</th>
                    )}
                    <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Duration</th>
                    <th className="px-4 py-3 text-left text-[11px] text-slate-400 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-right text-[11px] text-slate-400 uppercase tracking-wider">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {paged.length === 0 ? (
                    <tr>
                      <td colSpan={viewOption === 'detailed' ? 9 : 8} className="px-4 py-12 text-center">
                        <BarChart3 className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                        <p className="text-sm text-slate-500">No records found</p>
                        <p className="text-xs text-slate-600 mt-1">Adjust your filters and try again</p>
                      </td>
                    </tr>
                  ) : paged.map((r, i) => (
                    <tr key={r.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 text-slate-500 text-xs font-mono">{(page - 1) * perPage + i + 1}</td>
                      <td className="px-4 py-3 text-slate-300 text-xs font-mono whitespace-nowrap">{r.date}</td>
                      <td className="px-4 py-3 text-white font-mono text-xs">{r.callerNumber}</td>
                      <td className="px-4 py-3 text-white font-mono text-xs">{r.calledNumber}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 bg-cyan-500/10 text-cyan-300 rounded-md text-[11px] font-medium border border-cyan-500/20">
                          {r.carrier}
                        </span>
                      </td>
                      {viewOption === 'detailed' && (
                        <td className="px-4 py-3 text-slate-300 text-xs">{r.gateway}</td>
                      )}
                      <td className="px-4 py-3 text-emerald-400 font-mono text-xs">{formatDuration(r.duration)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_MAP[r.status].cls}`}>
                          {STATUS_MAP[r.status].icon} {STATUS_MAP[r.status].label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-amber-400 font-mono text-xs">{r.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="sm:hidden p-4 space-y-3">
              {paged.length === 0 ? (
                <div className="text-center py-8">
                  <BarChart3 className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                  <p className="text-sm text-slate-500">No records found</p>
                </div>
              ) : paged.map((r, i) => (
                <div key={r.id} className="bg-white/[0.03] border border-white/5 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 font-mono">#{(page - 1) * perPage + i + 1}</span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_MAP[r.status].cls}`}>
                      {STATUS_MAP[r.status].label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-mono">{r.date}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="text-slate-500">From:</span> <span className="text-white font-mono">{r.callerNumber}</span></div>
                    <div><span className="text-slate-500">To:</span> <span className="text-white font-mono">{r.calledNumber}</span></div>
                    <div><span className="text-slate-500">Carrier:</span> <span className="text-cyan-300">{r.carrier}</span></div>
                    <div><span className="text-slate-500">Duration:</span> <span className="text-emerald-400 font-mono">{formatDuration(r.duration)}</span></div>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-white/5">
                    <span className="text-xs text-slate-500">{r.gateway}</span>
                    <span className="text-xs text-amber-400 font-mono font-medium">{currency} {r.cost.toFixed(4)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pagination */}
          {results.length > 0 && (
            <div className="flex items-center justify-between text-sm">
              <p className="text-slate-500 text-xs">
                Showing {paged.length > 0 ? (page - 1) * perPage + 1 : 0} to {Math.min(page * perPage, results.length)} of {results.length} entries
              </p>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(4, Math.max(1, Math.ceil(results.length / perPage))) }, (_, i) => i + 1).map(p => (
                  <button key={p} onClick={() => setPage(p)}
                    className={`w-8 h-8 rounded-lg text-xs font-medium transition-all ${page === p ? 'bg-cyan-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}>
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Empty State */}
      {!searched && (
        <div className="bg-white/5 border border-white/5 rounded-2xl p-12 text-center">
          <BarChart3 className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">Search Call Records</h3>
          <p className="text-sm text-slate-400">Please fill all the necessary fields then search.</p>
          <p className="text-xs text-slate-500 mt-4">Select date range, carrier, gateway, and view option to filter CDR results.</p>
        </div>
      )}
    </div>
  );
}
