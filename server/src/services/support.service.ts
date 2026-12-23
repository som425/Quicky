/**
 * Centralized Support Ticket Service — Quicky LMS
 *
 * Threaded async ticket system (NOT real-time mentor chat):
 *  - Student creates ticket with category, subject, description, optional attachment.
 *  - Student views ticket history and replies to admin.
 *  - Admin searches/filters all tickets, assigns internal priority, changes status
 *    (OPEN, IN_PROGRESS, WAITING_FOR_STUDENT, RESOLVED, CLOSED), replies, or resolves/closes.
 *  - Admin replies trigger idempotent TICKET_RESPONSE in-app + email notifications.
 */

import fs from 'fs';
import path from 'path';
import prisma from '../config/database';
import { notifyUser } from './notification.service';

const SUPPORT_UPLOAD_BASE = process.env.VERCEL ? '/tmp/uploads' : path.resolve(process.cwd(), 'uploads');
const SUPPORT_UPLOAD_DIR = path.join(SUPPORT_UPLOAD_BASE, 'support');

function ensureUploadDir() {
  if (!fs.existsSync(SUPPORT_UPLOAD_DIR)) {
    fs.mkdirSync(SUPPORT_UPLOAD_DIR, { recursive: true });
  }
}

const ALLOWED_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.txt', '.log', '.zip', '.doc', '.docx']);
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB

function saveAttachment(prefix: string, fileName: string, fileBase64: string) {
  ensureUploadDir();
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    throw new Error('Unsupported attachment type. Allowed: PDF, PNG, JPG, WEBP, TXT, LOG, ZIP, DOC, DOCX.');
  }
  const buf = Buffer.from(fileBase64, 'base64');
  if (buf.length > MAX_ATTACHMENT_BYTES) {
    throw new Error('Attachment must not exceed 8 MB.');
  }
  const safeName = `${prefix}_${Date.now()}${ext}`;
  const fullPath = path.join(SUPPORT_UPLOAD_DIR, safeName);
  fs.writeFileSync(fullPath, buf);
  const kb = buf.length / 1024;
  const fileSize = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`;
  return {
    attachmentPath: `support/${safeName}`,
    attachmentName: path.basename(fileName),
    attachmentSize: fileSize,
  };
}

async function generateTicketNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.supportTicket.count();
  return `TKT-${year}-${String(count + 1).padStart(4, '0')}`;
}

export async function createSupportTicketRecord(params: {
  userId?: string;
  courseId?: string;
  guestName?: string;
  guestEmail?: string;
  source?: string;
  category?:
    | 'GENERAL'
    | 'REGISTRATION'
    | 'ENROLLMENT'
    | 'PAYMENT_BILLING'
    | 'CLASSROOM_CONTENT'
    | 'LIVE_CLASS'
    | 'ASSIGNMENT'
    | 'CERTIFICATE'
    | 'TECHNICAL';
  subject: string;
  description: string;
  aiTranscript?: string;
  attachmentName?: string;
  attachmentBase64?: string;
}) {
  const ticketNumber = await generateTicketNumber();

  let attachmentMeta: { attachmentPath?: string; attachmentName?: string; attachmentSize?: string } = {};
  if (params.attachmentBase64 && params.attachmentName) {
    attachmentMeta = saveAttachment(ticketNumber, params.attachmentName, params.attachmentBase64);
  }

  return prisma.supportTicket.create({
    data: {
      ticketNumber,
      userId: params.userId || null,
      courseId: params.courseId || null,
      guestName: params.guestName || null,
      guestEmail: params.guestEmail || null,
      source: params.source || 'SUPPORT_CENTER',
      category: params.category || 'GENERAL',
      priority: 'MEDIUM',
      subject: params.subject,
      description: params.description,
      aiTranscript: params.aiTranscript || null,
      status: 'OPEN',
      ...attachmentMeta,
    },
    include: {
      course: { select: { id: true, title: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });
}

export async function listStudentTickets(userId: string) {
  const tickets = await prisma.supportTicket.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      course: { select: { id: true, title: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  // Never expose internal admin priority or internal adminNotes to students
  return tickets.map((t) => ({
    ...t,
    priority: undefined,
    adminNotes: undefined,
    attachmentPath: undefined,
    hasAttachment: Boolean(t.attachmentPath),
    attachmentDownloadUrl: t.attachmentPath ? `/api/support/${t.id}/attachment` : null,
    messages: t.messages.map((m) => ({
      ...m,
      attachmentPath: undefined,
      hasAttachment: Boolean(m.attachmentPath),
      attachmentDownloadUrl: m.attachmentPath ? `/api/support/${t.id}/messages/${m.id}/attachment` : null,
    })),
  }));
}

export async function replyToTicketAsStudent(params: {
  ticketId: string;
  userId: string;
  userName: string;
  message: string;
  attachmentName?: string;
  attachmentBase64?: string;
}) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: params.ticketId } });
  if (!ticket || ticket.userId !== params.userId) {
    throw new Error('Ticket not found.');
  }
  if (ticket.status === 'CLOSED') {
    throw new Error('This ticket is closed. Please open a new support ticket.');
  }

  let attachmentMeta: { attachmentPath?: string; attachmentName?: string; attachmentSize?: string } = {};
  if (params.attachmentBase64 && params.attachmentName) {
    attachmentMeta = saveAttachment(`${ticket.ticketNumber || ticket.id}_msg`, params.attachmentName, params.attachmentBase64);
  }

  const [createdMsg] = await prisma.$transaction([
    prisma.supportTicketMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: params.userId,
        senderRole: 'STUDENT',
        senderName: params.userName,
        message: params.message,
        ...attachmentMeta,
      },
    }),
    prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: ticket.status === 'WAITING_FOR_STUDENT' || ticket.status === 'RESOLVED' ? 'OPEN' : ticket.status,
      },
    }),
  ]);

  return createdMsg;
}

export async function adminListTickets(query: {
  status?: string;
  category?: string;
  priority?: string;
  search?: string;
}) {
  const where: any = {};
  if (query.status) where.status = query.status;
  if (query.category) where.category = query.category;
  if (query.priority) where.priority = query.priority;
  if (query.search) {
    where.OR = [
      { ticketNumber: { contains: query.search, mode: 'insensitive' } },
      { subject: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { guestEmail: { contains: query.search, mode: 'insensitive' } },
      { user: { name: { contains: query.search, mode: 'insensitive' } } },
      { user: { email: { contains: query.search, mode: 'insensitive' } } },
    ];
  }

  const tickets = await prisma.supportTicket.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: {
      user: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, title: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  return tickets.map((t) => ({
    ...t,
    attachmentPath: undefined,
    hasAttachment: Boolean(t.attachmentPath),
    attachmentDownloadUrl: t.attachmentPath ? `/api/support/${t.id}/attachment` : null,
    messages: t.messages.map((m) => ({
      ...m,
      attachmentPath: undefined,
      hasAttachment: Boolean(m.attachmentPath),
      attachmentDownloadUrl: m.attachmentPath ? `/api/support/${t.id}/messages/${m.id}/attachment` : null,
    })),
  }));
}

export async function adminReplyToTicket(params: {
  ticketId: string;
  adminId: string;
  adminName: string;
  message: string;
  nextStatus?: 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_STUDENT' | 'RESOLVED' | 'CLOSED';
  attachmentName?: string;
  attachmentBase64?: string;
}) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: params.ticketId } });
  if (!ticket) throw new Error('Ticket not found.');

  let attachmentMeta: { attachmentPath?: string; attachmentName?: string; attachmentSize?: string } = {};
  if (params.attachmentBase64 && params.attachmentName) {
    attachmentMeta = saveAttachment(`${ticket.ticketNumber || ticket.id}_adm`, params.attachmentName, params.attachmentBase64);
  }

  const statusToSet = params.nextStatus || 'WAITING_FOR_STUDENT';
  const now = new Date();

  const [reply] = await prisma.$transaction([
    prisma.supportTicketMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: params.adminId,
        senderRole: 'ADMIN',
        senderName: params.adminName,
        message: params.message,
        ...attachmentMeta,
      },
    }),
    prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: statusToSet,
        assignedAdminId: params.adminId,
        ...(statusToSet === 'RESOLVED' ? { resolvedAt: now } : {}),
        ...(statusToSet === 'CLOSED' ? { closedAt: now } : {}),
      },
    }),
  ]);

  if (ticket.userId) {
    await notifyUser({
      userId: ticket.userId,
      type: 'TICKET_RESPONSE',
      title: `Support Reply: ${ticket.ticketNumber || ticket.subject}`,
      message: `${params.adminName} replied to your support ticket "${ticket.subject}".`,
      link: '/student/support',
      dedupeKey: `ticket_reply:${reply.id}:user:${ticket.userId}`,
      metadata: { ticketId: ticket.id, messageId: reply.id },
    });
  }

  return reply;
}

export async function adminUpdateTicket(params: {
  ticketId: string;
  adminId: string;
  status?: 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_STUDENT' | 'RESOLVED' | 'CLOSED';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  adminNotes?: string;
}) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: params.ticketId } });
  if (!ticket) throw new Error('Ticket not found.');

  const now = new Date();
  const updated = await prisma.supportTicket.update({
    where: { id: params.ticketId },
    data: {
      ...(params.status ? { status: params.status } : {}),
      ...(params.priority ? { priority: params.priority } : {}),
      ...(params.adminNotes !== undefined ? { adminNotes: params.adminNotes } : {}),
      assignedAdminId: params.adminId,
      ...(params.status === 'RESOLVED' && !ticket.resolvedAt ? { resolvedAt: now } : {}),
      ...(params.status === 'CLOSED' && !ticket.closedAt ? { closedAt: now } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, title: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (ticket.userId && params.status && params.status !== ticket.status) {
    await notifyUser({
      userId: ticket.userId,
      type: 'TICKET_RESPONSE',
      title: `Ticket ${ticket.ticketNumber || ''} Status Updated`,
      message: `Your support ticket "${ticket.subject}" is now ${params.status.replace(/_/g, ' ')}.`,
      link: '/student/support',
      dedupeKey: `ticket_status:${ticket.id}:${params.status}:${Math.floor(now.getTime() / 60000)}`,
    });
  }

  return updated;
}

export async function resolveTicketAttachment(params: {
  ticketId: string;
  messageId?: string;
  userId: string;
  userRole: string;
}) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: params.ticketId } });
  if (!ticket) throw new Error('Ticket not found.');
  if (params.userRole !== 'ADMIN' && ticket.userId !== params.userId) {
    throw new Error('Forbidden.');
  }

  let relPath = ticket.attachmentPath;
  let fileName = ticket.attachmentName || 'attachment';

  if (params.messageId) {
    const msg = await prisma.supportTicketMessage.findUnique({ where: { id: params.messageId } });
    if (!msg || msg.ticketId !== ticket.id || !msg.attachmentPath) {
      throw new Error('Attachment not found.');
    }
    relPath = msg.attachmentPath;
    fileName = msg.attachmentName || 'attachment';
  }

  if (!relPath) throw new Error('Attachment not found.');
  const absPath = path.resolve(process.cwd(), 'uploads', relPath);
  if (!fs.existsSync(absPath)) throw new Error('Attachment file missing on server.');

  return { absPath, fileName };
}
