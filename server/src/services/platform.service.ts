/**
 * Platform Settings & Integrations Service — Quicky LMS
 *
 * Security guarantees:
 *  - Secret API keys, client secrets, webhook secrets, SMTP passwords, and refresh
 *    tokens are NEVER returned in any API response.
 *  - Optional admin-supplied credentials are encrypted with AES-256-GCM before DB storage.
 *  - Connection status is strictly derived from real credentials — never simulated as
 *    connected when credentials are missing.
 */

import crypto from 'crypto';
import prisma from '../config/database';
import { env } from '../config/env';

export type IntegrationProvider =
  | 'GOOGLE_OAUTH'
  | 'GOOGLE_DRIVE'
  | 'GOOGLE_CALENDAR'
  | 'YOUTUBE'
  | 'ZOOM'
  | 'RAZORPAY'
  | 'GEMINI'
  | 'EMAIL_OTP';

export type ConnectionStatus =
  | 'CONNECTED'
  | 'PARTIALLY_CONFIGURED'
  | 'NOT_CONFIGURED'
  | 'DISCONNECTED';

export interface IntegrationStatusDTO {
  provider: IntegrationProvider;
  name: string;
  category: string;
  connectionStatus: ConnectionStatus;
  configured: boolean;
  isEnabled: boolean;
  accountInfo: string | null;
  capabilities: string[];
  missingConfig: string[];
  credentialFields: { key: string; label: string; isSecret: boolean; placeholder: string }[];
  supportsDisconnect: boolean;
  supportsReconnect: boolean;
  lastVerifiedAt: string | null;
}

// ─── Encryption helpers (AES-256-GCM) ─────────────────────────────────────────

function deriveKey(): Buffer {
  return crypto.createHash('sha256').update(env.jwt.secret || 'fallback-dev-secret').digest();
}

function encryptJson(obj: Record<string, string>): string {
  const key = deriveKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(obj);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('hex'),
  });
}

function decryptJson(payload?: string | null): Record<string, string> {
  if (!payload) return {};
  try {
    const parsed = JSON.parse(payload);
    const key = deriveKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(parsed.data, 'hex')),
      decipher.final(),
    ]);
    return JSON.parse(dec.toString('utf8'));
  } catch {
    return {};
  }
}

function isRealValue(val: string | undefined | null, placeholders: string[] = []): boolean {
  const v = (val || '').trim();
  if (!v) return false;
  if (v.startsWith('your_')) return false;
  return !placeholders.includes(v);
}

function maskPublicId(val?: string | null): string | null {
  const v = (val || '').trim();
  if (!v) return null;
  if (v.length <= 8) return 'Configured';
  return `${v.slice(0, 6)}••••${v.slice(-4)}`;
}

// ─── Provider Evaluation ─────────────────────────────────────────────────────

interface ProviderMeta {
  provider: IntegrationProvider;
  name: string;
  category: string;
  capabilities: string[];
  supportsDisconnect: boolean;
  supportsReconnect: boolean;
  credentialFields: { key: string; label: string; isSecret: boolean; placeholder: string }[];
  evaluate: (stored: Record<string, string>) => {
    missing: string[];
    accountInfo: string | null;
    totalRequired: number;
  };
}

const PROVIDERS: ProviderMeta[] = [
  {
    provider: 'GOOGLE_OAUTH',
    name: 'Google OAuth 2.0',
    category: 'Authentication',
    capabilities: [
      'Student & Admin Sign-In with Google',
      'Verified email identity mapping',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'clientId', label: 'Google Client ID', isSecret: false, placeholder: '12345.apps.googleusercontent.com' },
      { key: 'clientSecret', label: 'Google Client Secret', isSecret: true, placeholder: 'GOCSPX-...' },
      { key: 'callbackUrl', label: 'OAuth Callback URL', isSecret: false, placeholder: 'http://localhost:5000/api/auth/google/callback' },
    ],
    evaluate: (stored) => {
      const clientId = stored.clientId || env.google.clientId;
      const clientSecret = stored.clientSecret || env.google.clientSecret;
      const callbackUrl = stored.callbackUrl || env.google.callbackUrl;
      const missing: string[] = [];
      if (!isRealValue(clientId)) missing.push('GOOGLE_CLIENT_ID');
      if (!isRealValue(clientSecret)) missing.push('GOOGLE_CLIENT_SECRET');
      if (!isRealValue(callbackUrl)) missing.push('GOOGLE_CALLBACK_URL');
      return {
        missing,
        totalRequired: 3,
        accountInfo: missing.length === 0 ? `Client ID: ${maskPublicId(clientId)}` : null,
      };
    },
  },
  {
    provider: 'GOOGLE_DRIVE',
    name: 'Google Drive API',
    category: 'Study Materials',
    capabilities: [
      'Register Drive files & folders into modules',
      'Verify file metadata & access permissions',
      'Deduplicate existing Drive file references',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'clientId', label: 'Google Client ID', isSecret: false, placeholder: '12345.apps.googleusercontent.com' },
      { key: 'clientSecret', label: 'Google Client Secret', isSecret: true, placeholder: 'GOCSPX-...' },
      { key: 'apiKey', label: 'Google Drive API Key', isSecret: true, placeholder: 'AIza...' },
    ],
    evaluate: (stored) => {
      const clientId = stored.clientId || env.google.clientId;
      const clientSecret = stored.clientSecret || env.google.clientSecret;
      const apiKey = stored.apiKey || process.env.GOOGLE_DRIVE_API_KEY;
      const missing: string[] = [];
      if (!isRealValue(clientId)) missing.push('GOOGLE_CLIENT_ID');
      if (!isRealValue(clientSecret)) missing.push('GOOGLE_CLIENT_SECRET');
      if (!isRealValue(apiKey)) missing.push('GOOGLE_DRIVE_API_KEY');
      return {
        missing,
        totalRequired: 3,
        accountInfo: isRealValue(clientId) ? `OAuth Client: ${maskPublicId(clientId)}` : null,
      };
    },
  },
  {
    provider: 'GOOGLE_CALENDAR',
    name: 'Google Calendar API',
    category: 'Scheduling',
    capabilities: [
      'Sync published live classes to administrator calendar',
      'Store external calendar event IDs & links',
      'Generate student Add-to-Calendar links',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'apiKey', label: 'Google Calendar API Key', isSecret: true, placeholder: 'AIza...' },
      { key: 'calendarId', label: 'Target Calendar ID', isSecret: false, placeholder: 'primary' },
    ],
    evaluate: (stored) => {
      const apiKey = stored.apiKey || process.env.GOOGLE_CALENDAR_API_KEY;
      const clientId = stored.clientId || env.google.clientId;
      const calId = stored.calendarId || 'primary';
      const missing: string[] = [];
      if (!isRealValue(apiKey)) missing.push('GOOGLE_CALENDAR_API_KEY');
      if (!isRealValue(clientId)) missing.push('GOOGLE_CLIENT_ID');
      return {
        missing,
        totalRequired: 2,
        accountInfo: missing.length === 0 ? `Calendar: ${calId}` : null,
      };
    },
  },
  {
    provider: 'YOUTUBE',
    name: 'YouTube (Unlisted Lectures)',
    category: 'Video Delivery',
    capabilities: [
      'Embed unlisted YouTube lecture streams inside authorized classrooms',
      'Fetch video metadata & duration via YouTube Data API v3',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'apiKey', label: 'YouTube Data API v3 Key', isSecret: true, placeholder: 'AIza...' },
      { key: 'channelLabel', label: 'Channel Handle / Name', isSecret: false, placeholder: '@QuickyAcademy' },
    ],
    evaluate: (stored) => {
      const apiKey = stored.apiKey || process.env.YOUTUBE_API_KEY;
      const channel = stored.channelLabel || process.env.YOUTUBE_CHANNEL_NAME;
      const missing: string[] = [];
      if (!isRealValue(apiKey)) missing.push('YOUTUBE_API_KEY');
      return {
        missing,
        totalRequired: 1,
        accountInfo: missing.length === 0 ? (channel || `API Key: ${maskPublicId(apiKey)}`) : null,
      };
    },
  },
  {
    provider: 'ZOOM',
    name: 'Zoom Video Communications',
    category: 'Live Classes',
    capabilities: [
      'Create Zoom meetings via Server-to-Server OAuth',
      'Sync participant attendance reports & webhooks',
      'Attach cloud recording links to past sessions',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'accountId', label: 'Zoom Account ID', isSecret: false, placeholder: 'Zoom Server-to-Server Account ID' },
      { key: 'clientId', label: 'Zoom Client ID', isSecret: false, placeholder: 'Zoom App Client ID' },
      { key: 'clientSecret', label: 'Zoom Client Secret', isSecret: true, placeholder: 'Zoom App Client Secret' },
    ],
    evaluate: (stored) => {
      const accountId = stored.accountId || process.env.ZOOM_ACCOUNT_ID;
      const clientId = stored.clientId || env.zoom.clientId;
      const clientSecret = stored.clientSecret || env.zoom.clientSecret;
      const missing: string[] = [];
      if (!isRealValue(accountId)) missing.push('ZOOM_ACCOUNT_ID');
      if (!isRealValue(clientId)) missing.push('ZOOM_CLIENT_ID');
      if (!isRealValue(clientSecret)) missing.push('ZOOM_CLIENT_SECRET');
      return {
        missing,
        totalRequired: 3,
        accountInfo: missing.length === 0 ? `Account: ${maskPublicId(accountId)}` : null,
      };
    },
  },
  {
    provider: 'RAZORPAY',
    name: 'Razorpay Payment Gateway',
    category: 'Payments & Billing',
    capabilities: [
      'Create Razorpay checkout orders',
      'Server-side HMAC-SHA256 payment verification',
      'Idempotent webhook & refund processing',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'keyId', label: 'Razorpay Key ID', isSecret: false, placeholder: 'rzp_live_... or rzp_test_...' },
      { key: 'keySecret', label: 'Razorpay Key Secret', isSecret: true, placeholder: 'Razorpay Key Secret' },
      { key: 'webhookSecret', label: 'Razorpay Webhook Secret', isSecret: true, placeholder: 'Webhook Secret' },
    ],
    evaluate: (stored) => {
      const keyId = stored.keyId || env.razorpay.keyId;
      const keySecret = stored.keySecret || env.razorpay.keySecret;
      const webhookSecret = stored.webhookSecret || env.razorpay.webhookSecret;
      const missing: string[] = [];
      if (!isRealValue(keyId)) missing.push('RAZORPAY_KEY_ID');
      if (!isRealValue(keySecret)) missing.push('RAZORPAY_KEY_SECRET');
      if (!isRealValue(webhookSecret)) missing.push('RAZORPAY_WEBHOOK_SECRET');
      return {
        missing,
        totalRequired: 3,
        accountInfo: isRealValue(keyId) ? `Key ID: ${maskPublicId(keyId)}` : null,
      };
    },
  },
  {
    provider: 'GEMINI',
    name: 'Google Gemini AI',
    category: 'AI Assistance',
    capabilities: [
      'General Platform Assistant (Registration, Payments, FAQs)',
      'Isolated Internship Classroom Assistant',
      'Safe fallback & support ticket escalation',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'apiKey', label: 'Gemini API Key', isSecret: true, placeholder: 'AIza...' },
      { key: 'defaultModel', label: 'Default Model', isSecret: false, placeholder: 'gemini-1.5-flash' },
    ],
    evaluate: (stored) => {
      const apiKey = stored.apiKey || env.gemini.apiKey;
      const model = stored.defaultModel || 'gemini-1.5-flash';
      const missing: string[] = [];
      if (!isRealValue(apiKey)) missing.push('GEMINI_API_KEY');
      return {
        missing,
        totalRequired: 1,
        accountInfo: missing.length === 0 ? `Model: ${model} • Key: ${maskPublicId(apiKey)}` : null,
      };
    },
  },
  {
    provider: 'EMAIL_OTP',
    name: 'Email / OTP Provider (SMTP)',
    category: 'Messaging & Auth',
    capabilities: [
      'Registration & Password Reset OTP emails',
      'Certificate publication emails',
      'Platform & support ticket notification emails',
    ],
    supportsDisconnect: true,
    supportsReconnect: true,
    credentialFields: [
      { key: 'host', label: 'SMTP Host', isSecret: false, placeholder: 'smtp.gmail.com' },
      { key: 'port', label: 'SMTP Port', isSecret: false, placeholder: '587' },
      { key: 'user', label: 'SMTP Username / Email', isSecret: false, placeholder: 'noreply@techx-learning.com' },
      { key: 'pass', label: 'SMTP App Password', isSecret: true, placeholder: 'App password' },
    ],
    evaluate: (stored) => {
      const host = stored.host || env.smtp.host;
      const user = stored.user || env.smtp.user;
      const pass = stored.pass || env.smtp.pass;
      const missing: string[] = [];
      if (!isRealValue(host)) missing.push('SMTP_HOST');
      if (!isRealValue(user, ['your_email@gmail.com'])) missing.push('SMTP_USER');
      if (!isRealValue(pass, ['your_app_password'])) missing.push('SMTP_PASS');
      return {
        missing,
        totalRequired: 3,
        accountInfo: isRealValue(user, ['your_email@gmail.com']) ? `${host || 'SMTP'} (${user})` : null,
      };
    },
  },
];

// ─── Public API ──────────────────────────────────────────────────────────────

export async function getAllIntegrationsStatus(): Promise<IntegrationStatusDTO[]> {
  const rows = await prisma.integrationConfig.findMany().catch(() => []);
  const byProvider = new Map(rows.map((r) => [r.provider, r]));

  return PROVIDERS.map((meta) => {
    const row = byProvider.get(meta.provider);
    const stored = decryptJson(row?.encryptedCredentials);
    const { missing, accountInfo, totalRequired } = meta.evaluate(stored);

    let connectionStatus: ConnectionStatus;
    if (row && !row.isEnabled) {
      connectionStatus = 'DISCONNECTED';
    } else if (missing.length === 0) {
      connectionStatus = 'CONNECTED';
    } else if (missing.length < totalRequired) {
      connectionStatus = 'PARTIALLY_CONFIGURED';
    } else {
      connectionStatus = 'NOT_CONFIGURED';
    }

    return {
      provider: meta.provider,
      name: meta.name,
      category: meta.category,
      connectionStatus,
      configured: missing.length === 0,
      isEnabled: row ? row.isEnabled : true,
      accountInfo: row?.accountLabel || accountInfo,
      capabilities: meta.capabilities,
      missingConfig: missing,
      credentialFields: meta.credentialFields,
      supportsDisconnect: meta.supportsDisconnect,
      supportsReconnect: meta.supportsReconnect,
      lastVerifiedAt: row?.lastVerifiedAt ? row.lastVerifiedAt.toISOString() : null,
    };
  });
}

export async function saveIntegrationCredentials(params: {
  provider: IntegrationProvider;
  credentials: Record<string, string>;
  adminId: string;
}) {
  const meta = PROVIDERS.find((p) => p.provider === params.provider);
  if (!meta) throw new Error('Unsupported integration provider.');

  const existing = await prisma.integrationConfig.findUnique({ where: { provider: params.provider } });
  const prevCreds = decryptJson(existing?.encryptedCredentials);

  // Merge only non-empty fields so admins can update a single field without wiping others
  const merged: Record<string, string> = { ...prevCreds };
  for (const field of meta.credentialFields) {
    const incoming = params.credentials[field.key];
    if (typeof incoming === 'string' && incoming.trim().length > 0) {
      merged[field.key] = incoming.trim();
    }
  }

  const evalResult = meta.evaluate(merged);
  const encryptedCredentials = encryptJson(merged);

  await prisma.integrationConfig.upsert({
    where: { provider: params.provider },
    update: {
      encryptedCredentials,
      accountLabel: evalResult.accountInfo,
      isEnabled: true,
      disconnectedAt: null,
      lastVerifiedAt: evalResult.missing.length === 0 ? new Date() : null,
      updatedBy: params.adminId,
    },
    create: {
      provider: params.provider,
      encryptedCredentials,
      accountLabel: evalResult.accountInfo,
      isEnabled: true,
      lastVerifiedAt: evalResult.missing.length === 0 ? new Date() : null,
      updatedBy: params.adminId,
    },
  });

  const all = await getAllIntegrationsStatus();
  return all.find((i) => i.provider === params.provider)!;
}

export async function setIntegrationConnectionState(params: {
  provider: IntegrationProvider;
  enabled: boolean;
  adminId: string;
}) {
  const meta = PROVIDERS.find((p) => p.provider === params.provider);
  if (!meta) throw new Error('Unsupported integration provider.');

  await prisma.integrationConfig.upsert({
    where: { provider: params.provider },
    update: {
      isEnabled: params.enabled,
      disconnectedAt: params.enabled ? null : new Date(),
      updatedBy: params.adminId,
    },
    create: {
      provider: params.provider,
      isEnabled: params.enabled,
      disconnectedAt: params.enabled ? null : new Date(),
      updatedBy: params.adminId,
    },
  });

  const all = await getAllIntegrationsStatus();
  return all.find((i) => i.provider === params.provider)!;
}

// ─── Platform Settings ───────────────────────────────────────────────────────

export async function getOrCreatePlatformSettings() {
  return prisma.platformSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  });
}

export async function updatePlatformSettings(data: Record<string, any>, adminId: string) {
  await getOrCreatePlatformSettings();
  return prisma.platformSettings.update({
    where: { id: 'default' },
    data: {
      ...data,
      updatedBy: adminId,
    },
  });
}
