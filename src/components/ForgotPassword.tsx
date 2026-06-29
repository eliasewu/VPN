import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Radio, Mail, AlertCircle, Loader, CheckCircle, KeyRound } from 'lucide-react';

const AUTH_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/auth' : '/api/auth';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email) { setError('Email is required'); return; }

    setStatus('loading');
    try {
      const res = await fetch(`${AUTH_API}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.success) {
        setStatus('sent');
      } else {
        setStatus('error');
        setError(data.message || 'Something went wrong');
      }
    } catch {
      setStatus('error');
      setError('Connection failed. Please try again.');
    }
  };

  if (status === 'sent') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full bg-cyan-500/20 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-cyan-400" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-3">Check Your Email</h1>
          <p className="text-slate-400 mb-2">We sent a password reset link to</p>
          <p className="text-cyan-400 font-semibold text-lg mb-6">{email}</p>
          <p className="text-slate-500 text-sm mb-8">Click the link in the email to set a new password. The link expires in 1 hour.</p>
          <div className="space-y-3">
            <Link to="/login" className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl font-semibold transition-all shadow-lg shadow-cyan-500/25">
              Back to Login
            </Link>
            <button onClick={() => setStatus('idle')} className="w-full flex items-center justify-center px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-slate-400 hover:text-white font-medium transition-all">
              Try a different email
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
              <Radio className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">net2app.com</span>
          </Link>
          <h1 className="text-2xl font-bold text-white mt-6 mb-2">Reset Your Password</h1>
          <p className="text-slate-400 text-sm">Enter your email and we'll send you a reset link</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-slate-300 mb-1.5 block">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                placeholder="you@company.com" required />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <button type="submit" disabled={status === 'loading'}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 rounded-xl font-semibold transition-all shadow-lg shadow-cyan-500/25">
            {status === 'loading' ? (
              <><Loader className="w-5 h-5 animate-spin" /> Sending reset link...</>
            ) : (
              <><KeyRound className="w-5 h-5" /> Send Reset Link</>
            )}
          </button>

          <p className="text-center text-sm text-slate-500 pt-2">
            Remember your password?{' '}
            <Link to="/login" className="text-cyan-400 hover:text-cyan-300 transition-colors font-medium">Sign In</Link>
          </p>
          <p className="text-center text-xs text-slate-600">
            <Link to="/" className="hover:text-slate-400 transition-colors">← Back to Home</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
