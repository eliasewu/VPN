import { Shield, Server, MessageSquare, Phone, Check, X as XIcon } from 'lucide-react';

// ── Pricing Data ──

const VPN_PORTS = [
  { ports: 16, price: 24 },
  { ports: 32, price: 48 },
  { ports: 64, price: 96 },
  { ports: 128, price: 192 },
  { ports: 256, price: 384 },
];

const SIP_TRUNK_PORTS = [
  { ports: 30, price: 60 },
  { ports: 60, price: 120 },
  { ports: 120, price: 240 },
  { ports: 250, price: 500 },
  { ports: 500, price: 1000 },
];

const VOS_CC = [
  { cc: 500, price: 25 },
  { cc: 1000, price: 50 },
  { cc: 5000, price: 99 },
  { cc: 10000, price: 179 },
];

const BLAST_VOLUMES = [
  { volume: '5M', price: 150 },
  { volume: '15M', price: 299 },
  { volume: 'Unlimited', price: 400 },
];

const PRO_VOLUMES = [
  { volume: '5M', price: 199 },
  { volume: '15M', price: 350 },
  { volume: 'Unlimited', price: 450 },
];

const REGIONS = ['Bangladesh', 'India', 'Singapore', 'USA', 'Germany', 'Netherlands', 'Canada', 'UAE'];

const FEATURES = {
  vpn: {
    name: 'VPN',
    icon: <Shield className="w-5 h-5" />,
    accent: 'emerald',
    tagline: 'Secure encrypted tunnel for VoIP traffic',
    pricePerUnit: '$1.50/port/mo',
    setupFee: '$49 one-time',
    minPorts: 'Min 16 ports',
    features: ['WireGuard tunnel', 'Multi-country regions', 'Codec filtering (G.711, G.729, Opus)', 'Auto-provisioning agent', 'Heartbeat monitoring', '24/7 support'],
  },
  iptsp: {
    name: 'IPTSP Config',
    icon: <Phone className="w-5 h-5" />,
    accent: 'blue',
    tagline: 'VoIP termination configuration',
    pricePerUnit: '$2.00/port/mo',
    setupFee: 'Included',
    minPorts: 'Min 16 ports',
    features: ['SIP trunk termination', 'Bangladesh/India coverage', 'Codec negotiation', 'CLI translation rules', 'Billing integration', '24/7 support'],
  },
  sip: {
    name: 'SIP Trunk',
    icon: <Server className="w-5 h-5" />,
    accent: 'violet',
    tagline: 'SIP trunking service',
    pricePerUnit: '$2.00/port/mo',
    setupFee: 'Included',
    minPorts: 'Min 30 ports',
    features: ['SIP trunk connection', 'Multi-carrier routing', 'DDoS protection', 'SLA 99.9% uptime', 'Real-time monitoring', '24/7 support'],
  },
  vos: {
    name: 'VOS3000',
    icon: <Server className="w-5 h-5" />,
    accent: 'violet',
    tagline: 'VoIP softswitch rental',
    pricePerUnit: 'From $25/mo',
    setupFee: '$50 one-time (5,000 CC included)',
    features: ['VOS3000 softswitch', '5,000 CC included with installation', 'Trunk management', 'Rate card support', 'CDR & reporting', '30-day support'],
  },
  blast: {
    name: 'Net2app Blast Rental',
    icon: <MessageSquare className="w-5 h-5" />,
    accent: 'cyan',
    tagline: 'Bulk SMS blast server rental',
    pricePerUnit: 'From $150/mo',
    setupFee: 'No setup fee',
    features: ['Bulk SMS blast server', 'SMPP & HTTP protocols', '5M–Unlimited volume', 'Delivery reports', 'Sender ID support', 'Real-time analytics'],
  },
  pro: {
    name: 'Netapp Pro',
    icon: <MessageSquare className="w-5 h-5" />,
    accent: 'amber',
    tagline: 'Premium SMS pro server rental',
    pricePerUnit: 'From $199/mo',
    setupFee: 'No setup fee',
    features: ['Premium SMS pro server', 'SMPP & HTTP protocols', '5M–Unlimited volume', 'Priority routing', 'Dedicated IP', 'Priority support 24/7'],
  },
};

const accentClasses = {
  emerald: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    text: 'text-emerald-400',
    badge: 'bg-emerald-600/20 text-emerald-300',
    header: 'bg-emerald-600/10',
    row: 'hover:bg-emerald-500/5',
  },
  blue: {
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/30',
    text: 'text-blue-400',
    badge: 'bg-blue-600/20 text-blue-300',
    header: 'bg-blue-600/10',
    row: 'hover:bg-blue-500/5',
  },
  violet: {
    bg: 'bg-violet-500/10',
    border: 'border-violet-500/30',
    text: 'text-violet-400',
    badge: 'bg-violet-600/20 text-violet-300',
    header: 'bg-violet-600/10',
    row: 'hover:bg-violet-500/5',
  },
  cyan: {
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/30',
    text: 'text-cyan-400',
    badge: 'bg-cyan-600/20 text-cyan-300',
    header: 'bg-cyan-600/10',
    row: 'hover:bg-cyan-500/5',
  },
  amber: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    text: 'text-amber-400',
    badge: 'bg-amber-600/20 text-amber-300',
    header: 'bg-amber-600/10',
    row: 'hover:bg-amber-500/5',
  },
};

// ── Pricing Table Component ──

function PricingTable({ title, icon, accent, headers, rows }: {
  title: string;
  icon: React.ReactNode;
  accent: keyof typeof accentClasses;
  headers: string[];
  rows: (string | number)[][];
}) {
  const ac = accentClasses[accent];

  return (
    <div className="bg-white/[0.03] border border-white/5 rounded-2xl overflow-hidden">
      <div className={`px-6 py-4 ${ac.header} border-b border-white/5 flex items-center gap-3`}>
        <div className={`${ac.text}`}>{icon}</div>
        <h3 className="text-sm font-bold text-white">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5">
              {headers.map((h, i) => (
                <th key={i} className={`px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider ${i === headers.length - 1 ? 'text-right text-emerald-400' : 'text-slate-400'}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.03]">
            {rows.map((row, ri) => (
              <tr key={ri} className={`${ac.row} transition-colors`}>
                {row.map((cell, ci) => (
                  <td key={ci} className={`px-5 py-3 ${ci === headers.length - 1 ? 'text-right font-bold font-mono text-emerald-400' : ci === 0 ? 'text-white font-medium' : 'text-slate-300'}`}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Main Component ──

export default function ServiceRates() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Service Rates</h1>
        <p className="text-slate-400">Complete pricing for all services and regions</p>
      </div>

      {/* Service Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Object.entries(FEATURES).map(([key, svc]) => {
          const ac = accentClasses[svc.accent as keyof typeof accentClasses];
          return (
            <div key={key} className={`bg-white/[0.03] border border-white/5 rounded-2xl p-6 space-y-4 hover:border-white/10 transition-all`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${ac.bg} flex items-center justify-center ${ac.text}`}>
                  {svc.icon}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{svc.name}</h3>
                  <p className="text-xs text-slate-400">{svc.tagline}</p>
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className={`text-2xl font-bold ${ac.text}`}>{svc.pricePerUnit}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                <span className="px-2 py-0.5 bg-white/5 rounded-md font-mono">Setup: {svc.setupFee}</span>
                {(svc as any).minPorts && (
                  <span className="px-2 py-0.5 bg-amber-500/10 text-amber-300 rounded-md font-mono">{(svc as any).minPorts}</span>
                )}
              </div>
              <ul className="space-y-2 pt-2 border-t border-white/5">
                {svc.features.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs text-slate-300">
                    <Check className={`w-3.5 h-3.5 ${ac.text} flex-shrink-0`} />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* VPN Pricing Table */}
      <PricingTable
        title="VPN — Port-Based Pricing (Min 16 ports)"
        icon={<Shield className="w-5 h-5" />}
        accent="emerald"
        headers={['Ports', 'Per Port', 'Monthly', 'Yearly']}
        rows={VPN_PORTS.map(p => [
          `${p.ports} Ports`,
          '$1.50/mo',
          `$${p.price.toFixed(2)}/mo`,
          `$${(p.price * 12).toFixed(2)}/yr`,
        ])}
      />

      {/* IPTSP Pricing Note */}
      <div className="bg-blue-500/5 border border-blue-500/20 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <Phone className="w-5 h-5 text-blue-400" />
          <div>
            <p className="text-sm font-semibold text-white">IPTSP Config — $2.00/port/mo</p>
            <p className="text-xs text-slate-400">Minimum 16 ports. Per-port VoIP termination configuration with full carrier setup.</p>
          </div>
        </div>
      </div>

      {/* SIP Trunk Pricing Table */}
      <PricingTable
        title="SIP Trunk — Port-Based Pricing (Min 30 ports)"
        icon={<Server className="w-5 h-5" />}
        accent="violet"
        headers={['Ports', 'Per Port', 'Monthly', 'Yearly']}
        rows={SIP_TRUNK_PORTS.map(p => [
          `${p.ports} Ports`,
          '$2.00/mo',
          `$${p.price.toFixed(2)}/mo`,
          `$${(p.price * 12).toFixed(2)}/yr`,
        ])}
      />

      {/* VOS3000 Pricing Table */}
      <PricingTable
        title="VOS3000 — Concurrent Call Pricing"
        icon={<Server className="w-5 h-5" />}
        accent="violet"
        headers={['Concurrent Calls', 'Per CC', 'Monthly', 'Yearly']}
        rows={VOS_CC.map(p => [
          `${p.cc.toLocaleString()} CC`,
          `$${(p.price / p.cc).toFixed(4)}/cc`,
          `$${p.price.toFixed(2)}/mo`,
          `$${(p.price * 12).toFixed(2)}/yr`,
        ])}
      />

      {/* Net2app Blast Pricing Table */}
      <PricingTable
        title="Net2app Blast Rental — Volume-Based Pricing"
        icon={<MessageSquare className="w-5 h-5" />}
        accent="cyan"
        headers={['Volume / Month', 'Per SMS', 'Monthly', 'Yearly']}
        rows={BLAST_VOLUMES.map(p => {
          const count = p.volume === 'Unlimited' ? null : parseInt(p.volume.replace('M', ''));
          return [
            p.volume === 'Unlimited' ? 'Unlimited' : `${p.volume} SMS`,
            count ? `$${(p.price / (count * 1000000)).toFixed(6)}/sms` : '—',
            `$${p.price.toFixed(2)}/mo`,
            `$${(p.price * 12).toFixed(2)}/yr`,
          ];
        })}
      />

      {/* Netapp Pro Pricing Table */}
      <PricingTable
        title="Netapp Pro — Premium Volume-Based Pricing"
        icon={<MessageSquare className="w-5 h-5" />}
        accent="amber"
        headers={['Volume / Month', 'Per SMS', 'Monthly', 'Yearly']}
        rows={PRO_VOLUMES.map(p => {
          const count = p.volume === 'Unlimited' ? null : parseInt(p.volume.replace('M', ''));
          return [
            p.volume === 'Unlimited' ? 'Unlimited' : `${p.volume} SMS`,
            count ? `$${(p.price / (count * 1000000)).toFixed(6)}/sms` : '—',
            `$${p.price.toFixed(2)}/mo`,
            `$${(p.price * 12).toFixed(2)}/yr`,
          ];
        })}
      />

      {/* Installation Fees */}
      <div className="bg-white/[0.03] border border-white/5 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-amber-600/10 border-b border-white/5">
          <h3 className="text-sm font-bold text-white">One-Time Installation Fees</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Service</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Setup Fee</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">Includes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.03]">
              <tr className="hover:bg-amber-500/5 transition-colors">
                <td className="px-5 py-3 text-white font-medium">VPN Installation</td>
                <td className="px-5 py-3 text-amber-400 font-bold font-mono">$49.00</td>
                <td className="px-5 py-3 text-slate-300 text-xs">Full server setup, VPN tunnel config, 30-day support</td>
              </tr>
              <tr className="hover:bg-amber-500/5 transition-colors">
                <td className="px-5 py-3 text-white font-medium">VOS3000 Installation</td>
                <td className="px-5 py-3 text-amber-400 font-bold font-mono">$50.00</td>
                <td className="px-5 py-3 text-slate-300 text-xs">VOS3000 setup, 5,000 CC included, trunk config, 30-day support</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Region Availability */}
      <div className="bg-white/[0.03] border border-white/5 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-white/[0.03] border-b border-white/5">
          <h3 className="text-sm font-bold text-white">Available Regions</h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {REGIONS.map(r => (
              <div key={r} className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.03] border border-white/5 rounded-xl">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-sm text-slate-300">{r}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Not Included */}
      <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-6 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <XIcon className="w-4 h-4 text-red-400" /> Not Included in Base Price
        </h3>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {['Custom domain / SSL', 'Dedicated IP address', 'SLA guarantee (>99.9%)', 'Priority phone support', 'On-premise deployment', 'Custom integrations'].map(item => (
            <li key={item} className="flex items-center gap-2 text-xs text-slate-400">
              <XIcon className="w-3 h-3 text-red-400/60" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Footer */}
      <div className="text-center py-4 border-t border-white/5">
        <p className="text-xs text-slate-500">All prices in USD. Taxes may apply. Prices subject to change with 30-day notice.</p>
        <p className="text-xs text-slate-500 mt-1">Contact sales@net2app.com for enterprise pricing and custom plans.</p>
      </div>
    </div>
  );
}
