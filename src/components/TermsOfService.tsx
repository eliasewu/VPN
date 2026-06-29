import { Link } from 'react-router-dom';
import { Radio, ArrowLeft } from 'lucide-react';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Simple Nav */}
      <nav className="border-b border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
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

      <div className="max-w-4xl mx-auto px-4 py-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-8">Terms of Service</h1>
        <p className="text-slate-400 text-sm mb-8">Last updated: June 23, 2026</p>

        <div className="prose prose-invert prose-sm max-w-none space-y-8">
          <section>
            <h2 className="text-xl font-semibold text-white mb-3">1. Acceptance of Terms</h2>
            <p className="text-slate-300 leading-relaxed">
              By accessing or using the net2app.com platform ("the Service"), operated by Tri Angle Trade Centre FZE LLC,
              registered in Ajman, UAE, you agree to be bound by these Terms of Service. If you do not agree, do not use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">2. Description of Service</h2>
            <p className="text-slate-300 leading-relaxed">
              net2app.com provides VoIP bandwidth optimization, encrypted tunnel management, SIP trunk configuration,
              multi-channel messaging, and related infrastructure services. The Service is provided on a pay-as-you-go
              or monthly subscription basis as selected by the user.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">3. User Accounts</h2>
            <p className="text-slate-300 leading-relaxed">
              You are responsible for maintaining the confidentiality of your account credentials and for all activities
              that occur under your account. You must notify us immediately of any unauthorized use. You must be at least
              18 years old to use the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">4. Payments & Billing</h2>
            <p className="text-slate-300 leading-relaxed">
              Services are billed in advance on a monthly per-port basis or via prepaid wallet credit. All payments are
              non-refundable except as expressly stated. Wallet credits expire 12 months after the last top-up.
              Pricing may change with 30 days notice. Users are responsible for all applicable taxes.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">5. Acceptable Use</h2>
            <p className="text-slate-300 leading-relaxed">
              You agree not to use the Service for any unlawful purpose or in violation of any applicable laws or regulations.
              Prohibited activities include, but are not limited to: spam, fraud, phishing, denial-of-service attacks,
              distributing malware, or any activity that disrupts the integrity of the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">6. Service Level</h2>
            <p className="text-slate-300 leading-relaxed">
              We strive to maintain 99.9% uptime but do not guarantee uninterrupted service. We are not liable for
              service interruptions due to factors outside our reasonable control, including ISP outages, network
              congestion, or force majeure events. Scheduled maintenance will be communicated in advance.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">7. Limitation of Liability</h2>
            <p className="text-slate-300 leading-relaxed">
              To the maximum extent permitted by law, Tri Angle Trade Centre FZE LLC shall not be liable for any
              indirect, incidental, special, consequential, or punitive damages arising from your use of the Service.
              Our total liability shall not exceed the amount paid by you in the 12 months preceding the claim.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">8. Termination</h2>
            <p className="text-slate-300 leading-relaxed">
              We reserve the right to suspend or terminate your access to the Service at any time for violation of
              these Terms or for any other reason with 7 days notice. Upon termination, your wallet balance will be
              refunded within 30 days, less any outstanding charges.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">9. Governing Law</h2>
            <p className="text-slate-300 leading-relaxed">
              These Terms shall be governed by and construed in accordance with the laws of the United Arab Emirates,
              specifically the Emirate of Ajman. Any disputes shall be resolved in the courts of Ajman, UAE.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">10. Contact</h2>
            <p className="text-slate-300 leading-relaxed">
              For questions about these Terms, please contact us at{' '}
              <a href="mailto:info@net2app.com" className="text-cyan-400 hover:text-cyan-300 transition-colors">info@net2app.com</a>.
              <br />
              <Link to="/contact" className="text-cyan-400 hover:text-cyan-300 transition-colors">Contact page →</Link>
              <br />
              Tri Angle Trade Centre FZE LLC
              <br />
              Ajman, United Arab Emirates
            </p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-white/5 text-center">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Home
          </Link>
        </div>
      </div>

      <footer className="border-t border-white/5 py-8 px-4">
        <div className="max-w-4xl mx-auto text-center text-xs text-slate-600">
          © {new Date().getFullYear()} net2app.com. All rights reserved.<br />
          Powered by Tri Angle Trade Centre FZE LLC · Registered in Ajman, UAE
        </div>
      </footer>
    </div>
  );
}
