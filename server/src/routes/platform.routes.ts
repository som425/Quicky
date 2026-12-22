/**
 * Platform Settings & Integrations Routes — /api/platform
 *
 * Public:
 *   GET  /public-config                           — Safe public branding/timezone/support info
 *
 * Admin Only:
 *   GET  /admin/integrations                      — Honest status of all 8 integrations (never returns secrets)
 *   POST /admin/integrations/:provider/credentials — Encrypt & store credentials
 *   POST /admin/integrations/:provider/disconnect  — Disconnect integration
 *   POST /admin/integrations/:provider/reconnect   — Reconnect integration
 *   GET  /admin/settings                          — Read platform settings
 *   PUT  /admin/settings                          — Update platform settings
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { ApiResponse } from '../utils/apiResponse';
import {
  getAllIntegrationsStatus,
  saveIntegrationCredentials,
  setIntegrationConnectionState,
  getOrCreatePlatformSettings,
  updatePlatformSettings,
  IntegrationProvider,
} from '../services/platform.service';

const router = Router();

const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
};

const adminOnly = (req: Request, res: Response, next: NextFunction) => {
  authorize('ADMIN')(req as any, res, next);
};

const getUser = (req: Request) =>
  (req as any).user as { id: string; email: string; name: string | null; role: string };

// ─── Public Safe Config ──────────────────────────────────────────────────────

router.get('/public-config', async (_req: Request, res: Response) => {
  try {
    const s = await getOrCreatePlatformSettings();
    return ApiResponse.success(res, {
      brandName: s.brandName,
      brandTagline: s.brandTagline,
      primaryColor: s.primaryColor,
      supportEmail: s.supportEmail,
      admissionsEmail: s.admissionsEmail,
      supportPhone: s.supportPhone,
      defaultTimezone: s.defaultTimezone,
      defaultCurrency: s.defaultCurrency,
      allowSelfRegistration: s.allowSelfRegistration,
      requireEmailOtpVerification: s.requireEmailOtpVerification,
      maintenanceMode: s.maintenanceMode,
      supportSlaHours: s.supportSlaHours,
      supportNotice: s.supportNotice,
    });
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to load platform config', 500);
  }
});

// ─── Admin Integrations ──────────────────────────────────────────────────────

router.get('/admin/integrations', requireAuth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const integrations = await getAllIntegrationsStatus();
    return ApiResponse.success(res, integrations);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to load integrations', 500);
  }
});

const credentialsSchema = z.object({
  credentials: z.record(z.string()),
});

router.post(
  '/admin/integrations/:provider/credentials',
  requireAuth,
  adminOnly,
  validate(credentialsSchema),
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const updated = await saveIntegrationCredentials({
        provider: req.params.provider as IntegrationProvider,
        credentials: req.body.credentials,
        adminId: admin.id,
      });
      return ApiResponse.success(res, updated, `${updated.name} credentials saved securely.`);
    } catch (err: any) {
      return ApiResponse.badRequest(res, err.message || 'Failed to save credentials');
    }
  }
);

router.post(
  '/admin/integrations/:provider/disconnect',
  requireAuth,
  adminOnly,
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const updated = await setIntegrationConnectionState({
        provider: req.params.provider as IntegrationProvider,
        enabled: false,
        adminId: admin.id,
      });
      return ApiResponse.success(res, updated, `${updated.name} disconnected.`);
    } catch (err: any) {
      return ApiResponse.badRequest(res, err.message || 'Failed to disconnect integration');
    }
  }
);

router.post(
  '/admin/integrations/:provider/reconnect',
  requireAuth,
  adminOnly,
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const updated = await setIntegrationConnectionState({
        provider: req.params.provider as IntegrationProvider,
        enabled: true,
        adminId: admin.id,
      });
      return ApiResponse.success(res, updated, `${updated.name} reconnected.`);
    } catch (err: any) {
      return ApiResponse.badRequest(res, err.message || 'Failed to reconnect integration');
    }
  }
);

// ─── Admin Platform Settings ─────────────────────────────────────────────────

router.get('/admin/settings', requireAuth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const settings = await getOrCreatePlatformSettings();
    return ApiResponse.success(res, settings);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to load platform settings', 500);
  }
});

const settingsSchema = z.object({
  brandName: z.string().min(2).max(120).optional(),
  brandTagline: z.string().max(200).optional(),
  primaryColor: z.string().max(20).optional(),
  supportEmail: z.string().email().optional(),
  admissionsEmail: z.string().email().optional(),
  supportPhone: z.string().max(40).optional(),
  websiteUrl: z.string().max(200).optional(),
  address: z.string().max(200).optional(),
  defaultTimezone: z.string().min(2).max(80).optional(),
  enableEmailNotifications: z.boolean().optional(),
  enableInAppNotifications: z.boolean().optional(),
  notifyOnRegistration: z.boolean().optional(),
  notifyOnEnrollment: z.boolean().optional(),
  notifyOnPayment: z.boolean().optional(),
  notifyOnClassroomUpdates: z.boolean().optional(),
  notifyOnCertificates: z.boolean().optional(),
  notifyOnTicketReply: z.boolean().optional(),
  allowSelfRegistration: z.boolean().optional(),
  requireEmailOtpVerification: z.boolean().optional(),
  allowFreeEnrollments: z.boolean().optional(),
  defaultCurrency: z.enum(['INR', 'USD']).optional(),
  maintenanceMode: z.boolean().optional(),
  maxAssignmentFileMb: z.number().int().min(1).max(100).optional(),
  maxCertificateFileMb: z.number().int().min(1).max(50).optional(),
  maxSupportAttachmentMb: z.number().int().min(1).max(50).optional(),
  maxKnowledgeDocMb: z.number().int().min(1).max(50).optional(),
  supportSlaHours: z.number().int().min(1).max(168).optional(),
  allowSupportAttachments: z.boolean().optional(),
  autoCreateTicketFromAi: z.boolean().optional(),
  supportNotice: z.string().max(500).optional(),
});

router.put(
  '/admin/settings',
  requireAuth,
  adminOnly,
  validate(settingsSchema),
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const updated = await updatePlatformSettings(req.body, admin.id);
      return ApiResponse.success(res, updated, 'Platform settings saved.');
    } catch (err: any) {
      return ApiResponse.badRequest(res, err.message || 'Failed to save platform settings');
    }
  }
);

export default router;
