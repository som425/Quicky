/**
 * Centralized Support Ticket Routes — /api/support
 *
 * Student routes:
 *   POST  /                              — Create ticket (category, subject, description, optional attachment)
 *   GET   /my                            — View student's ticket history + replies
 *   POST  /:ticketId/reply               — Student replies to admin on their ticket
 *
 * Admin routes:
 *   GET   /admin/all                     — Search & filter all tickets
 *   POST  /admin/:ticketId/reply         — Admin replies & optionally sets status (triggers TICKET_RESPONSE notification)
 *   PATCH /admin/:ticketId               — Change status, internal priority, or internal adminNotes
 *
 * Attachment download (authenticated owner or ADMIN):
 *   GET   /:ticketId/attachment
 *   GET   /:ticketId/messages/:messageId/attachment
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { ApiResponse } from '../utils/apiResponse';
import { ensureDbReady } from '../config/database';
import {
  createSupportTicketRecord,
  listStudentTickets,
  replyToTicketAsStudent,
  adminListTickets,
  adminReplyToTicket,
  adminUpdateTicket,
  resolveTicketAttachment,
} from '../services/support.service';

const router = Router();

const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
};

const adminOnly = (req: Request, res: Response, next: NextFunction) => {
  authorize('ADMIN')(req as any, res, next);
};

const getUser = (req: Request) =>
  (req as any).user as { id: string; email: string; name: string | null; role: string };

const CATEGORIES = [
  'GENERAL',
  'REGISTRATION',
  'ENROLLMENT',
  'PAYMENT_BILLING',
  'CLASSROOM_CONTENT',
  'LIVE_CLASS',
  'ASSIGNMENT',
  'CERTIFICATE',
  'TECHNICAL',
] as const;

const STATUSES = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_STUDENT', 'RESOLVED', 'CLOSED'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

const createTicketSchema = z.object({
  courseId: z.string().optional(),
  category: z.enum(CATEGORIES).default('GENERAL'),
  subject: z.string().min(3, 'Subject must be at least 3 characters').max(200),
  description: z.string().min(10, 'Description must be at least 10 characters').max(5000),
  attachmentName: z.string().max(255).optional(),
  attachmentBase64: z.string().optional(),
});

const replySchema = z.object({
  message: z.string().min(1, 'Reply cannot be empty').max(5000),
  attachmentName: z.string().max(255).optional(),
  attachmentBase64: z.string().optional(),
});

const adminReplySchema = replySchema.extend({
  nextStatus: z.enum(STATUSES).optional(),
});

const adminUpdateSchema = z.object({
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  adminNotes: z.string().max(2000).optional(),
});

// ─── Student Routes ──────────────────────────────────────────────────────────

router.post('/', requireAuth, validate(createTicketSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const body = req.body as z.infer<typeof createTicketSchema>;
    const ticket = await createSupportTicketRecord({
      userId: user.id,
      courseId: body.courseId || undefined,
      source: 'SUPPORT_CENTER',
      category: body.category,
      subject: body.subject,
      description: body.description,
      attachmentName: body.attachmentName,
      attachmentBase64: body.attachmentBase64,
    });
    return ApiResponse.created(res, ticket, 'Support ticket created.');
  } catch (err: any) {
    return ApiResponse.badRequest(res, err.message || 'Failed to create support ticket');
  }
});

router.get('/my', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) return ApiResponse.success(res, []);
    const user = getUser(req);
    const tickets = await listStudentTickets(user.id);
    return ApiResponse.success(res, tickets);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch support tickets', 500);
  }
});

router.post('/:ticketId/reply', requireAuth, validate(replySchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const body = req.body as z.infer<typeof replySchema>;
    const msg = await replyToTicketAsStudent({
      ticketId: req.params.ticketId as string,
      userId: user.id,
      userName: user.name || user.email,
      message: body.message,
      attachmentName: body.attachmentName,
      attachmentBase64: body.attachmentBase64,
    });
    return ApiResponse.created(res, msg, 'Reply sent.');
  } catch (err: any) {
    return ApiResponse.badRequest(res, err.message || 'Failed to send reply');
  }
});

// ─── Admin Routes ────────────────────────────────────────────────────────────

router.get('/admin/all', requireAuth, adminOnly, async (req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) return ApiResponse.success(res, []);
    const { status, category, priority, search } = req.query as Record<string, string>;
    const tickets = await adminListTickets({ status, category, priority, search });
    return ApiResponse.success(res, tickets);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to load support tickets', 500);
  }
});

router.post(
  '/admin/:ticketId/reply',
  requireAuth,
  adminOnly,
  validate(adminReplySchema),
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const body = req.body as z.infer<typeof adminReplySchema>;
      const reply = await adminReplyToTicket({
        ticketId: req.params.ticketId as string,
        adminId: admin.id,
        adminName: admin.name || admin.email,
        message: body.message,
        nextStatus: body.nextStatus,
        attachmentName: body.attachmentName,
        attachmentBase64: body.attachmentBase64,
      });
      return ApiResponse.created(res, reply, 'Reply sent and student notified.');
    } catch (err: any) {
      return ApiResponse.badRequest(res, err.message || 'Failed to send admin reply');
    }
  }
);

router.patch(
  '/admin/:ticketId',
  requireAuth,
  adminOnly,
  validate(adminUpdateSchema),
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req);
      const body = req.body as z.infer<typeof adminUpdateSchema>;
      const updated = await adminUpdateTicket({
        ticketId: req.params.ticketId as string,
        adminId: admin.id,
        status: body.status,
        priority: body.priority,
        adminNotes: body.adminNotes,
      });
      return ApiResponse.success(res, updated, 'Ticket updated.');
    } catch (err: any) {
      return ApiResponse.badRequest(res, err.message || 'Failed to update ticket');
    }
  }
);

// ─── Secure Attachment Download ──────────────────────────────────────────────

router.get('/:ticketId/attachment', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { absPath, fileName } = await resolveTicketAttachment({
      ticketId: req.params.ticketId as string,
      userId: user.id,
      userRole: user.role,
    });
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const { createReadStream } = await import('fs');
    createReadStream(absPath).pipe(res);
  } catch (err: any) {
    if (err.message === 'Forbidden.') return ApiResponse.forbidden(res);
    return ApiResponse.notFound(res, err.message || 'Attachment not found');
  }
});

router.get('/:ticketId/messages/:messageId/attachment', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { absPath, fileName } = await resolveTicketAttachment({
      ticketId: req.params.ticketId as string,
      messageId: req.params.messageId as string,
      userId: user.id,
      userRole: user.role,
    });
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const { createReadStream } = await import('fs');
    createReadStream(absPath).pipe(res);
  } catch (err: any) {
    if (err.message === 'Forbidden.') return ApiResponse.forbidden(res);
    return ApiResponse.notFound(res, err.message || 'Attachment not found');
  }
});

export default router;
