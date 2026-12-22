import api from '../lib/api';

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

export interface IntegrationStatusItem {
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

export interface PlatformSettingsRecord {
  id: string;
  brandName: string;
  brandTagline: string;
  primaryColor: string;
  supportEmail: string;
  admissionsEmail: string;
  supportPhone: string;
  websiteUrl: string;
  address: string;
  defaultTimezone: string;
  enableEmailNotifications: boolean;
  enableInAppNotifications: boolean;
  notifyOnRegistration: boolean;
  notifyOnEnrollment: boolean;
  notifyOnPayment: boolean;
  notifyOnClassroomUpdates: boolean;
  notifyOnCertificates: boolean;
  notifyOnTicketReply: boolean;
  allowSelfRegistration: boolean;
  requireEmailOtpVerification: boolean;
  allowFreeEnrollments: boolean;
  defaultCurrency: 'INR' | 'USD';
  maintenanceMode: boolean;
  maxAssignmentFileMb: number;
  maxCertificateFileMb: number;
  maxSupportAttachmentMb: number;
  maxKnowledgeDocMb: number;
  supportSlaHours: number;
  allowSupportAttachments: boolean;
  autoCreateTicketFromAi: boolean;
  supportNotice: string | null;
}

export const platformService = {
  getIntegrations: async (): Promise<IntegrationStatusItem[]> => {
    const res = await api.get('/platform/admin/integrations');
    return res.data.data;
  },

  saveCredentials: async (
    provider: IntegrationProvider,
    credentials: Record<string, string>
  ): Promise<IntegrationStatusItem> => {
    const res = await api.post(`/platform/admin/integrations/${provider}/credentials`, {
      credentials,
    });
    return res.data.data;
  },

  disconnectIntegration: async (provider: IntegrationProvider): Promise<IntegrationStatusItem> => {
    const res = await api.post(`/platform/admin/integrations/${provider}/disconnect`);
    return res.data.data;
  },

  reconnectIntegration: async (provider: IntegrationProvider): Promise<IntegrationStatusItem> => {
    const res = await api.post(`/platform/admin/integrations/${provider}/reconnect`);
    return res.data.data;
  },

  getSettings: async (): Promise<PlatformSettingsRecord> => {
    const res = await api.get('/platform/admin/settings');
    return res.data.data;
  },

  updateSettings: async (
    payload: Partial<PlatformSettingsRecord>
  ): Promise<PlatformSettingsRecord> => {
    const res = await api.put('/platform/admin/settings', payload);
    return res.data.data;
  },
};
