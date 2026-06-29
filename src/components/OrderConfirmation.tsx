import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Printer, ArrowLeft, Copy, Check, Wallet,
  Radio, Clock, ExternalLink, Download, QrCode
} from 'lucide-react';

interface OrderData {
  orderNumber: string;
  amount: number;
  walletAddress: string;
  network: string;
  date: string;
  status: 'pending' | 'completed';
  userEmail?: string;
  userName?: string;
}

export default function OrderConfirmation() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [copied, setCopied] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    try {
      const data = localStorage.getItem('net2app_current_order');
      if (data) {
        const parsed = JSON.parse(data);
        setOrder(parsed);
        // Generate QR code for wallet address
        QRCode.toDataURL(parsed.walletAddress, {
          width: 280,
          margin: 2,
          color: { dark: '#f97316', light: '#00000000' },
        }).then(setQrDataUrl).catch(() => {});
      }
    } catch {}
  }, []);

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const handlePrint = () => window.print();

  if (!order) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
            <Clock className="w-8 h-8 text-amber-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">No Order Found</h2>
          <p className="text-sm text-slate-400 mb-6">
            No recent USDT order was found. Generate an order from the billing page first.
          </p>
          <button onClick={() => navigate('/portal/billing')}
            className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 rounded-xl text-sm font-medium transition-all">
            Go to Billing
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 print:bg-white">
      {/* ── Top Bar ── */}
      <div className="sticky top-0 z-20 bg-slate-950/80 backdrop-blur-md border-b border-white/5 print:hidden">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <button onClick={() => navigate('/portal/billing')}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Billing
          </button>
          <div className="flex items-center gap-2">
            <button onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded-xl text-sm font-medium transition-all shadow-lg shadow-cyan-500/25">
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── Order Confirmation ── */}
      <div className="max-w-3xl mx-auto px-4 py-8 print:py-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 sm:p-8 print:border-2 print:border-gray-200 print:bg-white print:text-gray-900 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-white/10 print:border-gray-200 pb-6">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500/30 to-yellow-600/30 flex items-center justify-center print:bg-orange-100">
                  <Wallet className="w-5 h-5 text-orange-400 print:text-orange-600" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white print:text-gray-900">Order Confirmation</h1>
                  <p className="text-xs text-slate-400 print:text-gray-500">USDT Payment Order</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg print:bg-amber-50 print:border-amber-300">
                <p className="text-[10px] text-amber-400 uppercase tracking-wider font-medium print:text-amber-600">Status</p>
                <p className="text-sm font-semibold text-amber-300 print:text-amber-700">{order.status === 'pending' ? '⏳ Pending' : '✅ Completed'}</p>
              </div>
            </div>
          </div>

          {/* Order Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-white/5 rounded-xl print:bg-gray-50 print:border print:border-gray-200">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 print:text-gray-500">Order Number</p>
              <div className="flex items-center gap-2">
                <code className="text-sm font-mono text-orange-300 print:text-orange-700 font-semibold">{order.orderNumber}</code>
                <button onClick={() => copyText(order.orderNumber, 'order')}
                  className="p-1 hover:bg-white/5 rounded print:hidden">
                  {copied === 'order' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                </button>
              </div>
            </div>
            <div className="p-4 bg-white/5 rounded-xl print:bg-gray-50 print:border print:border-gray-200">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 print:text-gray-500">Amount</p>
              <p className="text-lg font-bold text-white print:text-gray-900">${order.amount.toFixed(2)} USDT</p>
            </div>
            <div className="p-4 bg-white/5 rounded-xl print:bg-gray-50 print:border print:border-gray-200">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 print:text-gray-500">Date</p>
              <p className="text-sm text-white print:text-gray-900">{order.date}</p>
            </div>
            <div className="p-4 bg-white/5 rounded-xl print:bg-gray-50 print:border print:border-gray-200">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1 print:text-gray-500">Network</p>
              <p className="text-sm font-mono text-orange-300 print:text-orange-700">{order.network}</p>
            </div>
          </div>

          {/* Wallet Address + QR Code */}
          <div className="p-5 bg-white/5 rounded-xl print:bg-gray-50 print:border print:border-gray-200">
            <div className="flex items-center gap-2 mb-3">
              <QrCode className="w-4 h-4 text-orange-400 print:text-orange-600" />
              <p className="text-xs text-slate-500 print:text-gray-500">Wallet Address — Scan to Pay</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* QR Code */}
              <div className="flex-shrink-0 w-36 h-36 rounded-xl bg-white p-2 flex items-center justify-center print:bg-white">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Wallet QR Code" className="w-full h-full" />
                ) : (
                  <div className="w-full h-full bg-slate-800 rounded-lg animate-pulse flex items-center justify-center">
                    <QrCode className="w-8 h-8 text-slate-600" />
                  </div>
                )}
              </div>
              {/* Address */}
              <div className="flex-1 w-full">
                <div className="flex items-center gap-2 bg-slate-900 rounded-lg p-3 border border-white/5 print:bg-gray-100 print:border-gray-300">
                  <code className="flex-1 text-sm font-mono text-orange-300 print:text-gray-800 break-all">
                    {order.walletAddress}
                  </code>
                  <button onClick={() => copyText(order.walletAddress, 'wallet')}
                    className="flex-shrink-0 p-2 bg-white/5 hover:bg-white/10 rounded-lg transition-all print:hidden">
                    {copied === 'wallet' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-600 print:text-gray-400 mt-2 text-center sm:text-left">
                  Scan this QR code with your crypto wallet app to auto-fill the address
                </p>
              </div>
            </div>
          </div>

          {/* Account Info */}
          <div className="p-5 bg-cyan-600/10 border border-cyan-500/20 rounded-xl print:bg-blue-50 print:border-blue-200">
            <div className="flex items-center gap-3 mb-3">
              <Radio className="w-5 h-5 text-cyan-400 print:text-blue-600" />
              <span className="text-sm font-semibold text-cyan-200 print:text-blue-800">Account Information</span>
            </div>
            <div className="space-y-1.5 text-sm">
              <p className="text-cyan-100/70 print:text-gray-600">
                <span className="text-slate-400 print:text-gray-500">Email:</span>{' '}
                <span className="text-white print:text-gray-900">{order.userEmail || user?.email || '—'}</span>
              </p>
              {order.userName && (
                <p className="text-cyan-100/70 print:text-gray-600">
                  <span className="text-slate-400 print:text-gray-500">Name:</span>{' '}
                  <span className="text-white print:text-gray-900">{order.userName}</span>
                </p>
              )}
              <p className="text-cyan-100/70 print:text-gray-600">
                <span className="text-slate-400 print:text-gray-500">Balance:</span>{' '}
                <span className="text-white print:text-gray-900">${user?.balance?.toFixed(2) || '0.00'}</span>
              </p>
            </div>
          </div>

          {/* Payment Instructions */}
          <div className="space-y-3 text-sm">
            <h3 className="text-sm font-semibold text-white print:text-gray-900 flex items-center gap-2">
              <Download className="w-4 h-4 text-cyan-400 print:text-blue-600" />
              Payment Instructions
            </h3>
            <div className="space-y-2.5 text-slate-400 print:text-gray-600">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 print:bg-emerald-100 print:text-emerald-700 flex items-center justify-center text-[11px] font-bold flex-shrink-0">1</span>
                <div>
                  <p className="text-white print:text-gray-900 font-medium">Send USDT to the wallet above</p>
                  <p className="text-xs mt-0.5">Send exactly <strong className="text-orange-300 print:text-orange-700">${order.amount.toFixed(2)} USDT</strong> on the <strong className="text-orange-300 print:text-orange-700">{order.network}</strong> network.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 print:bg-emerald-100 print:text-emerald-700 flex items-center justify-center text-[11px] font-bold flex-shrink-0">2</span>
                <div>
                  <p className="text-white print:text-gray-900 font-medium">Email your payment details</p>
                  <p className="text-xs mt-0.5">Send your <strong className="text-orange-300 print:text-orange-700">Order Number</strong> and TXID to <strong className="text-cyan-400 print:text-blue-600">info@net2app.com</strong></p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 print:bg-emerald-100 print:text-emerald-700 flex items-center justify-center text-[11px] font-bold flex-shrink-0">3</span>
                <div>
                  <p className="text-white print:text-gray-900 font-medium">Credit will be applied</p>
                  <p className="text-xs mt-0.5">Once confirmed, your wallet will be credited within minutes.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Warning */}
          <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl print:bg-red-50 print:border-red-200">
            <p className="text-xs font-medium text-red-300 print:text-red-700 flex items-center gap-2">
              <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
              ⚠️ Only send <strong className="text-orange-300 print:text-orange-700">{order.network}</strong> USDT to this address. Sending on other networks will result in permanent loss of funds.
            </p>
          </div>

          {/* Footer */}
          <div className="border-t border-white/10 print:border-gray-200 pt-6 text-center">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500 print:text-gray-400 mb-1">
              <Radio className="w-3.5 h-3.5" />
              <span className="font-medium text-slate-400 print:text-gray-500">net2app.com</span>
            </div>
            <p className="text-[10px] text-slate-600 print:text-gray-400">
              Powered by Tri Angle Trade Centre FZE LLC · Registered in Ajman, UAE
            </p>
            <p className="text-[10px] text-slate-600 print:text-gray-400 mt-0.5">
              Order #{order.orderNumber} · Generated on {order.date}
            </p>
          </div>

          {/* Print-only: Copy Wallet Address */}
          <div className="hidden print:block text-[10px] text-gray-400 text-center pt-2 border-t border-gray-200">
            Wallet: {order.walletAddress}
          </div>
        </div>
      </div>
    </div>
  );
}
