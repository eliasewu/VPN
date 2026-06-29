import { useState, useEffect, useRef, useCallback } from 'react';
import { Download, Server, Cpu, Radio, FileText, ChevronDown, Check, ExternalLink, Code2, Terminal, Loader, AlertCircle, X } from 'lucide-react';

const API_BASE = window.location.port === '5173'
  ? 'http://localhost:3001'
  : '';

interface FirmwareFile {
  filename: string;
  size: number;
  sizeFormatted: string;
  updatedAt: string;
  downloadUrl: string;
}

interface FirmwareTarget {
  id: string;
  label: string;
  files: FirmwareFile[];
  count: number;
}

interface DownloadItem {
  id: string;
  title: string;
  filename: string;
  desc: string;
  version: string;
  type: string;
  available: boolean;
  size: number;
  sizeFormatted: string;
  updatedAt: string;
  downloadUrl: string | null;
  firmwareTargets?: FirmwareTarget[];
}

interface DownloadProgress {
  id: string;
  received: number;       // bytes received
  total: number;          // total bytes
  speed: number;          // bytes/sec (smoothed)
  startTime: number;       // timestamp when download started
  lastChunkTime: number;   // timestamp of last progress update
  lastChunkReceived: number; // bytes received at last update
  status: 'downloading' | 'paused' | 'completed' | 'error';
  error?: string;
}

const ICONS: Record<string, typeof Server> = { pc: Server, pi: Cpu, router: Radio };

const FEATURES: Record<string, string[]> = {
  pc: ['CMER Optimization Engine', 'WireGuard Tunnel Client', 'Auto-config on first boot', 'Web-based status dashboard', 'SSH access enabled'],
  pi: ['Optimized for Raspberry Pi 3/4/5', 'Headless mode (no monitor needed)', 'Auto-connect on boot', 'LED status indicator', 'PoE compatible'],
  router: ['Based on OpenWRT 23.05', 'Pre-configured tunnel client', 'Works with 300+ router models', 'Dual-band WiFi support', 'VPN passthrough enabled'],
};

const INSTRUCTIONS: Record<string, string[]> = {
  pc: ['Build the ISO from source (see Build Guide below)', 'Burn to USB using Rufus (Windows) or dd (Linux/Mac)', 'Boot the target machine from the USB drive', 'The net2app.com agent starts automatically via systemd', 'Check your portal to verify the tunnel is connected'],
  pi: ['Download the Pi image', 'Flash to microSD (16GB+ recommended) using Raspberry Pi Imager', 'Insert SD card into Pi and power on', 'Wait 60 seconds for first boot config', 'The tunnel connects automatically — check your portal to verify'],
  router: ['Check if your router model is supported', 'Download the correct firmware file for your model', 'Flash via router admin panel (Firmware Upgrade)', 'Router will reboot — wait 2 minutes', 'Tunnel connects automatically on boot'],
};

// ── Helpers ──
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
}

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec <= 0) return '—';
  return `${formatBytes(bytesPerSec)}/s`;
}

function formatETA(remaining: number, speed: number): string {
  if (speed <= 0 || remaining <= 0) return '—';
  const secs = remaining / speed;
  if (secs < 1) return '<1s';
  if (secs < 60) return `${Math.round(secs)}s`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ${Math.round(secs % 60)}s`;
  return `${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m`;
}

export default function ClientDownloads() {
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [progressMap, setProgressMap] = useState<Record<string, DownloadProgress>>({});
  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [selectedFirmware, setSelectedFirmware] = useState<string>('');
  const [showFirmwarePicker, setShowFirmwarePicker] = useState<string | null>(null);
  const abortControllers = useRef<Record<string, AbortController>>({});
  const chunksRef = useRef<Record<string, BlobPart[]>>({});
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Periodic progress tick (updates speed/ETA every 500ms) ──
  useEffect(() => {
    tickRef.current = setInterval(() => {
      setProgressMap(prev => {
        const next = { ...prev };
        let changed = false;
        for (const [id, p] of Object.entries(next)) {
          if (p.status !== 'downloading') continue;
          const now = Date.now();
          const elapsed = now - p.lastChunkTime;
          if (elapsed > 2000) {
            // If no new data in 2s, decay speed toward 0
            next[id] = { ...p, speed: p.speed * 0.5 };
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 500);
    return () => { if (tickRef.current) clearInterval(tickRef.current); };
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/downloads`)
      .then(r => r.json())
      .then(data => setDownloads(data.downloads || []))
      .catch(() => {
        // Fallback: show static info
        setDownloads([
          { id: 'pc', title: 'PC / Server ISO', filename: 'net2app-pc-x86_64.iso', desc: 'Full bandwidth optimization for x86_64 systems.', version: 'v2.1.0', type: 'iso', available: false, size: 0, sizeFormatted: 'Build required', updatedAt: '', downloadUrl: null },
          { id: 'pi', title: 'Raspberry Pi Image', filename: 'net2app-rpi.img', desc: 'Lightweight ARM image for Pi 3/4/5.', version: 'v2.1.0', type: 'img', available: false, size: 0, sizeFormatted: 'Build required', updatedAt: '', downloadUrl: null },
          { id: 'router', title: 'Router Firmware', filename: 'openwrt-firmware.bin', desc: 'OpenWRT-based firmware for 300+ router models.', version: 'v2.0.0', type: 'bin', available: false, size: 0, sizeFormatted: 'Build required', updatedAt: '', downloadUrl: null },
        ]);
      })
      .finally(() => setLoading(false));
  }, []);

  // ── Start / Resume download ──
  const startDownload = useCallback(async (item: DownloadItem) => {
    if (!item.downloadUrl) return;

    const existing = progressMap[item.id];
    // If already completed, just save again
    if (existing?.status === 'completed') return;

    const controller = new AbortController();
    abortControllers.current[item.id] = controller;

    // Use full URL pointing to the API server (handles CORS and streaming in one place)
    const dlUrl = `${API_BASE}${item.downloadUrl}`;
    const startTime = Date.now();
    // Initialize chunks ref array for this download
    chunksRef.current[item.id] = [];

    const initialProgress: DownloadProgress = {
      id: item.id,
      received: existing?.received || 0,
      total: item.size,
      speed: 0,
      startTime,
      lastChunkTime: startTime,
      lastChunkReceived: existing?.received || 0,
      status: 'downloading',
    };
    setProgressMap(prev => ({ ...prev, [item.id]: initialProgress }));

    try {
      const headers: Record<string, string> = {};
      if (initialProgress.received > 0) {
        headers['Range'] = `bytes=${initialProgress.received}-`;
      }

      const res = await fetch(dlUrl, { signal: controller.signal, headers });
      if (!res.ok && res.status !== 206) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const contentLength = parseInt(res.headers.get('Content-Length') || '0', 10);
      const total = res.status === 206
        ? item.size  // range request — total is known
        : contentLength || item.size;

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Stream not supported');

      const pump = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const now = Date.now();
          // Accumulate chunks in ref (not React state) for performance
          chunksRef.current[item.id]?.push(value);

          setProgressMap(prev => {
            const cur = prev[item.id];
            if (!cur || cur.status === 'paused') return prev;

            const received = cur.received + value.length;
            const elapsed = now - cur.lastChunkTime;
            const bytesSinceLast = received - cur.lastChunkReceived;

            // Smooth speed: 70% old + 30% instant
            const instantSpeed = elapsed > 0 ? (bytesSinceLast / elapsed) * 1000 : 0;
            const speed = cur.speed > 0
              ? cur.speed * 0.7 + instantSpeed * 0.3
              : instantSpeed;

            const isComplete = received >= total;
            return {
              ...prev,
              [item.id]: {
                ...cur,
                received,
                speed,
                lastChunkTime: now,
                lastChunkReceived: received,
                status: isComplete ? 'completed' as const : 'downloading' as const,
              },
            };
          });
        }

        // Download complete — assemble blob from ref and trigger save
        const allChunks = chunksRef.current[item.id] || [];
        delete chunksRef.current[item.id];
        
        const blob = new Blob(allChunks);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 60000);

        setProgressMap(prev => ({
          ...prev,
          [item.id]: { ...prev[item.id], status: 'completed' as const },
        }));

        // Auto-clear completed status after 8s
        setTimeout(() => {
          setProgressMap(prev => {
            const next = { ...prev };
            delete next[item.id];
            return next;
          });
          delete abortControllers.current[item.id];
        }, 8000);
      };

      pump().catch(err => {
        if (err.name === 'AbortError') return;
        setProgressMap(prev => ({
          ...prev,
          [item.id]: { ...prev[item.id], status: 'error', error: err.message },
        }));
      });

    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setProgressMap(prev => ({
        ...prev,
        [item.id]: { ...prev[item.id], status: 'error', error: err.message },
      }));
    }
  }, [API_BASE, progressMap]);

  // ── Cancel download ──
  const cancelDownload = useCallback((id: string) => {
    const controller = abortControllers.current[id];
    if (controller) {
      controller.abort();
      delete abortControllers.current[id];
    }
    setProgressMap(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  // ── Cleanup on unmount ──
  useEffect(() => {
    return () => {
      for (const id of Object.keys(abortControllers.current)) {
        abortControllers.current[id]?.abort();
      }
      abortControllers.current = {};
    };
  }, []);

  const buildCmds = `# Clone the repo
  git clone https://github.com/triangletrade2022-lgtm/vpn.net2app.git
  cd vpn.net2app/client-iso
  
  # Build all 3 images
  make all
  
  # Or build individually
  make pc      # PC/Server x86_64 ISO
  make pi      # Raspberry Pi ARM64 image
  make router  # Router firmware (OpenWRT)`;

  const tools = [
    { name: 'Rufus', desc: 'Burn ISO to USB on Windows', url: 'https://rufus.ie' },
    { name: 'Raspberry Pi Imager', desc: 'Flash Pi ISO to microSD', url: 'https://www.raspberrypi.com/software/' },
    { name: 'Etcher', desc: 'Cross-platform USB burner', url: 'https://www.balena.io/etcher/' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Downloads</h1>
        <p className="text-slate-400 mt-1">Download pre-built ISO images for your hardware.</p>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader className="w-6 h-6 text-cyan-400 animate-spin" />
          <span className="ml-3 text-sm text-slate-400">Loading downloads…</span>
        </div>
      )}

      {/* ISOs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {downloads.map(item => {
          const Icon = ICONS[item.id] || Server;
          const features = FEATURES[item.id] || [];
          const instructions = INSTRUCTIONS[item.id] || [];
          return (
          <div key={item.id} className="group bg-white/5 border border-white/5 hover:border-cyan-500/20 rounded-2xl overflow-hidden transition-all">
            {/* Header */}
            <div className="p-6 pb-4">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                  <Icon className="w-8 h-8" />
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">{item.version}</div>
                  <div className="text-xs text-slate-600">{item.sizeFormatted}</div>
                </div>
              </div>
              <h3 className="text-lg font-semibold text-white mb-1">{item.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">{item.desc}</p>
              {item.updatedAt && (
                <p className="text-xs text-slate-500 mb-2">Updated: {new Date(item.updatedAt).toLocaleDateString()}</p>
              )}

              {/* Availability badge */}
              <div className="mb-3">
                {item.available ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px] font-medium rounded-full">
                    <Check className="w-3 h-3" /> Ready to download
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-medium rounded-full">
                    <AlertCircle className="w-3 h-3" /> Not built yet
                  </span>
                )}
              </div>

              {/* Features */}
              <div className="space-y-1.5 mb-4">
                {features.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
                    <Check className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                    {f}
                  </div>
                ))}
              </div>
            </div>

            {/* Download Button / Progress */}
            <div className="px-6 pb-6">
              {item.available && item.downloadUrl ? (
                (() => {
                  const prog = progressMap[item.id];
                  const isActive = prog && (prog.status === 'downloading' || prog.status === 'paused');
                  const isComplete = prog?.status === 'completed';
                  const isError = prog?.status === 'error';

                  if (isComplete) {
                    return (
                      <div className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-sm font-medium text-emerald-300">
                        <Check className="w-4 h-4" />
                        Downloaded Successfully
                      </div>
                    );
                  }

                  if (isActive) {
                    const pct = prog.total > 0 ? Math.min(100, (prog.received / prog.total) * 100) : 0;
                    const remaining = prog.total - prog.received;
                    return (
                      <div className="space-y-3">
                        {/* Progress bar */}
                        <div className="relative h-3 bg-white/10 rounded-full overflow-hidden">
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-[10px] font-bold text-white drop-shadow-md z-10">
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                          <div
                            className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-300 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        {/* Stats row: received, speed, ETA */}
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-white/5 rounded-lg py-1.5">
                            <p className="text-[10px] text-slate-500">Downloaded</p>
                            <p className="text-xs font-mono text-white font-medium">
                              {formatBytes(prog.received)}
                              <span className="text-slate-500"> / {formatBytes(prog.total)}</span>
                            </p>
                          </div>
                          <div className="bg-white/5 rounded-lg py-1.5">
                            <p className="text-[10px] text-slate-500">Speed</p>
                            <p className="text-xs font-mono text-cyan-300 font-medium">
                              {formatSpeed(prog.speed)}
                            </p>
                          </div>
                          <div className="bg-white/5 rounded-lg py-1.5">
                            <p className="text-[10px] text-slate-500">ETA</p>
                            <p className="text-xs font-mono text-emerald-300 font-medium">
                              {formatETA(remaining, prog.speed)}
                            </p>
                          </div>
                        </div>

                        {/* Cancel button */}
                        <button onClick={() => cancelDownload(item.id)}
                          className="w-full flex items-center justify-center gap-1.5 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-xs text-red-300 font-medium transition-all">
                          <X className="w-3.5 h-3.5" /> Cancel Download
                        </button>
                      </div>
                    );
                  }

                  if (isError) {
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 px-4 py-2.5 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-300">
                          <AlertCircle className="w-4 h-4 flex-shrink-0" />
                          {prog.error || 'Download failed'}
                        </div>
                        <button onClick={() => startDownload(item)}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl text-sm font-medium transition-all shadow-lg shadow-cyan-500/20">
                          <Download className="w-4 h-4" /> Retry Download
                        </button>
                      </div>
                    );
                  }

                  // Firmware picker (router only)
                  if (item.id === 'router' && item.firmwareTargets && item.firmwareTargets.length > 0) {
                    const isPickerOpen = showFirmwarePicker === item.id;
                    return (
                      <div className="space-y-2">
                        <button
                          onClick={() => setShowFirmwarePicker(isPickerOpen ? null : item.id)}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl text-sm font-medium transition-all shadow-lg shadow-cyan-500/20"
                        >
                          <Download className="w-4 h-4" />
                          Select Router Firmware
                        </button>

                        {isPickerOpen && (
                          <div className="bg-slate-900/90 border border-white/10 rounded-xl p-3 space-y-3 max-h-[320px] overflow-y-auto">
                            {item.firmwareTargets.map(target => (
                              <div key={target.id} className="space-y-1.5">
                                <p className="text-xs font-medium text-cyan-300 uppercase tracking-wider">
                                  {target.label} ({target.count} files)
                                </p>
                                <div className="space-y-1">
                                  {target.files.map(fw => {
                                    const isSelected = selectedFirmware === fw.filename && selectedTarget === target.id;
                                    return (
                                      <button
                                        key={fw.filename}
                                        onClick={() => {
                                          setSelectedTarget(target.id);
                                          setSelectedFirmware(fw.filename);
                                          startDownload({
                                            ...item,
                                            downloadUrl: fw.downloadUrl,
                                            filename: fw.filename,
                                            size: fw.size,
                                            sizeFormatted: fw.sizeFormatted,
                                          });
                                          setShowFirmwarePicker(null);
                                        }}
                                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all ${
                                          isSelected
                                            ? 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-200'
                                            : 'bg-white/5 hover:bg-white/10 border border-white/5 text-slate-300'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 truncate">
                                          <Download className="w-3 h-3 flex-shrink-0" />
                                          <span className="truncate font-mono">{fw.filename}</span>
                                        </div>
                                        <span className="text-slate-500 flex-shrink-0 ml-2">{fw.sizeFormatted}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Idle state — trigger download via direct nginx path
                  // PC and Pi use /downloads/ (served directly by nginx, most reliable)
                  // Router firmware uses the /api/router/firmware/ picker
                  const dlLink = item.id === 'pc' || item.id === 'pi'
                    ? `/downloads/${item.filename}`
                    : `${API_BASE}${item.downloadUrl}`;
                  return (
                    <button onClick={() => window.location.href = dlLink}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl text-sm font-medium transition-all shadow-lg shadow-cyan-500/20">
                      <Download className="w-4 h-4" />
                      Download {item.title}
                    </button>
                  );
                })()
              ) : (
                <button onClick={() => document.getElementById('build-guide')?.scrollIntoView({ behavior: 'smooth' })}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white rounded-xl text-sm font-medium transition-all">
                  <Terminal className="w-4 h-4" />
                  Build from Source
                </button>
              )}
            </div>

            {/* Instructions (collapsible) */}
            <details className="border-t border-white/5 group-open:border-cyan-500/20">
              <summary className="flex items-center gap-2 px-6 py-3 text-xs text-slate-400 hover:text-white cursor-pointer transition-colors">
                <ChevronDown className="w-3 h-3" />
                Installation Instructions
              </summary>
              <div className="px-6 pb-4 space-y-2">
                {instructions.map((step, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-slate-500">
                    <span className="w-5 h-5 rounded-full bg-cyan-500/10 text-cyan-400 flex items-center justify-center text-[10px] flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    {step}
                  </div>
                ))}
              </div>
            </details>
          </div>
        );
        })}
      </div>

      {/* Build Guide */}
      <div id="build-guide" className="bg-gradient-to-br from-emerald-600/10 to-cyan-600/10 border border-emerald-500/20 rounded-2xl p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Terminal className="w-5 h-5 text-emerald-400" />
          Build ISOs from Source
        </h3>
        <p className="text-sm text-emerald-200 mb-4">
          The ISO images are built from open-source scripts in our GitHub repo. 
          Build them yourself on any Debian/Ubuntu machine — no special hardware needed.
        </p>

        <div className="bg-slate-950/80 border border-white/5 rounded-xl p-4 mb-4 overflow-x-auto">
          <pre className="text-xs text-emerald-300 font-mono leading-relaxed whitespace-pre">{buildCmds}</pre>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a href="https://github.com/triangletrade2022-lgtm/vpn.net2app/tree/master/client-iso"
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-between p-4 bg-white/5 rounded-xl hover:bg-white/[0.07] transition-all group">
            <div className="flex items-center gap-3">
              <Code2 className="w-5 h-5 text-slate-400 group-hover:text-emerald-400 transition-colors" />
              <div>
                <p className="text-sm font-medium text-white group-hover:text-emerald-400 transition-colors">Source Code</p>
                <p className="text-xs text-slate-500">client-iso/ directory</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
          </a>
          <a href="https://github.com/triangletrade2022-lgtm/vpn.net2app/blob/master/client-iso/README.md"
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-between p-4 bg-white/5 rounded-xl hover:bg-white/[0.07] transition-all group">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-slate-400 group-hover:text-emerald-400 transition-colors" />
              <div>
                <p className="text-sm font-medium text-white group-hover:text-emerald-400 transition-colors">Build Docs</p>
                <p className="text-xs text-slate-500">README & instructions</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
          </a>
          <div className="p-4 bg-white/5 rounded-xl">
            <p className="text-sm font-medium text-emerald-300 mb-1">Docker Build</p>
            <p className="text-xs text-slate-400">docker build -t vpnnet-iso-builder . && docker run --privileged vpnnet-iso-builder</p>
          </div>
        </div>
      </div>

      {/* Tools */}
      <div className="bg-white/5 border border-white/5 rounded-2xl p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-cyan-400" />
          Burning Tools
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {tools.map((tool, i) => (
            <a key={i} href={tool.url} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-between p-4 bg-white/5 rounded-xl hover:bg-white/[0.07] transition-all group">
              <div>
                <p className="text-sm font-medium text-white group-hover:text-cyan-400 transition-colors">{tool.name}</p>
                <p className="text-xs text-slate-500">{tool.desc}</p>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 transition-colors" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
