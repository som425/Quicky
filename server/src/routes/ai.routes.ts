/**
 * AI & Knowledge Routes — /api/ai
 *
 * General Platform Assistant:
 *   GET    /general/status             — Gemini readiness + indexed general source count (never exposes API key)
 *   POST   /general/chat               — Public/student General Platform Assistant
 *
 * Internship Classroom Assistant:
 *   POST   /classroom/:courseId/chat   — Authenticated + enrollment-verified isolated Classroom Assistant
 *
 * Support Tickets:
 *   POST   /support-tickets            — Create support ticket (authenticated or guest with email)
 *   GET    /support-tickets/my         — Authenticated student's tickets
 *
 * Admin Knowledge & Support Management:
 *   GET    /admin/sources              — List knowledge sources & processing statuses
 *   POST   /admin/sources              — Create & process/index a knowledge source
 *   POST   /admin/sources/:id/reprocess — Re-run document processing
 *   PATCH  /admin/sources/:id/toggle   — Toggle active state
 *   DELETE /admin/sources/:id          — Delete source & chunks
 *   GET    /admin/support-tickets      — List all support tickets
 *   PATCH  /admin/support-tickets/:id  — Update ticket status / admin notes
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { ApiResponse } from '../utils/apiResponse';
import { verifyToken } from '../utils/jwt';
import {
  isGeminiConfigured,
  askGeneralAssistant,
  askClassroomAssistant,
  listKnowledgeSources,
  createKnowledgeSource,
  processKnowledgeSource,
  createSupportTicket,
} from '../services/ai.service';

const router = Router();

const getUser = (req: Request) =>
  (req as any).user as { id: string; email: string; name: string | null; role: string } | undefined;

const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
};

const adminOnly = (req: Request, res: Response, next: NextFunction) => {
  authorize('ADMIN')(req as any, res, next);
};

/** Optional auth for public endpoints (attaches req.user if Bearer token is valid). */
const optionalAuth = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (token) {
      const decoded = verifyToken(token);
      const user = await prisma.user.findUnique({ where: { id: decoded.userId } }).catch(() => null);
      if (user) {
        (req as any).user = user;
      } else {
        (req as any).user = { id: decoded.userId, email: decoded.email, role: decoded.role, name: null };
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
};

// ─── Validation Schemas ──────────────────────────────────────────────────────

const chatSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty').max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string(),
      })
    )
    .max(20)
    .optional(),
});

const createSourceSchema = z.object({
  scope: z.enum(['GENERAL', 'CLASSROOM']),
  courseId: z.string().optional(),
  title: z.string().min(2).max(200),
  sourceType: z.enum(['FAQ', 'TEXT', 'SYLLABUS_NOTE', 'DOCUMENT', 'URL']),
  content: z.string().max(100000).optional(),
  sourceUrl: z.string().url().optional().or(z.literal('')),
  fileName: z.string().max(255).optional(),
  fileSize: z.string().max(50).optional(),
  fileBase64: z.string().optional(),
});

const supportTicketSchema = z.object({
  courseId: z.string().optional(),
  guestName: z.string().max(120).optional(),
  guestEmail: z.string().email().optional().or(z.literal('')),
  source: z.enum(['GENERAL_ASSISTANT', 'CLASSROOM_ASSISTANT', 'SUPPORT_CENTER']).default('GENERAL_ASSISTANT'),
  subject: z.string().min(3, 'Subject must be at least 3 characters').max(200),
  description: z.string().min(10, 'Description must be at least 10 characters').max(5000),
  aiTranscript: z.string().max(10000).optional(),
});

// ─── 1. General Platform Assistant ───────────────────────────────────────────

router.get('/general/status', async (_req: Request, res: Response) => {
  try {
    const indexedCount = await prisma.knowledgeSource.count({
      where: { scope: 'GENERAL', processingStatus: 'INDEXED', isActive: true },
    });
    return ApiResponse.success(res, {
      geminiConfigured: isGeminiConfigured(),
      indexedSources: indexedCount,
    });
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to check AI status', 500);
  }
});

router.post('/general/chat', validate(chatSchema), async (req: Request, res: Response) => {
  try {
    const { message, history } = req.body as z.infer<typeof chatSchema>;
    const reply = await askGeneralAssistant({ message, history });
    return ApiResponse.success(res, reply);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'General assistant failed', 500);
  }
});

// ─── 2. Internship-Specific Classroom Assistant ──────────────────────────────

router.post(
  '/classroom/:courseId/chat',
  requireAuth,
  validate(chatSchema),
  async (req: Request, res: Response) => {
    try {
      const user = getUser(req)!;
      const courseId = req.params.courseId as string;
      const { message, history } = req.body as z.infer<typeof chatSchema>;

      const reply = await askClassroomAssistant({
        courseId,
        userId: user.id,
        userRole: user.role,
        message,
        history,
      });

      return ApiResponse.success(res, reply);
    } catch (err: any) {
      if (err.statusCode === 403) return ApiResponse.forbidden(res, err.message);
      if (err.statusCode === 404) return ApiResponse.notFound(res, err.message);
      return ApiResponse.error(res, err.message || 'Classroom assistant failed', 500);
    }
  }
);

// ─── 3. Support Tickets (Student / Public Fallback) ──────────────────────────

router.post('/support-tickets', optionalAuth, validate(supportTicketSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const body = req.body as z.infer<typeof supportTicketSchema>;

    if (!user && !body.guestEmail) {
      return ApiResponse.badRequest(res, 'Please provide your email address so our support team can reply.');
    }

    const ticket = await createSupportTicket({
      userId: user?.id,
      courseId: body.courseId || undefined,
      guestName: body.guestName || user?.name || undefined,
      guestEmail: body.guestEmail || user?.email || undefined,
      source: body.source,
      subject: body.subject,
      description: body.description,
      aiTranscript: body.aiTranscript,
    });

    return ApiResponse.created(res, ticket, 'Support ticket created. Our team will respond shortly.');
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to create support ticket', 500);
  }
});

router.get('/support-tickets/my', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = getUser(req)!;
    const tickets = await prisma.supportTicket.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: { course: { select: { id: true, title: true } } },
    });
    return ApiResponse.success(res, tickets);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch support tickets', 500);
  }
});

// ─── 4. Admin Knowledge Source & Support Ticket Management ───────────────────

router.get('/admin/sources', requireAuth, adminOnly, async (req: Request, res: Response) => {
  try {
    const scope = req.query.scope as string | undefined;
    const courseId = req.query.courseId as string | undefined;
    const sources = await listKnowledgeSources({ scope, courseId });
    return ApiResponse.success(res, {
      geminiConfigured: isGeminiConfigured(),
      sources,
    });
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to list knowledge sources', 500);
  }
});

router.post(
  '/admin/sources',
  requireAuth,
  adminOnly,
  validate(createSourceSchema),
  async (req: Request, res: Response) => {
    try {
      const admin = getUser(req)!;
      const body = req.body as z.infer<typeof createSourceSchema>;
      const source = await createKnowledgeSource({
        ...body,
        sourceUrl: body.sourceUrl || undefined,
        createdBy: admin.id,
      });
      return ApiResponse.created(res, source, 'Knowledge source saved and processed.');
    } catch (err: any) {
      return ApiResponse.badRequest(res, err.message || 'Failed to create knowledge source');
    }
  }
);

router.post('/admin/sources/:id/reprocess', requireAuth, adminOnly, async (req: Request, res: Response) => {
  try {
    const source = await processKnowledgeSource(req.params.id as string);
    return ApiResponse.success(res, source, 'Reprocessing completed.');
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Reprocessing failed', 500);
  }
});

router.patch('/admin/sources/:id/toggle', requireAuth, adminOnly, async (req: Request, res: Response) => {
  try {
    const existing = await prisma.knowledgeSource.findUnique({ where: { id: req.params.id as string } });
    if (!existing) return ApiResponse.notFound(res, 'Knowledge source not found.');
    const updated = await prisma.knowledgeSource.update({
      where: { id: existing.id },
      data: { isActive: !existing.isActive },
      include: { course: { select: { id: true, title: true } } },
    });
    return ApiResponse.success(res, updated);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to toggle source', 500);
  }
});

router.delete('/admin/sources/:id', requireAuth, adminOnly, async (req: Request, res: Response) => {
  try {
    await prisma.knowledgeSource.delete({ where: { id: req.params.id as string } });
    return ApiResponse.success(res, null, 'Knowledge source deleted.');
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to delete source', 500);
  }
});

router.get('/admin/support-tickets', requireAuth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
    return ApiResponse.success(res, tickets);
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to fetch support tickets', 500);
  }
});

router.patch('/admin/support-tickets/:id', requireAuth, adminOnly, async (req: Request, res: Response) => {
  try {
    const { status, adminNotes } = req.body as { status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; adminNotes?: string };
    const updated = await prisma.supportTicket.update({
      where: { id: req.params.id as string },
      data: {
        ...(status ? { status } : {}),
        ...(adminNotes !== undefined ? { adminNotes } : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
    return ApiResponse.success(res, updated, 'Support ticket updated.');
  } catch (err: any) {
    return ApiResponse.error(res, err.message || 'Failed to update support ticket', 500);
  }
});

export default router;
