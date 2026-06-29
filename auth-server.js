#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════
 *  net2app.com Auth API Server
 *  SQLite + JWT-based user authentication
 *
 *  Start:    node auth-server.js
 *  Install:  cp auth-api.service /etc/systemd/system/
 *            systemctl enable auth-api && systemctl start auth-api
 *
 *  Endpoints:
 *  POST   /api/auth/register  → { success, user, token }
 *  POST   /api/auth/login     → { success, user, token }
 *  GET    /api/auth/me        → { user }            [auth required]
 *  PUT    /api/auth/password  → { success }         [auth required]
 *  POST   /api/auth/deposit   → { success, balance } [auth required]
 *  GET    /health             → { status, uptime }
 * ═══════════════════════════════════════════════════════════════════
 */

'use strict';

import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

// ── Configuration ──────────────────────────────────────────────────
const DB_PATH = path.join(import.meta.dirname, 'data', 'auth.db');
const JWT_SECRET = process.env.JWT_SECRET || 'net2app_jwt_secret_change_in_production';
const PORT = parseInt(process.env.AUTH_PORT, 10) || 3002;
const HOST = process.env.HOST || '127.0.0.1'; // bind to localhost for security; set HOST=0.0.0.0 for Docker

const ADMIN_USERNAME = 'superadmin';
const ADMIN_PASSWORD = 'admin123';
const ADMIN_EMAIL = 'info@net2app.com';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';

// ── Email Configuration ──
const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = parseInt(process.env.SMTP_PORT, 10) || 587;
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const SMTP_FROM = process.env.SMTP_FROM || 'noreply@net2app.com';
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

let mailTransporter = null;
let smtpConfig = {
  host: SMTP_HOST,
  port: SMTP_PORT,
  user: SMTP_USER,
  pass: SMTP_PASS,
  from: SMTP_FROM,
  baseUrl: BASE_URL,
};

function rebuildTransporter() {
  if (smtpConfig.host && smtpConfig.user) {
    mailTransporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: smtpConfig.port === 465,
      auth: { user: smtpConfig.user, pass: smtpConfig.pass },
    });
    console.log(`✅ Email configured: ${smtpConfig.host}:${smtpConfig.port}`);
  } else {
    mailTransporter = null;
    console.log('⚠️  Email not configured');
  }
}
rebuildTransporter();

let db = null;
let dbReady = false;
const startTime = Date.now();

// ── Database Setup ─────────────────────────────────────────────────
function initDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  db = new DatabaseSync(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      username TEXT,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'client',
      balance REAL NOT NULL DEFAULT 0,
      locked_bonus REAL NOT NULL DEFAULT 10,
      total_deposits REAL NOT NULL DEFAULT 0,
      google_id TEXT,
      avatar TEXT,
      verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      verification_expires_at TEXT,
      kyc_trade_license TEXT DEFAULT 'not_submitted',
      kyc_id_document TEXT DEFAULT 'not_submitted',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      config TEXT NOT NULL DEFAULT '{}',
      monthly_price REAL NOT NULL DEFAULT 0,
      setup_price REAL NOT NULL DEFAULT 0,
      total_price REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      provisioning_status TEXT NOT NULL DEFAULT 'pending',
      provisioning_notes TEXT,
      date TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS promotions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      service TEXT NOT NULL,
      volume TEXT NOT NULL,
      label TEXT NOT NULL,
      price REAL NOT NULL,
      max_uses INTEGER NOT NULL DEFAULT 0,
      current_uses INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      starts_at TEXT,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Seed default promotions if none exist
  const existingPromos = db.prepare('SELECT id FROM promotions LIMIT 1').get();
  if (!existingPromos) {
    const promoInsert = db.prepare('INSERT INTO promotions (id, name, service, volume, label, price, max_uses, current_uses, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    promoInsert.run('promo-default-blast-5m', 'Default: 5M Volume', 'blast', '5M', 'Net2app Blast 5M', 150, 0, 0, 1);
    promoInsert.run('promo-default-blast-15m', 'Default: 15M Volume', 'blast', '15M', 'Net2app Blast 15M', 299, 0, 0, 1);
    promoInsert.run('promo-default-blast-unlimited', 'Default: Unlimited', 'blast', 'Unlimited', 'Net2app Blast Unlimited', 400, 0, 0, 1);
    promoInsert.run('promo-default-pro-5m', 'Default: 5M Volume', 'pro', '5M', 'Netapp Pro 5M', 199, 0, 0, 1);
    promoInsert.run('promo-default-pro-15m', 'Default: 15M Volume', 'pro', '15M', 'Netapp Pro 15M', 350, 0, 0, 1);
    promoInsert.run('promo-default-pro-unlimited', 'Default: Unlimited', 'pro', 'Unlimited', 'Netapp Pro Unlimited', 450, 0, 0, 1);
    console.log('✅ Seeded 6 default promotions');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS tenant_promotions (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      promotion_id TEXT NOT NULL,
      assigned_by TEXT NOT NULL DEFAULT 'super_admin',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (promotion_id) REFERENCES promotions(id)
    )
  `);

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_promo_unique ON tenant_promotions(tenant_id, promotion_id)
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS email_logs (
      id TEXT PRIMARY KEY,
      template_type TEXT NOT NULL,
      to_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent',
      error_message TEXT,
      sent_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_email_logs_sent_at ON email_logs(sent_at)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_email_logs_to_email ON email_logs(to_email)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_email_logs_template_type ON email_logs(template_type)`);

  // ── Migrate existing tables: add verified/verification_token if missing ──
  const columns = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
  if (!columns.includes('verified')) {
    db.exec("ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 1");
    console.log('✅ Migrated: added verified column (existing users default to verified)');
  }
  if (!columns.includes('verification_token')) {
    db.exec('ALTER TABLE users ADD COLUMN verification_token TEXT');
    console.log('✅ Migrated: added verification_token column');
  }
  if (!columns.includes('verification_expires_at')) {
    db.exec('ALTER TABLE users ADD COLUMN verification_expires_at TEXT');
    console.log('✅ Migrated: added verification_expires_at column');
  }
  if (!columns.includes('reset_token')) {
    db.exec('ALTER TABLE users ADD COLUMN reset_token TEXT');
    console.log('✅ Migrated: added reset_token column');
  }
  if (!columns.includes('reset_token_expires_at')) {
    db.exec('ALTER TABLE users ADD COLUMN reset_token_expires_at TEXT');
    console.log('✅ Migrated: added reset_token_expires_at column');
  }

  // Seed default admin if not exists
  const existing = db.prepare('SELECT id FROM users WHERE role = ?').get('super_admin');
  if (!existing) {
    const id = 'super-' + crypto.randomUUID().slice(0, 8);
    const hash = sha256(ADMIN_PASSWORD);
    db.prepare(
      'INSERT INTO users (id, email, username, password, role, balance, locked_bonus, total_deposits, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, ADMIN_EMAIL, ADMIN_USERNAME, hash, 'super_admin', 0, 0, 0, '2024-01-01T00:00:00Z');
    console.log(`✅ Admin user seeded: ${ADMIN_USERNAME}`);
  }

  // ── Migrate old single-template keys to per-type prefixed keys ──
  const migrateTemplateKeys = () => {
    const getSettingDirect = (k) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : null; };
    const upsertDirect = db.prepare("INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at");
    const oldToNew = {
      'email_subject': 'email_verification_subject',
      'email_heading': 'email_verification_heading',
      'email_body': 'email_verification_body',
      'email_button_text': 'email_verification_button_text',
      'email_footer': 'email_verification_footer',
    };
    let migrated = 0;
    for (const [oldKey, newKey] of Object.entries(oldToNew)) {
      const existing = getSettingDirect(oldKey);
      const alreadyMigrated = getSettingDirect(newKey);
      if (existing && !alreadyMigrated) {
        upsertDirect.run(newKey, existing);
        migrated++;
      }
    }
    if (migrated > 0) console.log(`✅ Migrated ${migrated} email template keys to per-type format`);
  };
  migrateTemplateKeys();

  // Load SMTP settings from DB (overrides env vars)
  const getSetting = (k) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : null; };
  const savedSmtpHost = getSetting('smtp_host');
  if (savedSmtpHost) {
    smtpConfig.host = getSetting('smtp_host') || smtpConfig.host;
    smtpConfig.port = parseInt(getSetting('smtp_port'), 10) || smtpConfig.port;
    smtpConfig.user = getSetting('smtp_user') || smtpConfig.user;
    smtpConfig.pass = getSetting('smtp_pass') || smtpConfig.pass;
    smtpConfig.from = getSetting('smtp_from') || smtpConfig.from;
    smtpConfig.baseUrl = getSetting('smtp_base_url') || smtpConfig.baseUrl;
    rebuildTransporter();
  }

  dbReady = true;
  console.log(`✅ Database ready: ${DB_PATH}`);
}

// ── Helpers ────────────────────────────────────────────────────────
function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function generateToken(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400 * 7 }));
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${parts[0]}.${parts[1]}`).digest('base64url');
    if (signature !== parts[2]) return null;
    const payload = JSON.parse(atob(parts[1]));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}

function genId() { return 'usr_' + crypto.randomUUID().slice(0, 8); }

// Default email template values per type
const EMAIL_TEMPLATE_TYPES = ['verification', 'password_reset', 'welcome', 'notification'];
const EMAIL_TEMPLATE_TYPE_LABELS = {
  verification: 'Email Verification',
  password_reset: 'Password Reset',
  welcome: 'Welcome / Onboarding',
  notification: 'General Notification',
};
const DEFAULT_EMAIL_TEMPLATES = {
  verification: {
    subject: 'Verify Your {{brand}} Account',
    heading: 'Welcome to {{brand}}!',
    body: 'Thank you for registering. Please verify your email address to activate your account and receive your $10 welcome credit.',
    buttonText: 'Verify Email Address',
    footer: 'This link expires in 24 hours. If you didn\'t create an account, you can safely ignore this email.',
    brandName: 'net2app.com',
    primaryColor: '#06b6d4',
    secondaryColor: '#2563eb',
    logoUrl: '',
    bannerUrl: '',
  },
  password_reset: {
    subject: 'Reset Your {{brand}} Password',
    heading: 'Reset Your Password',
    body: 'We received a request to reset the password for your {{brand}} account. Click the button below to set a new password.',
    buttonText: 'Reset Password',
    footer: 'This link expires in 1 hour. If you didn\'t request a password reset, you can safely ignore this email.',
    brandName: 'net2app.com',
    primaryColor: '#06b6d4',
    secondaryColor: '#2563eb',
    logoUrl: '',
    bannerUrl: '',
  },
  welcome: {
    subject: 'Welcome to {{brand}}!',
    heading: 'You\'re All Set!',
    body: 'Your account is now active. Explore your dashboard to get started with our services.',
    buttonText: 'Go to Dashboard',
    footer: 'Need help? Contact our support team anytime.',
    brandName: 'net2app.com',
    primaryColor: '#06b6d4',
    secondaryColor: '#2563eb',
    logoUrl: '',
    bannerUrl: '',
  },
  notification: {
    subject: '[{{brand}}] Update',
    heading: 'Important Update',
    body: 'You have a new notification from {{brand}}. Please review the details in your account.',
    buttonText: 'View Details',
    footer: 'This is a transactional notification from {{brand}}.',
    brandName: 'net2app.com',
    primaryColor: '#06b6d4',
    secondaryColor: '#2563eb',
    logoUrl: '',
    bannerUrl: '',
  },
};
// Keep backward-compat reference for legacy code
const DEFAULT_EMAIL_TEMPLATE = DEFAULT_EMAIL_TEMPLATES.verification;

function getEmailTemplate(type = 'verification') {
  const prefix = `email_${type}_`;
  const defaults = DEFAULT_EMAIL_TEMPLATES[type] || DEFAULT_EMAIL_TEMPLATES.verification;
  const getSetting = (k, def) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : def; };
  return {
    subject: getSetting(`${prefix}subject`, defaults.subject),
    heading: getSetting(`${prefix}heading`, defaults.heading),
    body: getSetting(`${prefix}body`, defaults.body),
    buttonText: getSetting(`${prefix}button_text`, defaults.buttonText),
    footer: getSetting(`${prefix}footer`, defaults.footer),
    brandName: getSetting('email_brand_name', defaults.brandName),
    primaryColor: getSetting('email_primary_color', defaults.primaryColor),
    secondaryColor: getSetting('email_secondary_color', defaults.secondaryColor),
    logoUrl: getSetting('email_logo_url', defaults.logoUrl),
    bannerUrl: getSetting('email_banner_url', defaults.bannerUrl),
  };
}

function renderEmailTemplate(template, vars) {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{{${key}}}`, value || '');
  }
  return result;
}

function logoHtml(tmpl) {
  return tmpl.logoUrl ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${tmpl.logoUrl}" alt="${tmpl.brandName}" style="max-width: 200px; height: auto;" /></div>` : '';
}

function bannerHtml(tmpl) {
  return tmpl.bannerUrl ? `<div style="margin: -20px -20px 24px -20px;"><img src="${tmpl.bannerUrl}" alt="Banner" style="width: 100%; height: auto; display: block; border-radius: 12px 12px 0 0;" /></div>` : '';
}

function logEmail(templateType, toEmail, subject, status, errorMessage) {
  try {
    const id = 'eml_' + crypto.randomUUID().slice(0, 8);
    db.prepare('INSERT INTO email_logs (id, template_type, to_email, subject, status, error_message) VALUES (?, ?, ?, ?, ?, ?)').run(id, templateType, toEmail, subject, status, errorMessage || null);
  } catch {}
}

async function sendPasswordResetEmail(email, token) {
  const resetUrl = `${smtpConfig.baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const tmpl = getEmailTemplate('password_reset');

  const vars = { brand: tmpl.brandName, email, verifyUrl: resetUrl, link: resetUrl };
  const subject = renderEmailTemplate(tmpl.subject, vars);
  const heading = renderEmailTemplate(tmpl.heading, vars);
  const bodyText = renderEmailTemplate(tmpl.body, vars);
  const buttonText = renderEmailTemplate(tmpl.buttonText, vars);
  const footerText = renderEmailTemplate(tmpl.footer, vars);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      ${bannerHtml(tmpl)}${logoHtml(tmpl)}
      <h2 style="color: ${tmpl.primaryColor};">${heading}</h2>
      <p>${bodyText}</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 32px; background: linear-gradient(to right, ${tmpl.primaryColor}, ${tmpl.secondaryColor}); color: white; text-decoration: none; border-radius: 8px; font-weight: bold;">
          ${buttonText}
        </a>
      </div>
      <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
      <p style="color: ${tmpl.primaryColor}; font-size: 14px; word-break: break-all;">${resetUrl}</p>
      <p style="color: #999; font-size: 12px; margin-top: 30px;">${footerText}</p>
    </div>
  `;

  if (mailTransporter) {
    try {
      await mailTransporter.sendMail({ from: smtpConfig.from, to: email, subject, html });
      logEmail('password_reset', email, subject, 'sent');
      console.log(`📧 Password reset email sent to: ${email}`);
    } catch (err) {
      logEmail('password_reset', email, subject, 'failed', err.message);
      console.error(`❌ Failed to send reset email to ${email}:`, err.message);
    }
  } else {
    console.log(`\n🔗 Password reset URL for ${email}:\n   ${resetUrl}\n`);
  }
}

async function sendVerificationEmail(email, token) {
  const verifyUrl = `${smtpConfig.baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const tmpl = getEmailTemplate();

  const vars = {
    brand: tmpl.brandName,
    email,
    verifyUrl,
    link: verifyUrl,
  };

  const subject = renderEmailTemplate(tmpl.subject, vars);
  const heading = renderEmailTemplate(tmpl.heading, vars);
  const bodyText = renderEmailTemplate(tmpl.body, vars);
  const buttonText = renderEmailTemplate(tmpl.buttonText, vars);
  const footerText = renderEmailTemplate(tmpl.footer, vars);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      ${bannerHtml(tmpl)}${logoHtml(tmpl)}
      <h2 style="color: ${tmpl.primaryColor};">${heading}</h2>
      <p>${bodyText}</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${verifyUrl}" style="display: inline-block; padding: 12px 32px; background: linear-gradient(to right, ${tmpl.primaryColor}, ${tmpl.secondaryColor}); color: white; text-decoration: none; border-radius: 8px; font-weight: bold;">
          ${buttonText}
        </a>
      </div>
      <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
      <p style="color: ${tmpl.primaryColor}; font-size: 14px; word-break: break-all;">${verifyUrl}</p>
      <p style="color: #999; font-size: 12px; margin-top: 30px;">${footerText}</p>
    </div>
  `;

  if (mailTransporter) {
    try {
      await mailTransporter.sendMail({ from: smtpConfig.from, to: email, subject, html });
      logEmail('verification', email, subject, 'sent');
      console.log(`📧 Verification email sent to: ${email}`);
    } catch (err) {
      logEmail('verification', email, subject, 'failed', err.message);
      console.error(`❌ Failed to send email to ${email}:`, err.message);
    }
  } else {
    console.log(`\n🔗 Verification URL for ${email}:\n   ${verifyUrl}\n`);
  }
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    role: row.role,
    balance: row.balance,
    lockedBonus: row.locked_bonus,
    totalDeposits: row.total_deposits,
    googleId: row.google_id,
    avatar: row.avatar,
    kycTradeLicense: row.kyc_trade_license,
    kycIdDocument: row.kyc_id_document,
    createdAt: row.created_at,
  };
}

function sanitizeOrder(row) {
  if (!row) return null;
  let parsedConfig = {};
  try { parsedConfig = JSON.parse(row.config); } catch { parsedConfig = {}; }
  return {
    id: row.id,
    userId: row.user_id,
    userEmail: row.user_email,
    serviceId: row.service_id,
    serviceName: row.service_name,
    config: parsedConfig,
    monthlyPrice: row.monthly_price,
    setupPrice: row.setup_price,
    totalPrice: row.total_price,
    status: row.status,
    provisioningStatus: row.provisioning_status,
    provisioningNotes: row.provisioning_notes,
    date: row.date,
    createdAt: row.created_at,
  };
}

// ── CORS ───────────────────────────────────────────────────────────
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(res, status, data) {
  const body = JSON.stringify(data);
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

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

// ── Auth Middleware ────────────────────────────────────────────────
function authenticate(req) {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  return verifyToken(token);
}

// ── Request Handler ────────────────────────────────────────────────
async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  // Health
  if (pathname === '/health' && method === 'GET') {
    return json(res, 200, {
      status: 'ok',
      db: dbReady ? 'connected' : 'error',
      uptime: Math.floor((Date.now() - startTime) / 1000),
      version: '1.0.0',
    });
  }

  // ── POST /api/auth/forgot-password — Send password reset email ──
  if (pathname === '/api/auth/forgot-password' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.email) return error(res, 400, 'Email is required');

      const email = body.email.toLowerCase().trim();
      const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

      // Always return success to prevent email enumeration
      if (!row) {
        return json(res, 200, { success: true, message: 'If an account with that email exists, a reset link has been sent.' });
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour
      db.prepare('UPDATE users SET reset_token = ?, reset_token_expires_at = ? WHERE id = ?').run(resetToken, expiresAt, row.id);

      await sendPasswordResetEmail(email, resetToken);
      console.log(`🔑 Password reset requested for: ${email}`);

      return json(res, 200, { success: true, message: 'If an account with that email exists, a reset link has been sent.' });
    } catch (err) {
      return error(res, 500, `Forgot password error: ${err.message}`);
    }
  }

  // ── POST /api/auth/reset-password — Reset password with token ──
  if (pathname === '/api/auth/reset-password' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.token || !body.password) return error(res, 400, 'Token and new password are required');
      if (body.password.length < 6) return error(res, 400, 'Password must be at least 6 characters');

      const row = db.prepare('SELECT * FROM users WHERE reset_token = ?').get(body.token);
      if (!row) return json(res, 200, { success: false, message: 'Invalid or expired reset link. Please request a new one.' });

      if (row.reset_token_expires_at && new Date(row.reset_token_expires_at) < new Date()) {
        return json(res, 200, { success: false, message: 'Reset link has expired. Please request a new one.' });
      }

      const hash = sha256(body.password);
      db.prepare('UPDATE users SET password = ?, reset_token = NULL, reset_token_expires_at = NULL WHERE id = ?').run(hash, row.id);
      console.log(`✅ Password reset completed for: ${row.email}`);

      return json(res, 200, { success: true, message: 'Password reset successful! You can now log in with your new password.' });
    } catch (err) {
      return error(res, 500, `Reset password error: ${err.message}`);
    }
  }

  // ── POST /api/auth/register ──
  if (pathname === '/api/auth/register' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.email || !body.password) {
        return error(res, 400, 'Email and password are required');
      }
      if (body.password.length < 6) {
        return error(res, 400, 'Password must be at least 6 characters');
      }

      const email = body.email.toLowerCase().trim();
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        return error(res, 409, 'An account with this email already exists');
      }

      const id = genId();
      const hash = sha256(body.password);
      const now = new Date().toISOString();
      const verificationToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24 hours

      db.prepare(
        'INSERT INTO users (id, email, username, password, role, balance, locked_bonus, total_deposits, verified, verification_token, verification_expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(id, email, body.username || email, hash, 'client', 0, 10, 0, 0, verificationToken, expiresAt, now);

      // Send verification email
      await sendVerificationEmail(email, verificationToken);

      console.log(`📝 User registered (unverified): ${email}`);
      return json(res, 201, { success: true, message: 'Verification email sent. Please check your inbox.', verificationSent: true });
    } catch (err) {
      return error(res, 500, `Registration error: ${err.message}`);
    }
  }



  // ── POST /api/auth/login ──
  if (pathname === '/api/auth/login' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.username || !body.password) {
        return error(res, 400, 'Username and password are required');
      }

      const input = body.username.toLowerCase().trim();

      // Check hardcoded admin
      if ((input === 'superadmin' || input === 'admin') && body.password === ADMIN_PASSWORD) {
        const row = db.prepare('SELECT * FROM users WHERE role = ?').get('super_admin');
        if (row) {
          const user = sanitizeUser(row);
          const token = generateToken({ id: user.id, email: user.email, role: user.role });
          return json(res, 200, { success: true, user, token, role: 'admin' });
        }
      }

      // Check DB users
      const hash = sha256(body.password);
      const row = db.prepare(
        'SELECT * FROM users WHERE (email = ? OR username = ?) AND password = ?'
      ).get(input, input, hash);

      if (!row) {
        return error(res, 401, 'Invalid email or password');
      }

      // Check if email is verified
      if (row.verified === 0 && row.role !== 'super_admin') {
        // Resend verification email if token exists
        if (row.verification_token) {
          await sendVerificationEmail(row.email, row.verification_token);
        }
        return error(res, 403, 'Email not verified. A new verification email has been sent.');
      }

      const user = sanitizeUser(row);
      const token = generateToken({ id: user.id, email: user.email, role: user.role });

      console.log(`🔑 User logged in: ${user.email}`);
      return json(res, 200, {
        success: true,
        user,
        token,
        role: user.role === 'super_admin' || user.role === 'tenant_admin' ? 'admin' : 'client',
      });
    } catch (err) {
      return error(res, 500, `Login error: ${err.message}`);
    }
  }

  // ── GET /api/auth/me ──
  if (pathname === '/api/auth/me' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Invalid or expired token');

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (!row) return error(res, 404, 'User not found');

    return json(res, 200, { user: sanitizeUser(row) });
  }

  // ── PUT /api/auth/password ──
  if (pathname === '/api/auth/password' && method === 'PUT') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Invalid or expired token');

    try {
      const body = await parseBody(req);
      if (!body.currentPassword || !body.newPassword) {
        return error(res, 400, 'Current and new password are required');
      }
      if (body.newPassword.length < 6) {
        return error(res, 400, 'New password must be at least 6 characters');
      }

      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
      if (!row) return error(res, 404, 'User not found');

      if (row.password !== sha256(body.currentPassword)) {
        return error(res, 401, 'Current password is incorrect');
      }

      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(sha256(body.newPassword), payload.id);
      return json(res, 200, { success: true, message: 'Password updated' });
    } catch (err) {
      return error(res, 500, `Password error: ${err.message}`);
    }
  }

  // ── POST /api/auth/deposit ──
  if (pathname === '/api/auth/deposit' && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Invalid or expired token');

    try {
      const body = await parseBody(req);
      if (typeof body.amount !== 'number') {
        return error(res, 400, 'Amount is required (number)');
      }

      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
      if (!row) return error(res, 404, 'User not found');

      let newBalance = row.balance + body.amount;
      let newLocked = row.locked_bonus;
      let newTotal = row.total_deposits;

      if (body.amount > 0) {
        newTotal += body.amount;
        // Unlock bonus when total deposits reach $20
        if (newTotal >= 20 && newLocked > 0) {
          newBalance += newLocked;
          newLocked = 0;
        }
      } else if (body.amount < 0) {
        // Deduction
        newBalance = Math.max(0, newBalance);
      }

      db.prepare('UPDATE users SET balance = ?, locked_bonus = ?, total_deposits = ? WHERE id = ?')
        .run(newBalance, newLocked, newTotal, payload.id);

      return json(res, 200, {
        success: true,
        balance: newBalance,
        lockedBonus: newLocked,
        totalDeposits: newTotal,
      });
    } catch (err) {
      return error(res, 500, `Deposit error: ${err.message}`);
    }
  }

  // ── POST /api/orders — Create a new service order ──
  if (pathname === '/api/orders' && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');

    try {
      const body = await parseBody(req);
      if (!body.serviceId || !body.serviceName) {
        return error(res, 400, 'serviceId and serviceName are required');
      }

      // Validate service
      const validServices = ['vpn', 'iptsp', 'sip', 'vos', 'vos-install', 'sms'];
      if (!validServices.includes(body.serviceId)) {
        return error(res, 400, `Invalid serviceId. Must be one of: ${validServices.join(', ')}`);
      }

      const userId = payload.id;
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      if (!row) return error(res, 404, 'User not found');

      const monthlyPrice = typeof body.monthlyPrice === 'number' ? body.monthlyPrice : 0;
      const setupPrice = typeof body.setupPrice === 'number' ? body.setupPrice : 0;
      const totalPrice = monthlyPrice + setupPrice;

      // Deduct from wallet
      if (totalPrice > 0) {
        if (row.balance < totalPrice) {
          return error(res, 402, `Insufficient balance. Need $${totalPrice.toFixed(2)} but have $${row.balance.toFixed(2)}`);
        }
        const newBalance = Math.max(0, row.balance - totalPrice);
        db.prepare('UPDATE users SET balance = ? WHERE id = ?').run(newBalance, userId);
      }

      // Generate order ID
      const orderId = `SRV-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
      const configJson = JSON.stringify(body.config || {});
      const now = new Date().toISOString();
      const userEmail = body.userEmail || row.email;

      // Provisioning trigger based on service type
      let provisioningStatus = 'pending';
      let provisioningNotes = '';

      switch (body.serviceId) {
        case 'vpn':
          provisioningNotes = 'WireGuard tunnel config ready for provisioning';
          break;
        case 'iptsp':
        case 'sip':
          provisioningNotes = 'Kamailio/Asterisk subscriber config ready for provisioning';
          break;
        case 'vos':
          provisioningNotes = 'VOS3000 softswitch VM ready for deployment';
          break;
        case 'vos-install':
          provisioningStatus = 'manual';
          provisioningNotes = 'Manual installation required — admin will contact user';
          break;
        case 'sms':
          provisioningNotes = 'SMS gateway credentials ready for provisioning';
          break;
      }

      db.prepare(`
        INSERT INTO orders (id, user_id, user_email, service_id, service_name, config, monthly_price, setup_price, total_price, status, provisioning_status, provisioning_notes, date, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(orderId, userId, userEmail, body.serviceId, body.serviceName, configJson, monthlyPrice, setupPrice, totalPrice, 'active', provisioningStatus, provisioningNotes, now.split('T')[0], now);

      // Fetch the created order
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

      console.log(`📦 Order created: ${orderId} — ${body.serviceName} for ${userEmail} ($${totalPrice.toFixed(2)})`);

      return json(res, 201, {
        success: true,
        order: sanitizeOrder(order),
        balance: updatedUser.balance,
        provisioning: { status: provisioningStatus, notes: provisioningNotes },
      });
    } catch (err) {
      return error(res, 500, `Order creation error: ${err.message}`);
    }
  }

  // ── GET /api/orders — List current user's orders ──
  if (pathname === '/api/orders' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');

    try {
      const orders = db.prepare(
        'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC'
      ).all(payload.id);

      return json(res, 200, { orders: orders.map(sanitizeOrder) });
    } catch (err) {
      return error(res, 500, `Orders fetch error: ${err.message}`);
    }
  }

  // ── GET /api/orders/:id — Get single order ──
  const singleOrderMatch = pathname.match(/^\/api\/orders\/(.+)$/);
  if (singleOrderMatch && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');

    try {
      const orderId = singleOrderMatch[1];
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);

      if (!order) return error(res, 404, 'Order not found');

      // Users can only see their own orders; admins can see all
      if (order.user_id !== payload.id && payload.role !== 'super_admin') {
        return error(res, 403, 'Access denied');
      }

      return json(res, 200, { order: sanitizeOrder(order) });
    } catch (err) {
      return error(res, 500, `Order fetch error: ${err.message}`);
    }
  }

  // ── GET /api/admin/orders — List all orders (admin only) ──
  if (pathname === '/api/admin/orders' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const statusFilter = url.searchParams.get('status');
      const serviceFilter = url.searchParams.get('service');

      let query = 'SELECT * FROM orders';
      const conditions = [];
      const params = [];

      if (statusFilter) { conditions.push('status = ?'); params.push(statusFilter); }
      if (serviceFilter) { conditions.push('service_id = ?'); params.push(serviceFilter); }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }
      query += ' ORDER BY created_at DESC';

      const orders = db.prepare(query).all(...params);
      return json(res, 200, { orders: orders.map(sanitizeOrder), total: orders.length });
    } catch (err) {
      return error(res, 500, `Admin orders fetch error: ${err.message}`);
    }
  }

  // ── GET /api/auth/verify — Verify email and activate account ──
  if (pathname === '/api/auth/verify' && method === 'GET') {
    const tokenParam = url.searchParams.get('token');
    if (!tokenParam) {
      return error(res, 400, 'Verification token is required');
    }

    try {
      const row = db.prepare('SELECT * FROM users WHERE verification_token = ?').get(tokenParam);
      if (!row) {
        return json(res, 200, { success: false, message: 'Invalid or expired verification token.' });
      }

      if (row.verified === 1) {
        return json(res, 200, { success: true, message: 'Account already verified. You can log in now.', alreadyVerified: true });
      }

      // Check token expiry (24 hours)
      if (row.verification_expires_at && new Date(row.verification_expires_at) < new Date()) {
        return json(res, 200, { success: false, message: 'Verification link has expired. Please request a new one.' });
      }

      db.prepare('UPDATE users SET verified = 1, verification_token = NULL, verification_expires_at = NULL WHERE id = ?').run(row.id);
      console.log(`✅ Email verified: ${row.email}`);

      return json(res, 200, { success: true, message: 'Email verified successfully! You can now log in.' });
    } catch (err) {
      return error(res, 500, `Verification error: ${err.message}`);
    }
  }

  // ── POST /api/auth/resend-verification — Resend verification email ──
  if (pathname === '/api/auth/resend-verification' && method === 'POST') {
    try {
      const body = await parseBody(req);
      if (!body.email) {
        return error(res, 400, 'Email is required');
      }

      const email = body.email.toLowerCase().trim();
      const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

      if (!row) {
        // Don't reveal if email exists
        return json(res, 200, { success: true, message: 'If an account with this email exists, a verification email has been sent.' });
      }

      if (row.verified === 1) {
        return json(res, 200, { success: true, message: 'Account already verified. You can log in.' });
      }

      // Generate new token and resend
      const newToken = crypto.randomBytes(32).toString('hex');
      db.prepare('UPDATE users SET verification_token = ? WHERE id = ?').run(newToken, row.id);
      await sendVerificationEmail(row.email, newToken);

      return json(res, 200, { success: true, message: 'Verification email resent. Please check your inbox.' });
    } catch (err) {
      return error(res, 500, `Resend verification error: ${err.message}`);
    }
  }

  // ── GET /api/admin/smtp — Get SMTP settings (admin only) ──
  if (pathname === '/api/admin/smtp' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    const getSetting = (k) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : null; };

    return json(res, 200, {
      success: true,
      smtp: {
        host: getSetting('smtp_host') || '',
        port: parseInt(getSetting('smtp_port'), 10) || 587,
        user: getSetting('smtp_user') || '',
        pass: getSetting('smtp_pass') ? '••••••••' : '',
        from: getSetting('smtp_from') || 'noreply@net2app.com',
        baseUrl: getSetting('smtp_base_url') || 'http://localhost:3000',
        configured: !!(smtpConfig.host && smtpConfig.user),
      },
    });
  }

  // ── PUT /api/admin/smtp — Save SMTP settings (admin only) ──
  if (pathname === '/api/admin/smtp' && method === 'PUT') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const body = await parseBody(req);
      const upsert = db.prepare("INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at");

      if (body.host !== undefined) upsert.run('smtp_host', body.host);
      if (body.port !== undefined) upsert.run('smtp_port', String(body.port));
      if (body.user !== undefined) upsert.run('smtp_user', body.user);
      if (body.pass !== undefined && body.pass !== '••••••••') upsert.run('smtp_pass', body.pass);
      if (body.from !== undefined) upsert.run('smtp_from', body.from);
      if (body.baseUrl !== undefined) upsert.run('smtp_base_url', body.baseUrl);

      // Reload config
      const reloadSmtpConfig = (k) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : null; };
      smtpConfig.host = reloadSmtpConfig('smtp_host') || '';
      smtpConfig.port = parseInt(reloadSmtpConfig('smtp_port'), 10) || 587;
      smtpConfig.user = reloadSmtpConfig('smtp_user') || '';
      smtpConfig.pass = reloadSmtpConfig('smtp_pass') || '';
      smtpConfig.from = reloadSmtpConfig('smtp_from') || 'noreply@net2app.com';
      smtpConfig.baseUrl = reloadSmtpConfig('smtp_base_url') || 'http://localhost:3000';
      rebuildTransporter();

      console.log('📧 SMTP settings updated');
      return json(res, 200, { success: true, message: 'SMTP settings saved and email service restarted.' });
    } catch (err) {
      return error(res, 500, `SMTP save error: ${err.message}`);
    }
  }

  // ── POST /api/admin/smtp/test — Send test email (admin only) ──
  if (pathname === '/api/admin/smtp/test' && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const body = await parseBody(req);
      const toEmail = body.email || smtpConfig.user;
      if (!toEmail) return error(res, 400, 'No email address to send to');

      if (!mailTransporter) {
        return error(res, 400, 'Email service not configured. Save SMTP settings first.');
      }

      await mailTransporter.sendMail({
        from: smtpConfig.from,
        to: toEmail,
        subject: 'Test Email from net2app.com',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #06b6d4;">✅ SMTP Configuration Working!</h2>
            <p>This is a test email from your net2app.com platform.</p>
            <p>If you received this, your email settings are configured correctly.</p>
            <p style="color: #999; font-size: 12px; margin-top: 30px;">Sent at ${new Date().toISOString()}</p>
          </div>
        `,
      });

      console.log(`📧 Test email sent to: ${toEmail}`);
      return json(res, 200, { success: true, message: `Test email sent to ${toEmail}` });
    } catch (err) {
      return error(res, 500, `Test email failed: ${err.message}`);
    }
  }

  // ── GET /api/admin/email-template — Get email template settings (admin only) ──
  if (pathname === '/api/admin/email-template' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    const type = url.searchParams.get('type') || 'verification';
    const template = getEmailTemplate(type);
    const defaults = DEFAULT_EMAIL_TEMPLATES[type] || DEFAULT_EMAIL_TEMPLATES.verification;
    // Also include shared global settings (brand, colors, logo, banner)
    const getSetting = (k, def) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : def; };
    const globals = {
      brandName: getSetting('email_brand_name', defaults.brandName),
      primaryColor: getSetting('email_primary_color', defaults.primaryColor),
      secondaryColor: getSetting('email_secondary_color', defaults.secondaryColor),
      logoUrl: getSetting('email_logo_url', defaults.logoUrl),
      bannerUrl: getSetting('email_banner_url', defaults.bannerUrl),
    };
    return json(res, 200, {
      success: true,
      template: { ...template, ...globals },
      defaults,
      types: EMAIL_TEMPLATE_TYPES,
      typeLabels: EMAIL_TEMPLATE_TYPE_LABELS,
    });
  }

  // ── PUT /api/admin/email-template — Save email template settings (admin only) ──
  if (pathname === '/api/admin/email-template' && method === 'PUT') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const body = await parseBody(req);
      const type = body.type || 'verification';
      const prefix = `email_${type}_`;
      const upsert = db.prepare("INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at");

      // Per-type fields
      const typeFields = [
        ['subject', `${prefix}subject`],
        ['heading', `${prefix}heading`],
        ['body', `${prefix}body`],
        ['buttonText', `${prefix}button_text`],
        ['footer', `${prefix}footer`],
      ];
      // Global shared fields (brand, colors, logo, banner apply to all types)
      const globalFields = [
        ['brandName', 'email_brand_name'],
        ['primaryColor', 'email_primary_color'],
        ['secondaryColor', 'email_secondary_color'],
        ['logoUrl', 'email_logo_url'],
        ['bannerUrl', 'email_banner_url'],
      ];

      for (const [bodyKey, dbKey] of [...typeFields, ...globalFields]) {
        if (body[bodyKey] !== undefined) upsert.run(dbKey, body[bodyKey]);
      }

      console.log(`📧 Email template updated: ${type}`);
      return json(res, 200, { success: true, message: `${EMAIL_TEMPLATE_TYPE_LABELS[type] || type} template saved.`, template: getEmailTemplate(type) });
    } catch (err) {
      return error(res, 500, `Email template save error: ${err.message}`);
    }
  }

  // ── POST /api/admin/email-template/preview — Preview rendered email (admin only) ──
  if (pathname === '/api/admin/email-template/preview' && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const body = await parseBody(req);
      const type = body.type || 'verification';
      const tmpl = { ...getEmailTemplate(type), ...body };
      const vars = { brand: tmpl.brandName, email: 'user@example.com', verifyUrl: `${smtpConfig.baseUrl}/verify-email?token=preview_token`, link: `${smtpConfig.baseUrl}/verify-email?token=preview_token` };

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
          ${bannerHtml(tmpl)}${logoHtml(tmpl)}
          <h2 style="color: ${tmpl.primaryColor};">${renderEmailTemplate(tmpl.heading, vars)}</h2>
          <p>${renderEmailTemplate(tmpl.body, vars)}</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="#" style="display: inline-block; padding: 12px 32px; background: linear-gradient(to right, ${tmpl.primaryColor}, ${tmpl.secondaryColor}); color: white; text-decoration: none; border-radius: 8px; font-weight: bold;">
              ${renderEmailTemplate(tmpl.buttonText, vars)}
            </a>
          </div>
          <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="color: ${tmpl.primaryColor}; font-size: 14px; word-break: break-all;">${vars.verifyUrl}</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">${renderEmailTemplate(tmpl.footer, vars)}</p>
        </div>
      `;

      return json(res, 200, { success: true, html, subject: renderEmailTemplate(tmpl.subject, vars) });
    } catch (err) {
      return error(res, 500, `Preview error: ${err.message}`);
    }
  }

  // ── POST /api/admin/email-template/send-preview — Send preview email to inbox (admin only) ──
  if (pathname === '/api/admin/email-template/send-preview' && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const body = await parseBody(req);
      if (!body.email) return error(res, 400, 'Recipient email is required');

      if (!mailTransporter) return error(res, 400, 'Email service not configured. Save SMTP settings first.');

      const type = body.type || 'verification';
      const tmpl = { ...getEmailTemplate(type), ...body };
      const vars = { brand: tmpl.brandName, email: body.email, verifyUrl: `${smtpConfig.baseUrl}/verify-email?token=preview_token`, link: `${smtpConfig.baseUrl}/verify-email?token=preview_token` };

      const subject = renderEmailTemplate(tmpl.subject, vars);
      const heading = renderEmailTemplate(tmpl.heading, vars);
      const bodyText = renderEmailTemplate(tmpl.body, vars);
      const buttonText = renderEmailTemplate(tmpl.buttonText, vars);
      const footerText = renderEmailTemplate(tmpl.footer, vars);

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
          ${bannerHtml(tmpl)}${logoHtml(tmpl)}
          <h2 style="color: ${tmpl.primaryColor};">${heading}</h2>
          <p>${bodyText}</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="#" style="display: inline-block; padding: 12px 32px; background: linear-gradient(to right, ${tmpl.primaryColor}, ${tmpl.secondaryColor}); color: white; text-decoration: none; border-radius: 8px; font-weight: bold;">
              ${buttonText}
            </a>
          </div>
          <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="color: ${tmpl.primaryColor}; font-size: 14px; word-break: break-all;">${vars.verifyUrl}</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">${footerText}</p>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0 15px;" />
          <p style="color: #aaa; font-size: 11px; text-align: center;">This is a preview email sent from the admin panel.</p>
        </div>
      `;

      await mailTransporter.sendMail({ from: smtpConfig.from, to: body.email, subject: `[Preview] ${subject}`, html });
      logEmail(`${type}_preview`, body.email, subject, 'sent');
      console.log(`📧 Preview email sent to: ${body.email}`);

      return json(res, 200, { success: true, message: `Preview email sent to ${body.email}` });
    } catch (err) {
      return error(res, 500, `Send preview error: ${err.message}`);
    }
  }

  // ── GET /api/admin/email-logs — List email logs (admin only) ──
  if (pathname === '/api/admin/email-logs' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10), 200);
      const offset = parseInt(url.searchParams.get('offset') || '0', 10);
      const typeFilter = url.searchParams.get('type');
      const statusFilter = url.searchParams.get('status');
      const search = url.searchParams.get('q');

      let query = 'SELECT * FROM email_logs';
      const conditions = [];
      const params = [];

      if (typeFilter) { conditions.push('template_type = ?'); params.push(typeFilter); }
      if (statusFilter) { conditions.push('status = ?'); params.push(statusFilter); }
      if (search) { conditions.push('(to_email LIKE ? OR subject LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }

      if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');

      const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
      const totalRow = db.prepare(countQuery).get(...params);

      query += ' ORDER BY sent_at DESC LIMIT ? OFFSET ?';
      const logs = db.prepare(query).all(...params, limit, offset);

      return json(res, 200, { success: true, logs, total: totalRow?.total || 0, limit, offset });
    } catch (err) {
      return error(res, 500, `Email logs error: ${err.message}`);
    }
  }

  // ────────────────────────────────────────────────────────────────
  //  PAYMENT CONFIG ENDPOINTS (admin)
  // ────────────────────────────────────────────────────────────────

  // ── GET /api/admin/payment-config — Get payment settings (admin only) ──
  if (pathname === '/api/admin/payment-config' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    const getSetting = (k, def) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : def; };

    return json(res, 200, {
      success: true,
      payment: {
        stripePublishableKey: getSetting('stripe_publishable_key', ''),
        stripeSecretKey: getSetting('stripe_secret_key', '') ? '••••••••' : '',
        stripeWebhookSecret: getSetting('stripe_webhook_secret', '') ? '••••••••' : '',
        usdtWalletAddress: getSetting('usdt_wallet_address', 'TRn9FNxxYUCwLv7WYvnsxwyicbxx6tTH4R'),
        usdtNetwork: getSetting('usdt_network', 'TRC20'),
        smsDeployUrl: getSetting('sms_deploy_url', ''),
        vosDeployUrl: getSetting('vos_deploy_url', ''),
        vpnServerIp: getSetting('vpn_server_ip', '51.161.45.126'),
        vpnWireguardPort: getSetting('vpn_wireguard_port', '51820'),
      },
    });
  }

  // ── PUT /api/admin/payment-config — Save payment settings (admin only) ──
  if (pathname === '/api/admin/payment-config' && method === 'PUT') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const body = await parseBody(req);

      // Verify super admin password for sensitive payment settings
      const adminPassword = body.adminPassword;
      if (!adminPassword) {
        return error(res, 400, 'Super admin password is required to change payment settings.');
      }

      // Get the super admin user from DB and verify password
      const adminRow = db.prepare('SELECT * FROM users WHERE role = ?').get('super_admin');
      if (!adminRow) {
        return error(res, 500, 'Super admin user not found.');
      }

      // Check against hardcoded admin password AND DB password
      const passwordMatch = adminPassword === ADMIN_PASSWORD || sha256(adminPassword) === adminRow.password;
      if (!passwordMatch) {
        console.log('❌ Payment config save rejected: incorrect super admin password');
        return error(res, 403, 'Incorrect super admin password. Payment settings not saved.');
      }

      const upsert = db.prepare("INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at");

      const fields = [
        ['stripePublishableKey', 'stripe_publishable_key'],
        ['stripeSecretKey', 'stripe_secret_key'],
        ['stripeWebhookSecret', 'stripe_webhook_secret'],
        ['usdtWalletAddress', 'usdt_wallet_address'],
        ['usdtNetwork', 'usdt_network'],
        ['smsDeployUrl', 'sms_deploy_url'],
        ['vosDeployUrl', 'vos_deploy_url'],
        ['vpnServerIp', 'vpn_server_ip'],
        ['vpnWireguardPort', 'vpn_wireguard_port'],
      ];

      for (const [bodyKey, dbKey] of fields) {
        if (body[bodyKey] !== undefined && body[bodyKey] !== '••••••••') {
          upsert.run(dbKey, body[bodyKey]);
        }
      }

      console.log('💳 Payment config updated (password verified)');
      return json(res, 200, { success: true, message: 'Payment settings saved.' });
    } catch (err) {
      return error(res, 500, `Payment config save error: ${err.message}`);
    }
  }

  // ── GET /api/payment-config — Public payment settings (for client billing) ──
  if (pathname === '/api/payment-config' && method === 'GET') {
    const getSetting = (k, def) => { const r = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(k); return r ? r.value : def; };
    return json(res, 200, {
      success: true,
      payment: {
        stripePublishableKey: getSetting('stripe_publishable_key', ''),
        usdtWalletAddress: getSetting('usdt_wallet_address', 'TRn9FNxxYUCwLv7WYvnsxwyicbxx6tTH4R'),
        usdtNetwork: getSetting('usdt_network', 'TRC20'),
        vpnServerIp: getSetting('vpn_server_ip', '51.161.45.126'),
        vpnWireguardPort: getSetting('vpn_wireguard_port', '51820'),
      },
    });
  }

  // ────────────────────────────────────────────────────────────────
  //  PROMOTIONS ENDPOINTS
  // ────────────────────────────────────────────────────────────────

  // ── GET /api/admin/promotions — List all promotions (admin only) ──
  if (pathname === '/api/admin/promotions' && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const promos = db.prepare('SELECT * FROM promotions ORDER BY service, volume').all();
      return json(res, 200, { success: true, promotions: promos });
    } catch (err) {
      return error(res, 500, `Promotions fetch error: ${err.message}`);
    }
  }

  // ── POST /api/admin/promotions — Create a new promotion (admin only) ──
  if (pathname === '/api/admin/promotions' && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const body = await parseBody(req);
      if (!body.name || !body.service || !body.volume || !body.label) {
        return error(res, 400, 'Missing required fields: name, service, volume, label');
      }
      if (typeof body.price !== 'number' || body.price < 0) {
        return error(res, 400, 'Valid price is required');
      }

      const id = 'promo-' + crypto.randomUUID().slice(0, 8);
      const now = new Date().toISOString();
      db.prepare(
        'INSERT INTO promotions (id, name, service, volume, label, price, max_uses, current_uses, active, starts_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(id, body.name, body.service, body.volume, body.label, body.price, body.maxUses || 0, 0, body.active !== undefined ? (body.active ? 1 : 0) : 1, body.startsAt || null, body.expiresAt || null, now, now);

      const promo = db.prepare('SELECT * FROM promotions WHERE id = ?').get(id);
      console.log(`🎯 Promotion created: ${body.name} (${id}) — ${body.service}/${body.volume} @ $${body.price}`);
      return json(res, 201, { success: true, promotion: promo });
    } catch (err) {
      return error(res, 500, `Promotion create error: ${err.message}`);
    }
  }

  // ── PUT /api/admin/promotions/:id — Update a promotion (admin only) ──
  const promoUpdateMatch = pathname.match(/^\/api\/admin\/promotions\/(.+)$/);
  if (promoUpdateMatch && method === 'PUT') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const promoId = promoUpdateMatch[1];
      const existing = db.prepare('SELECT * FROM promotions WHERE id = ?').get(promoId);
      if (!existing) return error(res, 404, 'Promotion not found');

      const body = await parseBody(req);
      const fields = [];
      const params = [];

      const updatable = ['name', 'service', 'volume', 'label', 'price', 'max_uses', 'starts_at', 'expires_at'];
      for (const field of updatable) {
        if (body[field] !== undefined) {
          fields.push(`${field} = ?`);
          params.push(body[field]);
        }
      }
      if (body.active !== undefined) {
        fields.push('active = ?');
        params.push(body.active ? 1 : 0);
      }
      fields.push("updated_at = datetime('now')");

      if (fields.length === 0) return error(res, 400, 'No fields to update');

      params.push(promoId);
      db.prepare(`UPDATE promotions SET ${fields.join(', ')} WHERE id = ?`).run(...params);

      const promo = db.prepare('SELECT * FROM promotions WHERE id = ?').get(promoId);
      console.log(`🎯 Promotion updated: ${promo.name} (${promoId})`);
      return json(res, 200, { success: true, promotion: promo });
    } catch (err) {
      return error(res, 500, `Promotion update error: ${err.message}`);
    }
  }

  // ── DELETE /api/admin/promotions/:id — Delete a promotion (admin only) ──
  const promoDeleteMatch = pathname.match(/^\/api\/admin\/promotions\/(.+)$/);
  if (promoDeleteMatch && method === 'DELETE') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const promoId = promoDeleteMatch[1];
      const existing = db.prepare('SELECT * FROM promotions WHERE id = ?').get(promoId);
      if (!existing) return error(res, 404, 'Promotion not found');

      db.prepare('DELETE FROM promotions WHERE id = ?').run(promoId);
      console.log(`🎯 Promotion deleted: ${existing.name} (${promoId})`);
      return json(res, 200, { success: true, message: 'Promotion deleted' });
    } catch (err) {
      return error(res, 500, `Promotion delete error: ${err.message}`);
    }
  }

  // ── GET /api/promotions — Public active promotions (no auth required) ──
  if (pathname === '/api/promotions' && method === 'GET') {
    try {
      const now = new Date().toISOString();
      const promos = db.prepare(
        "SELECT * FROM promotions WHERE active = 1 AND (expires_at IS NULL OR expires_at > ?) AND (max_uses = 0 OR current_uses < max_uses) ORDER BY service, volume"
      ).all(now);
      return json(res, 200, { success: true, promotions: promos });
    } catch (err) {
      return error(res, 500, `Promotions fetch error: ${err.message}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  TENANT PROMOTIONS ENDPOINTS
  // ═══════════════════════════════════════════════════════════════════════

  // ── GET /api/admin/tenants/:id/promotions — Get promotions assigned to a tenant ──
  const tenantPromosGetMatch = pathname.match(/^\/api\/admin\/tenants\/([^/]+)\/promotions$/);
  if (tenantPromosGetMatch && method === 'GET') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const tenantId = tenantPromosGetMatch[1];
      const assigned = db.prepare(
        `SELECT tp.*, p.name as promo_name, p.service, p.volume, p.label, p.price, p.max_uses, p.current_uses, p.active as promo_active
         FROM tenant_promotions tp
         JOIN promotions p ON tp.promotion_id = p.id
         WHERE tp.tenant_id = ?
         ORDER BY p.service, p.volume`
      ).all(tenantId);
      return json(res, 200, { success: true, promotions: assigned });
    } catch (err) {
      return error(res, 500, `Tenant promotions fetch error: ${err.message}`);
    }
  }

  // ── POST /api/admin/tenants/:id/promotions — Assign a promotion to a tenant ──
  const tenantPromosPostMatch = pathname.match(/^\/api\/admin\/tenants\/([^/]+)\/promotions$/);
  if (tenantPromosPostMatch && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const tenantId = tenantPromosPostMatch[1];
      const body = await parseBody(req);
      if (!body.promotionId) {
        return error(res, 400, 'promotionId is required');
      }

      // Verify the promotion exists
      const promo = db.prepare('SELECT * FROM promotions WHERE id = ?').get(body.promotionId);
      if (!promo) return error(res, 404, 'Promotion not found');

      // Check if already assigned
      const existing = db.prepare('SELECT id FROM tenant_promotions WHERE tenant_id = ? AND promotion_id = ?').get(tenantId, body.promotionId);
      if (existing) {
        return error(res, 409, 'This promotion is already assigned to this tenant');
      }

      const id = 'tp-' + crypto.randomUUID().slice(0, 8);
      db.prepare(
        'INSERT INTO tenant_promotions (id, tenant_id, promotion_id, assigned_by, created_at, updated_at) VALUES (?, ?, ?, ?, datetime(\'now\'), datetime(\'now\'))'
      ).run(id, tenantId, body.promotionId, payload.id);

      const assigned = db.prepare(
        `SELECT tp.*, p.name as promo_name, p.service, p.volume, p.label, p.price, p.max_uses, p.current_uses, p.active as promo_active
         FROM tenant_promotions tp
         JOIN promotions p ON tp.promotion_id = p.id
         WHERE tp.id = ?`
      ).get(id);

      console.log(`🎯 Promotion ${promo.name} assigned to tenant ${tenantId}`);
      return json(res, 201, { success: true, promotion: assigned });
    } catch (err) {
      return error(res, 500, `Tenant promotion assign error: ${err.message}`);
    }
  }

  // ── DELETE /api/admin/tenants/:tenantId/promotions/:promoId — Remove a promotion from a tenant ──
  const tenantPromosDeleteMatch = pathname.match(/^\/api\/admin\/tenants\/([^/]+)\/promotions\/([^/]+)$/);
  if (tenantPromosDeleteMatch && method === 'DELETE') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');
    if (payload.role !== 'super_admin') return error(res, 403, 'Admin access required');

    try {
      const tenantId = tenantPromosDeleteMatch[1];
      const promotionId = tenantPromosDeleteMatch[2];

      const existing = db.prepare('SELECT * FROM tenant_promotions WHERE tenant_id = ? AND promotion_id = ?').get(tenantId, promotionId);
      if (!existing) return error(res, 404, 'Assignment not found');

      db.prepare('DELETE FROM tenant_promotions WHERE tenant_id = ? AND promotion_id = ?').run(tenantId, promotionId);

      console.log(`🎯 Promotion ${promotionId} removed from tenant ${tenantId}`);
      return json(res, 200, { success: true, message: 'Promotion removed from tenant' });
    } catch (err) {
      return error(res, 500, `Tenant promotion remove error: ${err.message}`);
    }
  }

  // ── GET /api/tenant-promotions/:tenantId — Public: get active promotions for a tenant (no auth required) ──
  const tenantPromosPublicMatch = pathname.match(/^\/api\/tenant-promotions\/([^/]+)$/);
  if (tenantPromosPublicMatch && method === 'GET') {
    try {
      const tenantId = tenantPromosPublicMatch[1];
      const now = new Date().toISOString();
      const promos = db.prepare(
        `SELECT p.id, p.name, p.service, p.volume, p.label, p.price, p.max_uses, p.current_uses, p.starts_at, p.expires_at
         FROM tenant_promotions tp
         JOIN promotions p ON tp.promotion_id = p.id
         WHERE tp.tenant_id = ?
           AND p.active = 1
           AND (p.expires_at IS NULL OR p.expires_at > ?)
           AND (p.max_uses = 0 OR p.current_uses < p.max_uses)`
      ).all(tenantId, now);
      return json(res, 200, { success: true, promotions: promos });
    } catch (err) {
      return error(res, 500, `Tenant promotions fetch error: ${err.message}`);
    }
  }

  // ── POST /api/orders/:id/confirm-email — Send order confirmation email ──
  const confirmEmailMatch = pathname.match(/^\/api\/orders\/(.+)\/confirm-email$/);
  if (confirmEmailMatch && method === 'POST') {
    const payload = authenticate(req);
    if (!payload) return error(res, 401, 'Authentication required');

    try {
      const orderId = confirmEmailMatch[1];
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      if (!order) return error(res, 404, 'Order not found');
      if (order.user_id !== payload.id && payload.role !== 'super_admin') return error(res, 403, 'Access denied');

      const userEmail = order.user_email;
      const parsedConfig = JSON.parse(order.config || '{}');
      const configSummary = Object.entries(parsedConfig).filter(([, v]) => v !== false && v !== '').map(([k, v]) => `${k}: ${v}`).join(', ');

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #06b6d4;">📦 Order Confirmed!</h2>
          <p>Hi ${order.user_email},</p>
          <p>Your order has been placed successfully. Our team will provision your server within <strong>24 hours</strong>.</p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 20px 0;">
            <table style="width: 100%; font-size: 14px;">
              <tr><td style="padding: 6px 0; color: #64748b;">Order ID</td><td style="padding: 6px 0; font-weight: 600; font-family: monospace;">${order.id}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Service</td><td style="padding: 6px 0; font-weight: 600;">${order.service_name}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Config</td><td style="padding: 6px 0;">${configSummary}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Monthly</td><td style="padding: 6px 0; font-weight: 600; color: #10b981;">$${order.monthly_price.toFixed(2)}/mo</td></tr>
              ${order.setup_price > 0 ? `<tr><td style="padding: 6px 0; color: #64748b;">Setup Fee</td><td style="padding: 6px 0; font-weight: 600; color: #f59e0b;">$${order.setup_price.toFixed(2)}</td></tr>` : ''}
              <tr><td style="padding: 6px 0; color: #64748b;">Status</td><td style="padding: 6px 0; color: #10b981; font-weight: 600;">${order.provisioning_status === 'pending' ? '⏳ Pending Provisioning' : '✅ Active'}</td></tr>
            </table>
          </div>
          <p style="color: #64748b; font-size: 14px;">You can track your order status in the <a href="${smtpConfig.baseUrl}/portal/orders" style="color: #06b6d4;">Orders page</a>.</p>
          <p style="color: #94a3b8; font-size: 12px; margin-top: 30px;">net2app.com — Powered by Tri Angle Trade Centre FZE LLC</p>
        </div>
      `;

      if (mailTransporter) {
        const subject = `Order Confirmed — ${order.service_name} (${order.id})`;
        await mailTransporter.sendMail({ from: smtpConfig.from, to: userEmail, subject, html });
        logEmail('order_confirmation', userEmail, subject, 'sent');
        console.log(`📧 Order confirmation email sent to: ${userEmail}`);
        return json(res, 200, { success: true, message: 'Confirmation email sent.' });
      } else {
        console.log(`📧 Order confirmation email (no SMTP): ${userEmail} — Order ${order.id}`);
        return json(res, 200, { success: true, message: 'Email service not configured. Order confirmed locally.' });
      }
    } catch (err) {
      return error(res, 500, `Confirmation email error: ${err.message}`);
    }
  }

  // ── 404
  error(res, 404, `Not found: ${method} ${pathname}`);
}

// ── Start ──────────────────────────────────────────────────────────
function start() {
  initDb();

  const server = http.createServer(handleRequest);
  server.listen(PORT, HOST, () => {
    console.log(`
╔════════════════════════════════════════════════════════╗
║              net2app.com Auth API Server              ║
║       Listening on http://${HOST}:${PORT}                        ║
║       ✅ Database: ${DB_PATH.substring(DB_PATH.length - 30).padEnd(39)}║
║       ${GOOGLE_CLIENT_ID ? '✅ Google OAuth enabled' : '⚠️  Google OAuth disabled (set GOOGLE_CLIENT_ID)'}${''.padEnd(GOOGLE_CLIENT_ID ? 16 : 0)}║
╚════════════════════════════════════════════════════════╝
`);
  });

  const shutdown = () => {
    console.log('\nShutting down...');
    if (db) { try { db.close(); } catch {} }
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
