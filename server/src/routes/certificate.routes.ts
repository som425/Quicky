/**
 * Certificate Routes — /api/certificates
 *
 * Admin routes:
 *   GET    /admin/list              — list certificates (filterable, paginated)
 *   GET    /admin/eligible-students — enrolled students without a cert for a course
 *   GET    /admin/:certId           — get single certificate detail
 *   POST   /admin/upload            — upload PDF + metadata → saves as DRAFT
 *   PATCH  /admin/:certId/publish   — publish DRAFT → notifies student via email
 *   PATCH  /admin/:certId/revoke    — revoke certificate
 *
 * Student routes:
 *   GET    /my                      — list own PUBLISHED certificates
 *   GET    /my/:certId              — single cert detail
 *
 * Shared authenticated routes:
 *   GET    /:certId/preview         — stream PDF inline (Content-Disposition: inline)
 *   GET    /:certId/download        — stream PDF as attachment download
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { ApiResponse } from '../utils/apiResponse';
import {
  uploadCertificate,
  publishCertificate,
  revokeCertificate,
  adminListCertificates,
  adminGetCertificate,
  listEligibleStudents,
  resolveCertFile,
  studentListCertificates,
  studentGetCertificate,
} from '../services/certificate.service';

const router = Router();

// All certificate routes require authentication
router.use((req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
});

// Helper: extract authenticated user (attached by authenticate middleware)
const getUser = (req: Request) => (req as any).user as {
  id: string;
  email: string;
  name: string | null;
  role: string;
};

// ─── Validation schemas ───────────────────────────────────────────────────────

const uploadSchema = z.object({
  courseId: z.string().min(1),
  userId: z.string().min(1),
  recipientName: z.string().min(1).max(200),
  issueDate: z.string().min(1),
  certificateNo: z.string().max(100).optional(),
  fileBase64: z.string().min(1, 'PDF file is required (base64 encoded)'),
  originalFileName: z.string().min(1).default('certificate.pdf'),
});

const revokeSchema = z.object({
  reason: z.string().min(5, 'Please provide a reason (min 5 characters).').max(500),
});

// ─── Admin middleware ─────────────────────────────────────────────────────────

const adminOnly = (req: Request, res: Response, next: NextFunction) => {
  authorize('ADMIN')(req as any, res, next);
};

// ─── Admin: list certificates ─────────────────────────────────────────────────

router.get('/admin/list', adminOnly, async (req: Request, res: Response) => {
  try {
    const { courseId, search, status, page, limit } = req.query as Record<string, string>;
    const result = await adminListCertificates({
      courseId,
      search,
      status,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
    });
    return ApiResponse.paginated(res, result.data, result.total, result.page, result.limit);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch certificates', 500);
  }
});

// ─── Admin: eligible students (no cert yet for the given course) ──────────────

router.get('/admin/eligible-students', adminOnly, async (req: Request, res: Response) => {
  try {
    const courseId = req.query.courseId as string;
    const search = req.query.search as string | undefined;
    if (!courseId) return ApiResponse.badRequest(res, 'courseId is required.');
    const students = await listEligibleStudents(courseId, search);
    return ApiResponse.success(res, students);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch eligible students', 500);
  }
});

// ─── Admin: get single certificate ───────────────────────────────────────────

router.get('/admin/:certId', adminOnly, async (req: Request, res: Response) => {
  try {
    const cert = await adminGetCertificate(req.params.certId as string);
    return ApiResponse.success(res, cert);
  } catch (err: any) {
    if (err.message === 'Certificate not found.') return ApiResponse.notFound(res, err.message);
    return ApiResponse.error(res, err.message || 'Failed to fetch certificate', 500);
  }
});

// ─── Admin: upload certificate ────────────────────────────────────────────────

router.post(
  '/admin/upload',
  adminOnly,
  validate(uploadSchema),
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const body = req.body as z.infer<typeof uploadSchema>;
      const fileBuffer = Buffer.from(body.fileBase64, 'base64');

      if (fileBuffer.slice(0, 4).toString('ascii') !== '%PDF') {
        return ApiResponse.badRequest(res, 'Uploaded file must be a valid PDF.');
      }
      if (fileBuffer.length > 10 * 1024 * 1024) {
        return ApiResponse.badRequest(res, 'Certificate PDF must not exceed 10 MB.');
      }

      const cert = await uploadCertificate({
        ...body,
        fileBuffer,
        adminId: admin.id,
        adminName: admin.name ?? admin.email,
      });

      return ApiResponse.created(res, {
        ...cert,
        fileUrl: undefined,
        previewUrl: `/api/certificates/${cert.id}/preview`,
        downloadUrl: `/api/certificates/${cert.id}/download`,
      }, 'Certificate uploaded successfully.');
    } catch (err: any) {
      return ApiResponse.error(res, err.message || 'Upload failed', 500);
    }
  }
);

// ─── Admin: publish ───────────────────────────────────────────────────────────

router.patch('/admin/:certId/publish', adminOnly, async (req: Request, res: Response) => {
  try {
    const admin = getUser(req);
    const cert = await publishCertificate(req.params.certId as string, admin.id, admin.name ?? admin.email);
    return ApiResponse.success(res, {
      ...cert,
      fileUrl: undefined,
      previewUrl: `/api/certificates/${cert.id}/preview`,
      downloadUrl: `/api/certificates/${cert.id}/download`,
    }, 'Certificate published. Student has been notified.');
  } catch (err: any) {
    if (err.message === 'Certificate not found.') return ApiResponse.notFound(res, err.message);
    return ApiResponse.error(res, err.message || 'Publish failed', 500);
  }
});

// ─── Admin: revoke ────────────────────────────────────────────────────────────

router.patch(
  '/admin/:certId/revoke',
  adminOnly,
  validate(revokeSchema),
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const { reason } = req.body as { reason: string };
      const cert = await revokeCertificate(req.params.certId as string, reason, admin.id);
      return ApiResponse.success(res, cert, 'Certificate revoked.');
    } catch (err: any) {
      if (err.message === 'Certificate not found.') return ApiResponse.notFound(res, err.message);
      return ApiResponse.error(res, err.message || 'Revoke failed', 500);
    }
  }
);

// ─── Student: list own PUBLISHED certificates ─────────────────────────────────

router.get('/my', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const certs = await studentListCertificates(user.id);
    return ApiResponse.success(res, certs);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch certificates', 500);
  }
});

// ─── Student: single cert ─────────────────────────────────────────────────────

router.get('/my/:certId', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const cert = await studentGetCertificate(req.params.certId as string, user.id);
    return ApiResponse.success(res, cert);
  } catch (err: any) {
    if (err.message.includes('not found') || err.message.includes('not yet available')) {
      return ApiResponse.notFound(res, err.message);
    }
    return ApiResponse.error(res, err.message || 'Failed to fetch certificate', 500);
  }
});

// ─── Shared: stream PDF inline (preview) ─────────────────────────────────────

router.get('/:certId/preview', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const absPath = await resolveCertFile(req.params.certId as string, user.id, user.role);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    const { createReadStream } = await import('fs');
    createReadStream(absPath).pipe(res);
  } catch (err: any) {
    if (err.message === 'Forbidden.') return ApiResponse.forbidden(res);
    if (err.message.includes('not found') || err.message.includes('not yet available')) {
      return ApiResponse.notFound(res, err.message);
    }
    return ApiResponse.error(res, 'Could not stream certificate.', 500);
  }
});

// ─── Shared: stream PDF as download (attachment) ─────────────────────────────

router.get('/:certId/download', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const absPath = await resolveCertFile(req.params.certId as string, user.id, user.role);

    const { default: prisma } = await import('../config/database');
    const cert = await prisma.certificate.findUnique({ where: { id: req.params.certId as string } });
    const fileName = cert ? `Quicky-Certificate-${cert.certificateNo}.pdf` : 'Quicky-Certificate.pdf';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    const { createReadStream } = await import('fs');
    createReadStream(absPath).pipe(res);
  } catch (err: any) {
    if (err.message === 'Forbidden.') return ApiResponse.forbidden(res);
    if (err.message.includes('not found') || err.message.includes('not yet available')) {
      return ApiResponse.notFound(res, err.message);
    }
    return ApiResponse.error(res, 'Could not download certificate.', 500);
  }
});

export default router;
