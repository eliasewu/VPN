import { Link } from 'react-router-dom';
import { Radio, ArrowLeft, Shield } from 'lucide-react';

export default function PrivacyPolicy() {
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
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 flex items-center justify-center">
            <Shield className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-bold">Privacy Policy</h1>
            <p className="text-slate-400 text-sm mt-1">Last updated: June 23, 2026</p>
          </div>
        </div>

        <div className="prose prose-invert prose-sm max-w-none space-y-8">
          <section>
            <h2 className="text-xl font-semibold text-white mb-3">1. Information We Collect</h2>
            <p className="text-slate-300 leading-relaxed">
              We collect information you provide directly: account registration data (email, name, company, phone number),
              payment information (processed securely by third-party providers — we do not store full credit card numbers),
              and communications you send to us.
            </p>
            <p className="text-slate-300 leading-relaxed mt-2">
              We also automatically collect certain technical data when you use the Service: IP addresses, browser type,
              device identifiers, operating system, pages visited, and timestamps. This helps us maintain security
              and improve the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">2. How We Use Your Information</h2>
            <p className="text-slate-300 leading-relaxed">
              We use the information we collect to:
            </p>
            <ul className="list-disc list-inside text-slate-300 space-y-1 mt-2">
              <li>Provide, maintain, and improve the Service</li>
              <li>Process transactions and send billing notifications</li>
              <li>Send technical notices, security alerts, and support messages</li>
              <li>Monitor usage patterns to optimize network performance</li>
              <li>Detect and prevent fraud, abuse, or security incidents</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">3. Data Sharing & Disclosure</h2>
            <p className="text-slate-300 leading-relaxed">
              We do not sell your personal information to third parties. We may share your data with:
            </p>
            <ul className="list-disc list-inside text-slate-300 space-y-1 mt-2">
              <li><strong>Service providers</strong> — Payment processors (Stripe, PayPal), hosting providers (OVH), and email services that operate on our behalf</li>
              <li><strong>Legal requirements</strong> — When required by law, court order, or governmental regulation</li>
              <li><strong>Business transfers</strong> — In connection with a merger, acquisition, or sale of assets</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">4. Data Security</h2>
            <p className="text-slate-300 leading-relaxed">
              We implement industry-standard security measures to protect your data, including encryption in transit (TLS 1.3),
              encrypted storage, access controls, and regular security audits. However, no method of electronic storage
              or transmission is 100% secure, and we cannot guarantee absolute security.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">5. Data Retention</h2>
            <p className="text-slate-300 leading-relaxed">
              We retain your personal information for as long as your account is active or as needed to provide the Service.
              After account closure, we retain data for up to 90 days to allow for data export, then securely delete
              or anonymize it. Billing records are retained for 7 years as required by UAE tax regulations.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">6. Your Rights</h2>
            <p className="text-slate-300 leading-relaxed">
              Depending on your jurisdiction, you may have the right to:
            </p>
            <ul className="list-disc list-inside text-slate-300 space-y-1 mt-2">
              <li>Access the personal data we hold about you</li>
              <li>Request correction of inaccurate data</li>
              <li>Request deletion of your data (subject to legal retention requirements)</li>
              <li>Object to or restrict processing of your data</li>
              <li>Data portability — receive a copy of your data in a structured format</li>
              <li>Withdraw consent at any time</li>
            </ul>
            <p className="text-slate-300 leading-relaxed mt-2">
              To exercise any of these rights,{' '}
              <Link to="/contact" className="text-cyan-400 hover:text-cyan-300">contact us</Link> or email{' '}
              <a href="mailto:info@net2app.com" className="text-cyan-400 hover:text-cyan-300">info@net2app.com</a>.
              We will respond within 30 days.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">7. Cookies</h2>
            <p className="text-slate-300 leading-relaxed">
              We use essential cookies for authentication and session management. We also use analytics cookies to
              understand how the Service is used. You can control cookie preferences through your browser settings.
              Disabling essential cookies may affect Service functionality.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">8. Third-Party Services</h2>
            <p className="text-slate-300 leading-relaxed">
              The Service integrates with third-party providers for payment processing (Stripe, PayPal),
              hosting (OVH), and authentication (Google). These services have their own privacy policies,
              and we encourage you to review them. We are not responsible for the practices of third parties.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">9. International Data Transfers</h2>
            <p className="text-slate-300 leading-relaxed">
              Your data may be processed in countries outside your residence, including the UAE, Canada (OVH),
              and the United States. We ensure appropriate safeguards are in place through standard contractual
              clauses and data processing agreements.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">10. Changes to This Policy</h2>
            <p className="text-slate-300 leading-relaxed">
              We may update this Privacy Policy from time to time. Material changes will be notified via email
              or through a notice on the Service. Continued use of the Service after changes constitutes
              acceptance of the updated policy.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">11. Contact</h2>
            <p className="text-slate-300 leading-relaxed">
              For privacy-related inquiries, please contact us:
            </p>            <p className="text-slate-300 leading-relaxed mt-2">
              Email: <a href="mailto:info@net2app.com" className="text-cyan-400 hover:text-cyan-300 transition-colors">info@net2app.com</a><br />
              <Link to="/contact" className="text-cyan-400 hover:text-cyan-300 transition-colors">Contact page →</Link><br />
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
