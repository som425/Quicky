/**
 * Centralized Notification Routes — /api/notifications
 *
 * Student routes:
 *   GET   /my                            — Fetch student's notifications (optional ?type= & ?unreadOnly=true)
 *   PATCH /:id/read                      — Mark single notification as read
 *   PATCH /read-all                      — Mark all notifications as read
 *
 * Admin routes:
 *   GET   /admin/history                 — Recent dispatched notifications summary
 *   POST  /admin/dispatch                — Dispatch a notification to a course's enrolled students or all students
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma, { ensureDbReady } from '../config/database';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { ApiResponse } from '../utils/apiResponse';
import { notifyEnrolledCourseStudents, notifyUser, NotificationType } from '../services/notification.service';

const router = Router();

const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
};

const adminOnly = (req: Request, res: Response, next: NextFunction) => {
  authorize('ADMIN')(req as any, res, next);
};

const getUser = (req: Request) =>
  (req as any).user as { id: string; email: string; name: string | null; role: string };

const NOTIFICATION_TYPES = [
  'REGISTRATION',
  'ENROLLMENT',
  'PAYMENT',
  'NEW_ANNOUNCEMENT',
  'NEW_LECTURE',
  'UPCOMING_LIVE_CLASS',
  'ASSIGNMENT_DEADLINE',
  'SUBMISSION_CONFIRMATION',
  'EVALUATION',
  'CERTIFICATE_PUBLICATION',
  'TICKET_RESPONSE',
] as const;

// ─── Student: List notifications ─────────────────────────────────────────────

router.get('/my', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) return ApiResponse.success(res, { notifications: [], unreadCount: 0 });
    const user = getUser(req);
    const { type, unreadOnly } = req.query as Record<string, string>;

    const where: any = { userId: user.id };
    if (type) where.type = type;
    if (unreadOnly === 'true') where.isRead = false;

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
    ]);

    return ApiResponse.success(res, { notifications, unreadCount });
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch notifications', 500);
  }
});

// ─── Student: Mark single read ───────────────────────────────────────────────

router.patch('/:id/read', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const notif = await prisma.notification.findUnique({ where: { id: req.params.id as string } });
    if (!notif || notif.userId !== user.id) {
      return ApiResponse.notFound(res, 'Notification not found.');
    }
    const updated = await prisma.notification.update({
      where: { id: notif.id },
      data: { isRead: true, readAt: notif.readAt ?? new Date() },
    });
    return ApiResponse.success(res, updated);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to update notification', 500);
  }
});

// ─── Student: Mark all read ──────────────────────────────────────────────────

router.patch('/read-all', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return ApiResponse.success(res, { readAll: true });
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to mark all read', 500);
  }
});

// ─── Admin: History & Dispatch ───────────────────────────────────────────────

router.get('/admin/history', requireAuth, adminOnly, async (_req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) return ApiResponse.success(res, []);
    const list = await prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 80,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });
    return ApiResponse.success(res, list);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch notification history', 500);
  }
});

const dispatchSchema = z.object({
  target: z.enum(['COURSE', 'ALL_STUDENTS']),
  courseId: z.string().optional(),
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string().min(3).max(200),
  message: z.string().min(5).max(2000),
  link: z.string().max(300).optional(),
  sendEmail: z.boolean().default(true),
  eventKey: z.string().max(120).optional(), // Optional idempotency key for admin retries
});

router.post(
  '/admin/dispatch',
  requireAuth,
  adminOnly,
  validate(dispatchSchema),
  async (req: Request, res: Response) => {
    try {
      const body = req.body as z.infer<typeof dispatchSchema>;
      const prefix = body.eventKey?.trim()
        ? `admin_dispatch:${body.eventKey.trim()}`
        : `admin_dispatch:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;

      if (body.target === 'COURSE') {
        if (!body.courseId) {
          return ApiResponse.badRequest(res, 'courseId is required when target is COURSE.');
        }
        const result = await notifyEnrolledCourseStudents({
          courseId: body.courseId,
          type: body.type as NotificationType,
          title: body.title,
          message: body.message,
          link: body.link || `/classroom/${body.courseId}`,
          dedupePrefix: prefix,
          sendEmail: body.sendEmail,
        });
        return ApiResponse.created(res, result, `Dispatched to ${result.createdCount} student(s).`);
      }

      const students = await prisma.user.findMany({
        where: { role: 'STUDENT' },
        select: { id: true },
      });

      const results = await Promise.all(
        students.map((s) =>
          notifyUser({
            userId: s.id,
            type: body.type as NotificationType,
            title: body.title,
            message: body.message,
            link: body.link || '/student/notifications',
            dedupeKey: `${prefix}:user:${s.id}`,
            sendEmail: body.sendEmail,
          })
        )
      );

      const createdCount = results.filter((r) => r.created).length;
      return ApiResponse.created(
        res,
        { totalRecipients: students.length, createdCount },
        `Dispatched to ${createdCount} student(s).`
      );
    } catch (err: any) {
      return ApiResponse.error(res, err.message || 'Failed to dispatch notifications', 500);
    }
  }
);

export default router;
