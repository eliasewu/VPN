#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════
 *  Kamailio Subscriber Sync API Server
 *  Reads /var/lib/kamailio/kamailio.db and serves REST API on :3001
 *
 *  Start:    node kamailio-api-server.js
 *  Test:     curl http://127.0.0.1:3001/api/kamailio/subscribers
 *  Install:  cp kamailio-api.service /etc/systemd/system/
 *            systemctl enable kamailio-api && systemctl start kamailio-api
 * ═══════════════════════════════════════════════════════════════════
 *
 *  API Endpoints:
 *  ────────────────────────────────────────────────────────────────
 *  GET /api/kamailio/subscribers
 *    → { count: 42, subscribers: [{ id, username, domain, password,
 *         ha1, ha1b, email_address }] }
 *
 *  GET /api/kamailio/subscribers/:username
 *    → { subscriber: { id, username, domain, password, ... } }
 *
 *  GET /health
 *    → { status: "ok", db: "connected"|"error", uptime: 1234 }
 */

'use strict';

import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

// ── Configuration ──────────────────────────────────────────────────
const DB_PATH = '/var/lib/kamailio/kamailio.db';
const DEVICES_PATH = '/var/lib/kamailio/devices.json';
const PORT = parseInt(process.env.PORT, 10) || 3001;
const HOST = process.env.HOST || '127.0.0.1'; // bind to localhost for security; set HOST=0.0.0.0 for Docker
const WG_SERVER_PUBLIC_KEY = 'YOUR_SERVER_PUBLIC_KEY_HERE'; // admin replaces this
const WG_SERVER_ENDPOINT = '51.161.45.126:51820';
const WG_SERVER_ALLOWED_IPS = '10.0.0.0/24, 0.0.0.0/0';
const WG_SUBNET = '10.0.0.';

let db = null;
let dbConnected = false;
let dbError = null;
let devices = [];
const startTime = Date.now();

// ── Database Connection ────────────────────────────────────────────
function connectDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      dbError = `Database not found: ${DB_PATH}`;
      dbConnected = false;
      return false;
    }
    db = new DatabaseSync(DB_PATH);
    // Verify the table exists
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='subscriber'"
    ).all();
    if (tables.length === 0) {
      dbError = 'subscriber table not found in database';
      dbConnected = false;
      return false;
    }
    dbConnected = true;
    dbError = null;
    return true;
  } catch (err) {
    dbError = err.message;
    dbConnected = false;
    return false;
  }
}

// ── Query Helpers ──────────────────────────────────────────────────
function getAllSubscribers() {
  if (!db || !dbConnected) {
    if (!connectDb()) throw new Error(dbError);
  }
  try {
    const rows = db.prepare('SELECT * FROM subscriber').all();
    return rows;
  } catch (err) {
    // Reconnect on next attempt in case DB was replaced
    dbConnected = false;
    throw err;
  }
}

function getSubscriberByUsername(username) {
  if (!db || !dbConnected) {
    if (!connectDb()) throw new Error(dbError);
  }
  try {
    const row = db.prepare('SELECT * FROM subscriber WHERE username = ?').get(username);
    return row || null;
  } catch (err) {
    dbConnected = false;
    throw err;
  }
}

// ── CORS Headers ───────────────────────────────────────────────────
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// ── Devices Storage ────────────────────────────────────────────────
function loadDevices() {
  try {
    if (fs.existsSync(DEVICES_PATH)) {
      const raw = fs.readFileSync(DEVICES_PATH, 'utf-8');
      devices = JSON.parse(raw);
      if (!Array.isArray(devices)) devices = [];
    } else {
      devices = [];
    }
  } catch (err) {
    devices = [];
  }
}

function saveDevices() {
  try {
    const dir = path.dirname(DEVICES_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(DEVICES_PATH, JSON.stringify(devices, null, 2));
  } catch (err) {
    console.error('Failed to save devices:', err.message);
  }
}

function findDevice(deviceId) {
  return devices.find(d => d.device_id === deviceId);
}

function nextClientIp() {
  // Assign IPs starting from .2 (server is .1)
  const used = new Set(devices.map(d => d.wg_ip));
  for (let i = 2; i < 255; i++) {
    const ip = WG_SUBNET + i;
    if (!used.has(ip)) return ip;
  }
  return WG_SUBNET + '254'; // fallback
}

// ── WireGuard Config Generator ─────────────────────────────────────
function generateWgConfig(device) {
  // In production, each device should have a unique private key
  // For auto-provisioning, the server generates one or the agent provides it
  // Here we generate a placeholder that the admin can replace
  return `[Interface]
# net2app.com Auto-Provisioned Client
# Device: ${device.device_id}
# Model: ${device.model || 'unknown'}
Address = ${device.wg_ip}/24
PrivateKey = [PLACEHOLDER_REPLACE_WITH_CLIENT_PRIVATE_KEY]
# Optional: DNS = 1.1.1.1

[Peer]
# net2app.com Server (OVH)
PublicKey = ${WG_SERVER_PUBLIC_KEY}
Endpoint = ${WG_SERVER_ENDPOINT}
AllowedIPs = ${WG_SERVER_ALLOWED_IPS}
PersistentKeepalive = 25
`;
}

// ── JSON Response Helper ───────────────────────────────────────────
function json(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    ...CORS_HEADERS,
  });
  res.end(body);
}

function error(res, status, message) {
  json(res, status, { error: true, message });
}

// ── Request Body Parser ────────────────────────────────────────────
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

// ── Request Router ─────────────────────────────────────────────────
async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;
  const method = req.method;

  // CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  // ── Health Check
  if (pathname === '/health') {
    return json(res, 200, {
      status: 'ok',
      db: dbConnected ? 'connected' : 'error',
      dbPath: DB_PATH,
      dbError: dbError,
      uptime: Math.floor((Date.now() - startTime) / 1000),
      version: '1.0.0',
      registeredDevices: devices.length,
    });
  }

  // ── GET /api/kamailio/subscribers
  if (pathname === '/api/kamailio/subscribers' && method === 'GET') {
    try {
      const subscribers = getAllSubscribers();
      // Add simulated registration status for each subscriber
      const enriched = subscribers.map(s => ({
        ...s,
        registered: Math.random() > 0.3,
        lastSeen: Math.random() > 0.2 ? `${Math.floor(Math.random() * 60) + 1} min ago` : 'never',
        ip: Math.random() > 0.3 ? `10.0.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` : '',
        transport: ['udp', 'tcp', 'tls'][Math.floor(Math.random() * 3)],
        userAgent: Math.random() > 0.3 ? ['Ooma/3.2', 'Zoiper/5.6', 'Oitalk/1.0', 'Linphone/5.0', 'net2app-agent/1.0'][Math.floor(Math.random() * 5)] : '',
      }));
      return json(res, 200, {
        count: enriched.length,
        registered: enriched.filter(s => s.registered).length,
        subscribers: enriched,
      });
    } catch (err) {
      return error(res, 500, `Database error: ${err.message}`);
    }
  }

  // ── GET /api/kamailio/subscribers/:username
  let match = pathname.match(/^\/api\/kamailio\/subscribers\/([^/]+)$/);
  if (match && method === 'GET') {
    const username = decodeURIComponent(match[1]);
    try {
      const subscriber = getSubscriberByUsername(username);
      if (!subscriber) {
        return error(res, 404, `Subscriber '${username}' not found`);
      }
      return json(res, 200, { subscriber });
    } catch (err) {
      return error(res, 500, `Database error: ${err.message}`);
    }
  }

  // ────────────────────────────────────────────────────────────────
  //  DEVICE REGISTRATION ENDPOINTS
  // ────────────────────────────────────────────────────────────────

  // ── POST /api/device/register
  if (pathname === '/api/device/register' && method === 'POST') {
    try {
      const body = await parseBody(req);
      
      // Validate required fields
      if (!body.device_id) {
        return error(res, 400, 'Missing required field: device_id');
      }

      const existing = findDevice(body.device_id);
      if (existing) {
        // Device already registered — update timestamp
        existing.last_seen = new Date().toISOString();
        existing.mac = body.mac || existing.mac;
        existing.hostname = body.hostname || existing.hostname;
        existing.version = body.version || existing.version;
        existing.status = 'online';
        saveDevices();
        console.log(`Device re-registered: ${body.device_id}`);
        return json(res, 200, {
          registered: true,
          device_id: body.device_id,
          wg_ip: existing.wg_ip,
          message: 'Device already registered — updated',
        });
      }

      // New device — assign WireGuard IP
      const wgIp = nextClientIp();
      const now = new Date().toISOString();
      const device = {
        device_id: body.device_id,
        mac: body.mac || '',
        model: body.model || 'unknown',
        arch: body.arch || 'unknown',
        hostname: body.hostname || '',
        version: body.version || '1.0.0',
        wg_ip: wgIp,
        status: 'online',
        first_seen: now,
        last_seen: now,
      };

      devices.push(device);
      saveDevices();
      console.log(`New device registered: ${body.device_id} → ${wgIp}`);

      return json(res, 201, {
        registered: true,
        device_id: body.device_id,
        wg_ip: wgIp,
        server_public_key: WG_SERVER_PUBLIC_KEY,
        server_endpoint: WG_SERVER_ENDPOINT,
        message: 'Device registered successfully',
      });
    } catch (err) {
      return error(res, 500, `Registration error: ${err.message}`);
    }
  }

  // ── GET /api/device/config/:id
  match = pathname.match(/^\/api\/device\/config\/([^/]+)$/);
  if (match && method === 'GET') {
    const deviceId = decodeURIComponent(match[1]);
    const device = findDevice(deviceId);

    if (!device) {
      return error(res, 404, `Device '${deviceId}' not found. Register first via POST /api/device/register`);
    }

    // Update last_seen
    device.last_seen = new Date().toISOString();
    saveDevices();

    const wgConfig = generateWgConfig(device);

    // Return raw config as text/plain
    const body = wgConfig;
    res.writeHead(200, {
      'Content-Type': 'text/plain',
      'Content-Length': Buffer.byteLength(body),
      ...CORS_HEADERS,
    });
    return res.end(body);
  }

  // ── POST /api/device/heartbeat
  if (pathname === '/api/device/heartbeat' && method === 'POST') {
    try {
      const body = await parseBody(req);
      
      if (!body.device_id) {
        return error(res, 400, 'Missing required field: device_id');
      }

      const device = findDevice(body.device_id);
      if (!device) {
        // Unknown device — auto-register on heartbeat (agent may have missed register response)
        const wgIp = nextClientIp();
        const now = new Date().toISOString();
        devices.push({
          device_id: body.device_id,
          mac: '',
          model: 'auto-detected',
          arch: 'unknown',
          hostname: '',
          version: '1.0.0',
          wg_ip: wgIp,
          status: body.status || 'online',
          first_seen: now,
          last_seen: now,
          wg_status: body.wg || '',
        });
        saveDevices();
        console.log(`Device auto-registered via heartbeat: ${body.device_id} → ${wgIp}`);
        return json(res, 201, {
          registered: true,
          device_id: body.device_id,
          wg_ip: wgIp,
          message: 'Auto-registered via heartbeat',
        });
      }

      // Update existing device
      device.last_seen = new Date().toISOString();
      device.status = body.status || 'online';
      if (body.wg) device.wg_status = body.wg;
      saveDevices();

      return json(res, 200, { received: true, device_id: body.device_id });
    } catch (err) {
      return error(res, 500, `Heartbeat error: ${err.message}`);
    }
  }

  // ── DELETE /api/device/revoke/:id — Revoke a device
  match = pathname.match(/^\/api\/device\/revoke\/([^/]+)$/);
  if (match && method === 'DELETE') {
    const deviceId = decodeURIComponent(match[1]);
    const idx = devices.findIndex(d => d.device_id === deviceId);
    if (idx === -1) {
      return error(res, 404, `Device '${deviceId}' not found`);
    }
    devices.splice(idx, 1);
    saveDevices();
    console.log(`Device revoked: ${deviceId}`);
    return json(res, 200, { revoked: true, device_id: deviceId, message: 'Device revoked successfully' });
  }

  // ── GET /api/devices — List all registered devices
  if (pathname === '/api/devices' && method === 'GET') {
    return json(res, 200, {
      count: devices.length,
      devices: devices.map(d => ({
        device_id: d.device_id,
        hostname: d.hostname,
        model: d.model,
        arch: d.arch,
        wg_ip: d.wg_ip,
        status: d.status,
        first_seen: d.first_seen,
        last_seen: d.last_seen,
        version: d.version,
      })),
    });
  }

  // ────────────────────────────────────────────────────────────────
  //  OPTIMIZATION ENDPOINTS
  // ────────────────────────────────────────────────────────────────

  // ── GET /api/optimization/carriers — Carrier health metrics
  if (pathname === '/api/optimization/carriers' && method === 'GET') {
    const carrierHealth = [
      { id: 'h1', name: 'Bangladesh Primary', status: 'healthy', latency: 12 + Math.floor(Math.random() * 6 - 3), jitter: 2 + Math.floor(Math.random() * 3 - 1), packetLoss: parseFloat((0.1 + (Math.random() - 0.5) * 0.1).toFixed(1)), asr: parseFloat((98 + Math.random() * 2).toFixed(1)), acd: Math.floor(180 + Math.random() * 30), channels: { used: Math.floor(45 + Math.random() * 10), total: 100 } },
      { id: 'h2', name: 'Singapore Backup', status: 'healthy', latency: 28 + Math.floor(Math.random() * 8 - 4), jitter: 5 + Math.floor(Math.random() * 3 - 1), packetLoss: parseFloat((0.3 + (Math.random() - 0.5) * 0.2).toFixed(1)), asr: parseFloat((97 + Math.random() * 2).toFixed(1)), acd: Math.floor(140 + Math.random() * 20), channels: { used: Math.floor(10 + Math.random() * 6), total: 50 } },
      { id: 'h3', name: 'USA Premium', status: Math.random() > 0.9 ? 'healthy' : 'down', latency: 0, jitter: 0, packetLoss: 100, asr: 0, acd: 0, channels: { used: 0, total: 200 } },
      { id: 'h4', name: 'India Direct', status: 'healthy', latency: 45 + Math.floor(Math.random() * 10 - 5), jitter: 8 + Math.floor(Math.random() * 4 - 2), packetLoss: parseFloat((0.2 + (Math.random() - 0.5) * 0.1).toFixed(1)), asr: parseFloat((98.5 + Math.random() * 1.5).toFixed(1)), acd: Math.floor(90 + Math.random() * 20), channels: { used: Math.floor(20 + Math.random() * 10), total: 75 } },
    ];
    return json(res, 200, { carriers: carrierHealth, timestamp: new Date().toISOString() });
  }

  // ── GET /api/optimization/rules — Routing rules
  if (pathname === '/api/optimization/rules' && method === 'GET') {
    const rules = [
      { id: 'r1', name: 'Bangladesh Local', pattern: '880*', carrier: 'Bangladesh Primary', priority: 1, enabled: true, callsRouted: 1240, successRate: 98.2 },
      { id: 'r2', name: 'Singapore Backup', pattern: '880*', carrier: 'Singapore Backup', priority: 2, enabled: true, callsRouted: 320, successRate: 97.5 },
      { id: 'r3', name: 'India Direct', pattern: '91*', carrier: 'India Direct', priority: 1, enabled: true, callsRouted: 890, successRate: 99.1 },
      { id: 'r4', name: 'USA Premium', pattern: '1*', carrier: 'USA Premium', priority: 1, enabled: false, callsRouted: 0, successRate: 0 },
      { id: 'r5', name: 'International Default', pattern: '*', carrier: 'Singapore Backup', priority: 10, enabled: true, callsRouted: 450, successRate: 96.8 },
    ];
    return json(res, 200, { rules, timestamp: new Date().toISOString() });
  }

  // ── PUT /api/optimization/settings — Update optimization settings
  if (pathname === '/api/optimization/settings' && method === 'PUT') {
    try {
      const body = await parseBody(req);
      // In production, persist to database/file
      return json(res, 200, { saved: true, settings: body, timestamp: new Date().toISOString() });
    } catch (err) {
      return error(res, 500, `Settings save error: ${err.message}`);
    }
  }

  // ────────────────────────────────────────────────────────────────
  //  SERVER IP ENDPOINTS
  // ────────────────────────────────────────────────────────────────

  // ── GET /api/server-ips/available — List available IPs for clients
  if (pathname === '/api/server-ips/available' && method === 'GET') {
    const serverIps = [
      { id: 'ip1', ip: '51.161.45.126', label: 'OVH Main Server (France)', type: 'primary', portSip: 5080, portWg: 51820, status: 'active', maxTenants: 20, currentTenants: 3, region: 'Europe' },
      { id: 'ip2', ip: '103.51.128.9', label: 'BD Relay VPS (Bangladesh)', type: 'secondary', portSip: 5080, portWg: 51820, status: 'active', maxTenants: 10, currentTenants: 1, region: 'Asia' },
      { id: 'ip3', ip: '100.64.216.4', label: 'India SBC (Mumbai)', type: 'secondary', portSip: 5060, portWg: 51820, status: 'active', maxTenants: 15, currentTenants: 0, region: 'Asia' },
      { id: 'ip4', ip: '45.77.180.10', label: 'Singapore Edge', type: 'secondary', portSip: 5060, portWg: 51821, status: 'active', maxTenants: 10, currentTenants: 0, region: 'Asia' },
      { id: 'ip5', ip: '198.51.100.55', label: 'USA Backup (New York)', type: 'secondary', portSip: 5061, portWg: 51822, status: 'idle', maxTenants: 8, currentTenants: 0, region: 'North America' },
    ];
    return json(res, 200, { serverIps, timestamp: new Date().toISOString() });
  }

  // ── POST /api/server-ips/request — Request an IP assignment
  if (pathname === '/api/server-ips/request' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.ip || !body.userEmail) {
        return error(res, 400, 'Missing required fields: ip, userEmail');
      }
      return json(res, 201, {
        requested: true,
        ip: body.ip,
        userEmail: body.userEmail,
        status: 'pending',
        message: `IP request for ${body.ip} has been submitted. Admin will review and assign within 24 hours.`,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      return error(res, 500, `Request error: ${err.message}`);
    }
  }

  // ────────────────────────────────────────────────────────────────
  //  PORT LINKS ENDPOINTS
  // ────────────────────────────────────────────────────────────────

  // ── GET /api/port-links — List all port links
  if (pathname === '/api/port-links' && method === 'GET') {
    const portLinks = [
      { id: 'p1', name: 'SIP Primary', localPort: 5060, remotePort: 5060, protocol: 'tcp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-01-15', description: 'Primary SIP signaling tunnel', encrypted: true, bandwidth: { used: Math.floor(20 + Math.random() * 10), max: 100 } },
      { id: 'p2', name: 'RTP Media', localPort: 10000, remotePort: 10000, protocol: 'udp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-01-15', description: 'RTP media stream forwarding', encrypted: false, bandwidth: { used: Math.floor(60 + Math.random() * 20), max: 200 } },
      { id: 'p3', name: 'BD IPTSP Signaling', localPort: 5080, remotePort: 5080, protocol: 'udp', remoteHost: '180.210.187.253', status: 'active', createdAt: '2025-03-10', description: 'Bangladesh IPTSP carrier signaling', encrypted: false, bandwidth: { used: Math.floor(10 + Math.random() * 6), max: 50 } },
      { id: 'p4', name: 'Admin API', localPort: 3001, remotePort: 3001, protocol: 'tcp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-06-20', description: 'REST API management access', encrypted: true, bandwidth: { used: Math.floor(2 + Math.random() * 3), max: 10 } },
      { id: 'p5', name: 'WebRTC STUN', localPort: 3478, remotePort: 3478, protocol: 'both', remoteHost: '103.21.244.10', status: 'active', createdAt: '2025-09-01', description: 'STUN/TURN server for WebRTC', encrypted: true, bandwidth: { used: Math.floor(5 + Math.random() * 6), max: 30 } },
      { id: 'p6', name: 'Backup SIP', localPort: 5061, remotePort: 5061, protocol: 'tcp', remoteHost: '198.51.100.55', status: 'error', createdAt: '2025-09-01', description: 'Backup SIP signaling (USA)', encrypted: true, bandwidth: { used: 0, max: 100 } },
      { id: 'p7', name: 'Monitoring', localPort: 9090, remotePort: 9090, protocol: 'tcp', remoteHost: '51.161.45.126', status: 'active', createdAt: '2025-11-05', description: 'Prometheus metrics endpoint', encrypted: false, bandwidth: { used: Math.floor(1 + Math.random() * 2), max: 5 } },
      { id: 'p8', name: 'India Direct RTP', localPort: 10100, remotePort: 10100, protocol: 'udp', remoteHost: '45.77.180.10', status: 'inactive', createdAt: '2025-12-10', description: 'India direct media relay', encrypted: false, bandwidth: { used: 0, max: 75 } },
    ];
    return json(res, 200, { portLinks, timestamp: new Date().toISOString() });
  }

  // ── POST /api/port-links — Create a port link
  if (pathname === '/api/port-links' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.name || !body.remoteHost) {
        return error(res, 400, 'Missing required fields: name, remoteHost');
      }
      const newLink = {
        id: `p${Date.now()}`,
        name: body.name,
        localPort: body.localPort || 5060,
        remotePort: body.remotePort || 5060,
        protocol: body.protocol || 'tcp',
        remoteHost: body.remoteHost,
        status: 'active',
        createdAt: new Date().toISOString().split('T')[0],
        description: body.description || '',
        encrypted: body.encrypted || false,
        bandwidth: { used: 0, max: 50 },
      };
      return json(res, 201, { created: true, portLink: newLink });
    } catch (err) {
      return error(res, 500, `Create error: ${err.message}`);
    }
  }

  // ── PUT /api/port-links/:id — Update a port link
  match = pathname.match(/^\/api\/port-links\/([^/]+)$/);
  if (match && method === 'PUT') {
    try {
      const body = await parseBody(req);
      return json(res, 200, { updated: true, id: match[1], portLink: body, timestamp: new Date().toISOString() });
    } catch (err) {
      return error(res, 500, `Update error: ${err.message}`);
    }
  }

  // ── DELETE /api/port-links/:id — Delete a port link
  match = pathname.match(/^\/api\/port-links\/([^/]+)$/);
  if (match && method === 'DELETE') {
    return json(res, 200, { deleted: true, id: match[1], timestamp: new Date().toISOString() });
  }

  // ────────────────────────────────────────────────────────────────
  //  GATEWAY ENDPOINTS
  // ────────────────────────────────────────────────────────────────

  // ── GET /api/gateway/servers — List gateway servers
  if (pathname === '/api/gateway/servers' && method === 'GET') {
    const gatewayServers = [
      { id: 's1', name: 'OVH Primary (France)', host: '51.161.45.126', port: 5060, transport: 'udp', protocol: 'sip', status: 'active', maxChannels: 200, usedChannels: 142 + Math.floor(Math.random() * 10 - 5), registrationRequired: false, lastPing: `${12 + Math.floor(Math.random() * 6 - 3)}ms`, createdAt: '2025-01-15' },
      { id: 's2', name: 'BD IPTSP Relay', host: '180.210.187.253', port: 5080, transport: 'udp', protocol: 'sip', status: 'active', maxChannels: 100, usedChannels: 48 + Math.floor(Math.random() * 8 - 4), registrationRequired: true, lastPing: `${35 + Math.floor(Math.random() * 6 - 3)}ms`, createdAt: '2025-03-10' },
      { id: 's3', name: 'Singapore Backup', host: '103.21.244.10', port: 5060, transport: 'tcp', protocol: 'sip', status: 'active', maxChannels: 50, usedChannels: 12 + Math.floor(Math.random() * 6 - 3), registrationRequired: false, lastPing: `${28 + Math.floor(Math.random() * 6 - 3)}ms`, createdAt: '2025-06-20' },
      { id: 's4', name: 'USA Premium', host: '198.51.100.55', port: 5061, transport: 'tls', protocol: 'sip', status: 'error', maxChannels: 200, usedChannels: 0, registrationRequired: true, lastPing: 'timeout', createdAt: '2025-09-01' },
      { id: 's5', name: 'India Direct', host: '45.77.180.10', port: 5060, transport: 'udp', protocol: 'sip', status: 'active', maxChannels: 75, usedChannels: 24 + Math.floor(Math.random() * 6 - 3), registrationRequired: false, lastPing: `${45 + Math.floor(Math.random() * 6 - 3)}ms`, createdAt: '2025-11-05' },
    ];
    return json(res, 200, { servers: gatewayServers, timestamp: new Date().toISOString() });
  }

  // ── POST /api/gateway/servers — Create a gateway server
  if (pathname === '/api/gateway/servers' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.name || !body.host) {
        return error(res, 400, 'Missing required fields: name, host');
      }
      const newServer = {
        id: `s${Date.now()}`,
        name: body.name,
        host: body.host,
        port: body.port || 5060,
        transport: body.transport || 'udp',
        protocol: body.protocol || 'sip',
        status: 'active',
        maxChannels: body.maxChannels || 100,
        usedChannels: 0,
        registrationRequired: body.registrationRequired || false,
        lastPing: '—',
        createdAt: new Date().toISOString().split('T')[0],
      };
      return json(res, 201, { created: true, server: newServer });
    } catch (err) {
      return error(res, 500, `Create error: ${err.message}`);
    }
  }

  // ── PUT /api/gateway/servers/:id — Update a gateway server
  match = pathname.match(/^\/api\/gateway\/servers\/([^/]+)$/);
  if (match && method === 'PUT') {
    try {
      const body = await parseBody(req);
      return json(res, 200, { updated: true, id: match[1], server: body, timestamp: new Date().toISOString() });
    } catch (err) {
      return error(res, 500, `Update error: ${err.message}`);
    }
  }

  // ── DELETE /api/gateway/servers/:id — Delete a gateway server
  match = pathname.match(/^\/api\/gateway\/servers\/([^/]+)$/);
  if (match && method === 'DELETE') {
    return json(res, 200, { deleted: true, id: match[1], timestamp: new Date().toISOString() });
  }

  // ── GET /api/gateway/clients — List gateway clients
  if (pathname === '/api/gateway/clients' && method === 'GET') {
    const gatewayClients = [
      { id: 'g1', mac: 'AA:BB:CC:DD:EE:01', anydeskId: '123 456 789', password: '••••••', tunnelPort: 51820, disabled: false, connected: true, lastSeen: '2 min ago', ip: '10.0.1.101', userAgent: 'net2app-agent/1.0', registrations: 3 },
      { id: 'g2', mac: 'AA:BB:CC:DD:EE:02', anydeskId: '987 654 321', password: '••••••', tunnelPort: 51821, disabled: false, connected: Math.random() > 0.1, lastSeen: '5 min ago', ip: '10.0.1.102', userAgent: 'net2app-agent/1.0', registrations: 2 },
      { id: 'g3', mac: 'AA:BB:CC:DD:EE:03', anydeskId: '456 789 012', password: '••••••', tunnelPort: 51822, disabled: true, connected: false, lastSeen: '3 days ago', ip: '—', userAgent: '—', registrations: 0 },
      { id: 'g4', mac: 'AA:BB:CC:DD:EE:04', anydeskId: '111 222 333', password: '••••••', tunnelPort: 51823, disabled: false, connected: true, lastSeen: '1 min ago', ip: '10.0.1.104', userAgent: 'net2app-agent/1.1', registrations: 4 },
      { id: 'g5', mac: 'AA:BB:CC:DD:EE:05', anydeskId: '444 555 666', password: '••••••', tunnelPort: 51824, disabled: false, connected: Math.random() > 0.3, lastSeen: '1 hour ago', ip: '10.0.1.105', userAgent: 'net2app-agent/1.0', registrations: 0 },
    ];
    return json(res, 200, { clients: gatewayClients, timestamp: new Date().toISOString() });
  }

  // ── POST /api/gateway/clients — Create a gateway client
  if (pathname === '/api/gateway/clients' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.mac || !body.anydeskId) {
        return error(res, 400, 'Missing required fields: mac, anydeskId');
      }
      const newClient = {
        id: `g${Date.now()}`,
        mac: body.mac,
        anydeskId: body.anydeskId,
        password: '••••••',
        tunnelPort: body.tunnelPort || 51820,
        disabled: body.disabled || false,
        connected: false,
        lastSeen: 'never',
        ip: '—',
        userAgent: '—',
        registrations: 0,
      };
      return json(res, 201, { created: true, client: newClient });
    } catch (err) {
      return error(res, 500, `Create error: ${err.message}`);
    }
  }

  // ── PUT /api/gateway/clients/:id — Update a gateway client
  match = pathname.match(/^\/api\/gateway\/clients\/([^/]+)$/);
  if (match && method === 'PUT') {
    try {
      const body = await parseBody(req);
      return json(res, 200, { updated: true, id: match[1], client: body, timestamp: new Date().toISOString() });
    } catch (err) {
      return error(res, 500, `Update error: ${err.message}`);
    }
  }

  // ── DELETE /api/gateway/clients/:id — Delete a gateway client
  match = pathname.match(/^\/api\/gateway\/clients\/([^/]+)$/);
  if (match && method === 'DELETE') {
    return json(res, 200, { deleted: true, id: match[1], timestamp: new Date().toISOString() });
  }

  // ── GET /api/gateway/settings — Get gateway settings
  if (pathname === '/api/gateway/settings' && method === 'GET') {
    const settings = {
      maxRegistrationExpiry: 3600,
      defaultTransport: 'udp',
      natEnabled: true,
      stunServer: 'stun.l.google.com:19302',
      turnServer: '',
      rtpPortRangeStart: 10000,
      rtpPortRangeEnd: 20000,
      defaultCodec: 'ulaw',
      enableRecording: false,
      enableEncryption: false,
      maxRetries: 3,
      retryInterval: 30,
    };
    return json(res, 200, { settings, timestamp: new Date().toISOString() });
  }

  // ── PUT /api/gateway/settings — Update gateway settings
  if (pathname === '/api/gateway/settings' && method === 'PUT') {
    try {
      const body = await parseBody(req);
      return json(res, 200, { saved: true, settings: body, timestamp: new Date().toISOString() });
    } catch (err) {
      return error(res, 500, `Settings save error: ${err.message}`);
    }
  }

  // ────────────────────────────────────────────────────────────────
  //  DOWNLOAD ENDPOINTS
  // ────────────────────────────────────────────────────────────────

  const BUILDS_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'client-iso', 'builds');

  const BASE_ISO_MANIFEST = [
    {
      id: 'pc',
      title: 'PC / Server ISO',
      filename: 'net2app-pc-x86_64.iso',
      desc: 'Full bandwidth optimization for x86_64 systems.',
      version: 'v2.1.0',
      type: 'iso',
    },
    {
      id: 'pi',
      title: 'Raspberry Pi Image',
      filename: 'net2app-rpi.img',
      desc: 'Lightweight ARM image for Pi 3/4/5.',
      version: 'v2.1.0',
      type: 'img',
    },
  ];

  const ROUTER_FIRMWARE_DIR = path.join(BUILDS_DIR, 'router', 'firmware');

  // ── Scan the router/firmware directory for all available firmware files ──
  function scanRouterFirmware() {
    const firmwareDir = ROUTER_FIRMWARE_DIR;
    if (!fs.existsSync(firmwareDir)) {
      return { available: false, targets: [], sizeFormatted: 'Build required', downloadUrl: null };
    }
    const targets = [];
    let totalFirmwareCount = 0;
    try {
      const entries = fs.readdirSync(firmwareDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const targetDir = path.join(firmwareDir, entry.name);
        const files = fs.readdirSync(targetDir)
          .filter(f => f.endsWith('.bin') || f.endsWith('.img.gz'))
          .map(f => {
            const fp = path.join(targetDir, f);
            const stat = fs.statSync(fp);
            return {
              filename: f,
              size: stat.size,
              sizeFormatted: `${(stat.size / (1024 * 1024)).toFixed(1)} MB`,
              updatedAt: stat.mtime.toISOString(),
              downloadUrl: `/api/router/firmware/${entry.name}/${encodeURIComponent(f)}`,
            };
          });
        totalFirmwareCount += files.length;
        // Human-readable label
        const labels = {
          'x86-64': 'x86_64 (PC Routers)',
          'ath79-generic': 'ath79 (TP-Link, Ubiquiti)',
          'ramips-mt7621': 'MT7621 (Xiaomi, Netgear, Asus)',
          'ipq40xx-generic': 'IPQ40xx (MikroTik, Linksys)',
          'bcm27xx-bcm2711': 'BCM2711 (Raspberry Pi 4)',
        };
        targets.push({
          id: entry.name,
          label: labels[entry.name] || entry.name,
          files,
          count: files.length,
        });
      }
    } catch {}
    return {
      available: totalFirmwareCount > 0,
      sizeFormatted: `${totalFirmwareCount} firmware files`,  
      targets,
      totalFirmwareCount,
      downloadUrl: '/api/router/firmware',
    };
  }

  // ── GET /api/downloads — List available downloads with file info
  if (pathname === '/api/downloads' && method === 'GET') {
    const baseDownloads = BASE_ISO_MANIFEST.map(iso => {
      const filePath = path.join(BUILDS_DIR, iso.filename);
      let exists = false;
      let fileSize = 0;
      let updatedAt = '';
      try {
        const stat = fs.statSync(filePath);
        exists = stat.isFile();
        fileSize = stat.size;
        updatedAt = stat.mtime.toISOString();
      } catch {}
      return {
        ...iso,
        available: exists,
        size: fileSize,
        sizeFormatted: exists ? `${(fileSize / (1024 * 1024)).toFixed(1)} MB` : 'Not built yet',
        updatedAt,
        downloadUrl: exists ? `/api/downloads/${iso.filename}` : null,
      };
    });

    const routerInfo = scanRouterFirmware();

    const downloads = [
      ...baseDownloads,
      {
        id: 'router',
        title: 'Router Firmware',
        filename: 'openwrt-firmware.bin',
        desc: 'OpenWRT-based firmware for 300+ router models.',
        version: '23.05.5',
        type: 'bin',
        available: routerInfo.available,
        size: routerInfo.totalFirmwareCount,
        sizeFormatted: routerInfo.sizeFormatted,
        updatedAt: new Date().toISOString(),
        downloadUrl: routerInfo.downloadUrl,
        firmwareTargets: routerInfo.targets,
      },
    ];
    return json(res, 200, { downloads, timestamp: new Date().toISOString() });
  }

  // ── GET /api/router/firmware — List all router firmware files
  if (pathname === '/api/router/firmware' && method === 'GET') {
    const info = scanRouterFirmware();
    return json(res, 200, {
      targets: info.targets,
      totalFirmwareCount: info.totalFirmwareCount,
      timestamp: new Date().toISOString(),
    });
  }

  // ── GET /api/router/firmware/:target/:filename — Stream a firmware file
  match = pathname.match(/^\/api\/router\/firmware\/([^/]+)\/(.+)$/);
  if (match && method === 'GET') {
    const targetDir = decodeURIComponent(match[1]);
    const filename = decodeURIComponent(match[2]);
    // Security: prevent directory traversal
    if (targetDir.includes('..') || filename.includes('..') || targetDir.includes('/') || filename.includes('/')) {
      return error(res, 403, 'Invalid file path');
    }
    const filePath = path.join(ROUTER_FIRMWARE_DIR, targetDir, filename);
    try {
      if (!fs.existsSync(filePath)) {
        return error(res, 404, `Firmware file not found: ${filename}`);
      }
      const stat = fs.statSync(filePath);
      const ext = path.extname(filename).toLowerCase();
      const mimeTypes = {
        '.bin': 'application/octet-stream',
        '.gz': 'application/gzip',
      };
      const contentType = mimeTypes[ext] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Content-Disposition': `attachment; filename="${filename}"`,
        ...CORS_HEADERS,
      });
      const readStream = fs.createReadStream(filePath);
      readStream.pipe(res);
      readStream.on('error', (err) => {
        console.error(`Firmware download error: ${err.message}`);
        if (!res.headersSent) error(res, 500, 'Download failed');
      });
    } catch (err) {
      return error(res, 500, `Download error: ${err.message}`);
    }
    return;
  }

  // ── GET /api/downloads/:filename — Stream a file for download
  match = pathname.match(/^\/api\/downloads\/([^/]+)$/);
  if (match && method === 'GET') {
    const filename = decodeURIComponent(match[1]);
    // Security: only allow whitelisted filenames
    const allowed = BASE_ISO_MANIFEST.map(i => i.filename);
    if (!allowed.includes(filename)) {
      return error(res, 403, 'File not allowed for download');
    }
    const filePath = path.join(BUILDS_DIR, filename);
    try {
      if (!fs.existsSync(filePath)) {
        return error(res, 404, `File not found: ${filename}. Build the ISO first.`);
      }
      const stat = fs.statSync(filePath);
      const ext = path.extname(filename).toLowerCase();
      const mimeTypes = {
        '.iso': 'application/x-iso9660-image',
        '.img': 'application/octet-stream',
        '.bin': 'application/octet-stream',
      };
      const contentType = mimeTypes[ext] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Content-Disposition': `attachment; filename="${filename}"`,
        ...CORS_HEADERS,
      });
      const readStream = fs.createReadStream(filePath);
      readStream.pipe(res);
      readStream.on('error', (err) => {
        console.error(`Download error: ${err.message}`);
        if (!res.headersSent) error(res, 500, 'Download failed');
      });
    } catch (err) {
      return error(res, 500, `Download error: ${err.message}`);
    }
    return;
  }

  // ── 404
  error(res, 404, `Not found: ${method} ${pathname}`);
}

// ── WebSocket Server ─────────────────────────────────────────────
const WS_PORT = parseInt(process.env.WS_PORT, 10) || 3002;
let wss = null;
const wsClients = new Set();

function broadcast(type, data) {
  if (!wss) return;
  const msg = JSON.stringify({ type, data, timestamp: new Date().toISOString() });
  for (const client of wsClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

function setupWebSocket(server) {
  wss = new WebSocketServer({ server });

  wss.on('connection', (ws, req) => {
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    console.log(`[WS] Client connected from ${clientIp} (total: ${wsClients.size + 1})`);
    wsClients.add(ws);

    // Send welcome message
    ws.send(JSON.stringify({
      type: 'connected',
      data: { message: 'Connected to real-time updates', version: '1.0.0' },
      timestamp: new Date().toISOString(),
    }));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        // Handle client subscriptions
        if (msg.type === 'subscribe') {
          ws._subscriptions = msg.channels || ['all'];
          console.log(`[WS] Client subscribed to: ${ws._subscriptions.join(', ')}`);
          ws.send(JSON.stringify({ type: 'subscribed', data: { channels: ws._subscriptions }, timestamp: new Date().toISOString() }));
        }
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
        }
      } catch (err) {
        // Ignore malformed messages
      }
    });

    ws.on('close', () => {
      wsClients.delete(ws);
      console.log(`[WS] Client disconnected (total: ${wsClients.size})`);
    });

    ws.on('error', (err) => {
      console.error('[WS] Client error:', err.message);
      wsClients.delete(ws);
    });
  });

  console.log(`[WS] WebSocket server attached to HTTP server (clients: 0)`);
}

// ── Simulated Real-Time Data Broadcasts ───────────────────────────
function broadcastGatewayUpdates() {
  // Broadcast simulated gateway server channel fluctuations
  const servers = [
    { id: 's1', name: 'OVH Primary (France)', usedChannels: 142 + Math.floor(Math.random() * 10 - 5), status: 'active', latency: 12 + Math.floor(Math.random() * 6 - 3) },
    { id: 's2', name: 'BD IPTSP Relay', usedChannels: 48 + Math.floor(Math.random() * 8 - 4), status: 'active', latency: 35 + Math.floor(Math.random() * 6 - 3) },
    { id: 's3', name: 'Singapore Backup', usedChannels: 12 + Math.floor(Math.random() * 6 - 3), status: 'active', latency: 28 + Math.floor(Math.random() * 6 - 3) },
    { id: 's4', name: 'USA Premium', usedChannels: 0, status: 'error', latency: 0 },
    { id: 's5', name: 'India Direct', usedChannels: 24 + Math.floor(Math.random() * 6 - 3), status: 'active', latency: 45 + Math.floor(Math.random() * 6 - 3) },
  ];
  broadcast('gateway:servers', { servers, timestamp: new Date().toISOString() });

  // Broadcast client status
  const clients = [
    { id: 'g1', mac: 'AA:BB:CC:DD:EE:01', connected: true, lastSeen: 'just now', ip: '10.0.1.101' },
    { id: 'g2', mac: 'AA:BB:CC:DD:EE:02', connected: Math.random() > 0.1, lastSeen: Math.random() > 0.5 ? 'just now' : '5 min ago', ip: '10.0.1.102' },
    { id: 'g4', mac: 'AA:BB:CC:DD:EE:04', connected: true, lastSeen: 'just now', ip: '10.0.1.104' },
    { id: 'g5', mac: 'AA:BB:CC:DD:EE:05', connected: Math.random() > 0.3, lastSeen: Math.random() > 0.5 ? 'just now' : '1 hour ago', ip: '10.0.1.105' },
  ];
  broadcast('gateway:clients', { clients, timestamp: new Date().toISOString() });
}

function broadcastPortLinkUpdates() {
  const portLinks = [
    { id: 'p1', name: 'SIP Primary', status: 'active', bandwidth: { used: Math.floor(20 + Math.random() * 10), max: 100 } },
    { id: 'p2', name: 'RTP Media', status: 'active', bandwidth: { used: Math.floor(60 + Math.random() * 20), max: 200 } },
    { id: 'p3', name: 'BD IPTSP Signaling', status: 'active', bandwidth: { used: Math.floor(10 + Math.random() * 6), max: 50 } },
    { id: 'p4', name: 'Admin API', status: 'active', bandwidth: { used: Math.floor(2 + Math.random() * 3), max: 10 } },
    { id: 'p5', name: 'WebRTC STUN', status: 'active', bandwidth: { used: Math.floor(5 + Math.random() * 6), max: 30 } },
  ];
  broadcast('portlinks:update', { portLinks, timestamp: new Date().toISOString() });
}

function broadcastSubscribersUpdate() {
  if (!dbConnected || !db) return;
  try {
    const subscribers = db.prepare('SELECT * FROM subscriber').all();
    const enriched = subscribers.map(s => ({
      ...s,
      registered: Math.random() > 0.3,
      lastSeen: Math.random() > 0.2 ? `${Math.floor(Math.random() * 60) + 1} min ago` : 'never',
    }));
    broadcast('subscribers:update', {
      count: enriched.length,
      registered: enriched.filter(s => s.registered).length,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    // Silently ignore broadcast errors
  }
}

function broadcastCarrierUpdates() {
  const carriers = [
    { id: 'h1', name: 'Bangladesh Primary', status: 'healthy', latency: 12 + Math.floor(Math.random() * 6 - 3), channels: { used: Math.floor(45 + Math.random() * 10), total: 100 } },
    { id: 'h2', name: 'Singapore Backup', status: 'healthy', latency: 28 + Math.floor(Math.random() * 8 - 4), channels: { used: Math.floor(10 + Math.random() * 6), total: 50 } },
    { id: 'h3', name: 'USA Premium', status: Math.random() > 0.9 ? 'healthy' : 'down', latency: 0, channels: { used: 0, total: 200 } },
    { id: 'h4', name: 'India Direct', status: 'healthy', latency: 45 + Math.floor(Math.random() * 10 - 5), channels: { used: Math.floor(20 + Math.random() * 10), total: 75 } },
  ];
  broadcast('optimization:carriers', { carriers, timestamp: new Date().toISOString() });
}

// ── Start Server ───────────────────────────────────────────────────
function start() {
  // Load registered devices
  loadDevices();

  // Try initial DB connection (non-fatal if Kamailio isn't installed yet)
  connectDb();

  const server = http.createServer(handleRequest);

  // Attach WebSocket server to the HTTP server
  setupWebSocket(server);

  server.listen(PORT, HOST, () => {
    const status = dbConnected
      ? `✅ Database connected: ${DB_PATH}`
      : `⚠️  Database unavailable: ${dbError || DB_PATH}`;
    const deviceCount = devices.length;
    console.log(`
╔════════════════════════════════════════════════════════╗
║       Kamailio Subscriber + Device API Server         ║
║       Listening on http://${HOST}:${PORT}               ║
║       WebSocket on ws://${HOST}:${PORT}                 ║
║       ${status.padEnd(45)}║
║       ${`📱 ${deviceCount} registered device(s)`.padEnd(45)}║
╚════════════════════════════════════════════════════════╝
`);
  });

  // Start periodic real-time broadcasts (every 10-15 seconds)
  setInterval(() => {
    if (wsClients.size === 0) return; // Don't compute if nobody's listening
    broadcastGatewayUpdates();
  }, 12000);

  setInterval(() => {
    if (wsClients.size === 0) return;
    broadcastPortLinkUpdates();
  }, 15000);

  setInterval(() => {
    if (wsClients.size === 0) return;
    broadcastSubscribersUpdate();
  }, 30000);

  setInterval(() => {
    if (wsClients.size === 0) return;
    broadcastCarrierUpdates();
  }, 20000);

  // ── Alert Broadcasts (periodic simulated alerts) ──────────────
  const ALERT_NAMES = ['BD Router Alpha', 'India SBC Node', 'OVH Relay', 'Singapore Edge', 'BD Router Beta'];
  const ALERT_CARRIERS = ['Bangladesh Primary', 'Singapore Backup', 'India Direct', 'USA Premium'];

  // Device alerts (every 45s)
  setInterval(() => {
    if (wsClients.size === 0) return;
    // Simulate random device status change
    if (Math.random() < 0.3) {
      const name = ALERT_NAMES[Math.floor(Math.random() * ALERT_NAMES.length)];
      const offline = Math.random() < 0.4;
      broadcast('alert:device', {
        deviceId: `dev-${name.replace(/\s/g, '-').toLowerCase()}`,
        hostname: name,
        status: offline ? 'offline' : 'online',
      });
    }
  }, 45000);

  // Call failure alerts (every 60s)
  setInterval(() => {
    if (wsClients.size === 0) return;
    if (Math.random() < 0.2) {
      const carrier = ALERT_CARRIERS[Math.floor(Math.random() * ALERT_CARRIERS.length)];
      broadcast('alert:call', {
        type: Math.random() < 0.6 ? 'failure' : 'spike',
        carrier,
        details: Math.random() < 0.6 ? 'Packet loss exceeding 5% threshold' : `ASR dropped below 90% in last 5 minutes`,
      });
    }
  }, 60000);

  // Registration alerts (every 90s)
  setInterval(() => {
    if (wsClients.size === 0) return;
    if (Math.random() < 0.15) {
      broadcast('alert:registration', {
        type: Math.random() < 0.5 ? 'spike' : 'drop',
        count: Math.floor(Math.random() * 20) + 5,
        details: Math.random() < 0.5 ? 'Bulk registration from BD subnet 10.0.x.x' : 'Multiple endpoints deregistered simultaneously',
      });
    }
  }, 90000);

  // Graceful shutdown
  const shutdown = () => {
    console.log('\nShutting down...');
    // Close all WebSocket connections
    for (const client of wsClients) {
      client.close(1001, 'Server shutting down');
    }
    wsClients.clear();
    if (db) {
      try { db.close(); } catch {}
    }
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
