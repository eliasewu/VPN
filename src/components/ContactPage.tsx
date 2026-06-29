import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Radio, ArrowLeft, Mail, MapPin, Send, Loader, CheckCircle, Clock, MessageSquare } from 'lucide-react';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.message) return;

    setStatus('sending');

    // Build mailto link with form data
    const mailtoSubject = encodeURIComponent(form.subject || `Contact from ${form.name}`);
    const mailtoBody = encodeURIComponent(
      `Name: ${form.name}\n` +
      `Email: ${form.email}\n` +
      `Subject: ${form.subject || '(no subject)'}\n\n` +
      `Message:\n${form.message}`
    );

    // Open default email client
    window.location.href = `mailto:info@net2app.com?subject=${mailtoSubject}&body=${mailtoBody}`;

    // Show success status
    setStatus('sent');
    setTimeout(() => setStatus('idle'), 4000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Nav */}
      <nav className="border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
              <Radio className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">net2app.com</span>
          </Link>
          <Link to="/" className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Home
          </Link>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Contact Us</h1>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto">
            Have a question or need help? Send us a message and we'll get back to you within 24 hours.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* ── Contact Info Cards ── */}
          <div className="space-y-4">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center mb-4">
                <Mail className="w-5 h-5 text-cyan-400" />
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">Email Us</h3>
              <a href="mailto:info@net2app.com" className="text-cyan-400 hover:text-cyan-300 text-sm transition-colors">
                info@net2app.com
              </a>
              <p className="text-xs text-slate-500 mt-1">We reply within 24 hours</p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center mb-4">
                <MapPin className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">Office</h3>
              <p className="text-sm text-slate-300">Tri Angle Trade Centre FZE LLC</p>
              <p className="text-sm text-slate-400">Ajman, United Arab Emirates</p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center mb-4">
                <Clock className="w-5 h-5 text-indigo-400" />
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">Response Time</h3>
              <p className="text-sm text-slate-300">Support: within 4 hours</p>
              <p className="text-sm text-slate-400">Sales: within 24 hours</p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center mb-4">
                <MessageSquare className="w-5 h-5 text-amber-400" />
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">Quick Links</h3>
              <div className="space-y-1.5">
                <Link to="/terms" className="block text-xs text-slate-400 hover:text-cyan-400 transition-colors">Terms of Service</Link>
                <Link to="/privacy" className="block text-xs text-slate-400 hover:text-cyan-400 transition-colors">Privacy Policy</Link>
                <Link to="/" className="block text-xs text-slate-400 hover:text-cyan-400 transition-colors">Home</Link>
              </div>
            </div>
          </div>

          {/* ── Contact Form ── */}
          <div className="lg:col-span-2">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
              <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                <Send className="w-5 h-5 text-cyan-400" />
                Send a Message
              </h2>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm text-slate-300 mb-1.5">Your Name *</label>
                    <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required
                      className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                      placeholder="John Doe" />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-300 mb-1.5">Your Email *</label>
                    <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required
                      className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                      placeholder="you@company.com" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-1.5">Subject</label>
                  <input type="text" value={form.subject} onChange={e => setForm(p => ({ ...p, subject: e.target.value }))}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                    placeholder="How can we help you?" />
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-1.5">Message *</label>
                  <textarea value={form.message} onChange={e => setForm(p => ({ ...p, message: e.target.value }))} required rows={6}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all resize-none"
                    placeholder="Tell us more about your inquiry..." />
                  <p className="text-xs text-slate-500 mt-1.5 text-right">{form.message.length} characters</p>
                </div>

                <button type="submit" disabled={status === 'sending' || !form.name || !form.email || !form.message}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 rounded-xl font-semibold transition-all shadow-lg shadow-cyan-500/25">
                  {status === 'sending' ? (
                    <><Loader className="w-5 h-5 animate-spin" /> Opening Email Client...</>
                  ) : status === 'sent' ? (
                    <><CheckCircle className="w-5 h-5 text-emerald-400" /> Email Client Opened!</>
                  ) : (
                    <><Send className="w-5 h-5" /> Send Message</>
                  )}
                </button>

                {status === 'sent' && (
                  <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-300 text-sm">
                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                    Your message has been prepared in your email client. Send it directly to{' '}
                    <a href="mailto:info@net2app.com" className="text-cyan-400 underline">info@net2app.com</a>
                  </div>
                )}

                <p className="text-xs text-slate-500 text-center">
                  Your email client will open with the message pre-filled. Just click send.
                  {' '}Or email us directly at{' '}
                  <a href="mailto:info@net2app.com" className="text-cyan-400 hover:text-cyan-300 transition-colors">info@net2app.com</a>
                </p>
              </form>
            </div>

            {/* ── Support Hours ── */}
            <div className="mt-6 bg-gradient-to-br from-cyan-500/5 to-blue-600/5 border border-cyan-500/10 rounded-2xl p-6">
              <h3 className="text-sm font-semibold text-white mb-3">Support Hours</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-400">Technical Support</p>
                  <p className="text-white">24/7 — Ticket based</p>
                </div>
                <div>
                  <p className="text-slate-400">Sales & Billing</p>
                  <p className="text-white">Sun–Thu, 9:00 AM – 6:00 PM (GST)</p>
                </div>
                <div>
                  <p className="text-slate-400">Emergency</p>
                  <p className="text-white">Email priority support</p>
                </div>
                <div>
                  <p className="text-slate-400">Response Time</p>
                  <p className="text-emerald-400">Within 4 hours for support tickets</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 px-4">
        <div className="max-w-5xl mx-auto text-center text-xs text-slate-600">
          © {new Date().getFullYear()} net2app.com. All rights reserved.<br />
          Powered by Tri Angle Trade Centre FZE LLC · Registered in Ajman, UAE
        </div>
      </footer>
    </div>
  );
}
