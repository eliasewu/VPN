import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, AlertCircle, MailCheck, RefreshCw } from 'lucide-react';

const AUTH_API = import.meta.env.DEV ? 'http://127.0.0.1:3002/api/auth' : '/api/auth';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'no-token' | 'already-verified'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('no-token');
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch(`${AUTH_API}/verify?token=${encodeURIComponent(token)}`);
        const data = await res.json();

        if (data.success) {
          if (data.alreadyVerified) {
            setStatus('already-verified');
            setMessage(data.message);
          } else {
            setStatus('success');
            setMessage(data.message);
          }
        } else {
          setStatus('error');
          setMessage(data.message || 'Verification failed. The link may be expired or invalid.');
        }
      } catch {
        setStatus('error');
        setMessage('Failed to connect to the server. Please try again later.');
      }
    };

    verify();
  }, [token]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <div className="w-16 h-16 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin mx-auto mb-6" />
          <h1 className="text-2xl font-bold text-white mb-3">Verifying Your Email</h1>
          <p className="text-slate-400 text-sm">Please wait while we verify your account...</p>
        </div>
      </div>
    );
  }

  if (status === 'no-token') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full bg-amber-500/20 flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-amber-400" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-3">Invalid Link</h1>
          <p className="text-slate-400 mb-8">This verification link is missing a token. Please check your email for the correct link.</p>
          <div className="space-y-3">
            <Link to="/login" className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl font-semibold transition-all">
              Go to Login
            </Link>
            <Link to="/register" className="w-full flex items-center justify-center px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-slate-400 hover:text-white font-medium transition-all">
              Create New Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'success' || status === 'already-verified') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-6">
            {status === 'already-verified' ? (
              <Check className="w-10 h-10 text-emerald-400" />
            ) : (
              <MailCheck className="w-10 h-10 text-emerald-400" />
            )}
          </div>
          <h1 className="text-3xl font-bold text-white mb-3">
            {status === 'already-verified' ? 'Already Verified' : 'Email Verified!'}
          </h1>
          <p className="text-slate-400 mb-2">{message}</p>
          <p className="text-emerald-400 font-semibold text-sm mb-8">
            {status === 'already-verified'
              ? 'You can log in now.'
              : 'Welcome to net2app.com — you\'ve received $10 free credit!'}
          </p>
          <Link to="/login" className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl font-semibold transition-all shadow-lg shadow-cyan-500/25">
            Sign In Now
          </Link>
        </div>
      </div>
    );
  }

  // Error state
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 rounded-full bg-red-500/20 flex items-center justify-center mx-auto mb-6">
          <AlertCircle className="w-10 h-10 text-red-400" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-3">Verification Failed</h1>
        <p className="text-slate-400 mb-8">{message}</p>
        <div className="space-y-3">
          <Link to="/login" className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl font-semibold transition-all">
            Go to Login
          </Link>
          <Link to="/register" className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-slate-400 hover:text-white font-medium transition-all">
            <RefreshCw className="w-4 h-4" />
            Create New Account
          </Link>
        </div>
      </div>
    </div>
  );
}
